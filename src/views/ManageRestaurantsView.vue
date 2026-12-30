<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import PaginationControls from '@/components/PaginationControls.vue'
import RestaurantForm from '@/components/RestaurantForm.vue'
import { categoryLabel } from '@/constants/restaurants'
import { deleteRestaurant, getRestaurantById, getRestaurants } from '@/services/restaurantService'
import type { Pagination, Restaurant } from '@/types/api'

const SEARCH_DELAY_MS = 300

const route = useRoute()
const router = useRouter()

// Search and page live in the address, so a refresh keeps them
const filters = computed(() => {
  const { search, page } = route.query

  return {
    search: typeof search === 'string' ? search.trim() : '',
    page: Math.max(1, parseInt(String(page), 10) || 1),
  }
})

const restaurants = ref<Restaurant[]>([])
const pagination = ref<Pagination | null>(null)
const loading = ref(true)
const error = ref('')

// Only the latest request may update the list
let latestRequestId = 0

async function load() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getRestaurants(filters.value)
    if (requestId !== latestRequestId) return

    // The last restaurant on this page was deleted: step back to the last page that still has rows
    if (result.data.length === 0 && filters.value.page > 1) {
      updateQuery({ page: String(Math.max(1, result.pagination.totalPages)) }, 'replace')
      return
    }

    restaurants.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load restaurants.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(filters, load, { immediate: true })

// Keep the other filters and change only the one given
function updateQuery(changes: Record<string, string | undefined>, mode: 'push' | 'replace' = 'push') {
  const query: Record<string, string> = {}

  for (const [key, value] of Object.entries({ ...route.query, ...changes })) {
    if (typeof value === 'string' && value !== '') query[key] = value
  }

  router[mode]({ query })
}

function goToPage(page: number) {
  updateQuery({ page: page > 1 ? String(page) : undefined })
}

// Wait until the user stops typing before changing the address (and fetching)
const searchText = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | null = null

watch(searchText, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    updateQuery({ search: value.trim() || undefined, page: undefined }, 'replace')
  }, SEARCH_DELAY_MS)
})

// Keep the input in sync when the address changes outside it (e.g. the Back button)
watch(
  () => filters.value.search,
  (value) => {
    if (searchText.value.trim() !== value) searchText.value = value
  }
)

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

// ----- Form and row actions -----

// The restaurant being edited, or null for a new one
const editing = ref<Restaurant | null>(null)
// Changes for every new target so the form starts from fresh values
const formKey = ref(0)
// Id of the row with a request in flight; stops a second click on any row action
const busyId = ref<string | null>(null)
const actionError = ref('')

function startNew() {
  editing.value = null
  formKey.value++
}

// Load the restaurant first, then fill the form with what the server has
async function startEdit(restaurant: Restaurant) {
  if (busyId.value) return

  busyId.value = restaurant._id
  actionError.value = ''

  try {
    const result = await getRestaurantById(restaurant._id)
    editing.value = result.data
    formKey.value++
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not load the restaurant.'
  } finally {
    busyId.value = null
  }
}

async function removeRestaurant(restaurant: Restaurant) {
  if (busyId.value) return

  // Ask before deleting: this also removes the menu, orders and reviews
  const confirmed = window.confirm(
    `Delete "${restaurant.name}"? Its menu items, orders and reviews will be deleted too.`
  )
  if (!confirmed) return

  busyId.value = restaurant._id
  actionError.value = ''

  try {
    await deleteRestaurant(restaurant._id)
    if (editing.value?._id === restaurant._id) startNew()
    await load()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not delete the restaurant.'
  } finally {
    busyId.value = null
  }
}

// After a save, the list comes from the server again, so the new row survives a refresh
async function onSaved() {
  startNew()
  await load()
}
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-bold">Manage restaurants</h1>
      <button
        type="button"
        class="rounded bg-gray-800 px-4 py-2 text-white"
        @click="startNew"
      >
        + New restaurant
      </button>
    </div>

    <input
      v-model="searchText"
      type="search"
      placeholder="Search..."
      class="w-full rounded border border-black px-3 py-2"
    />

    <p v-if="actionError" class="text-red-700">{{ actionError }}</p>

    <p v-if="loading">Loading restaurants...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="restaurants.length === 0">No restaurants found.</p>
    <ul v-else class="divide-y divide-gray-300 border-y border-gray-300">
      <li
        v-for="restaurant in restaurants"
        :key="restaurant._id"
        class="flex flex-wrap items-center justify-between gap-2 py-3"
      >
        <span>
          {{ restaurant.name }} · {{ categoryLabel(restaurant.category) }} ·
          {{ restaurant.isOpen ? 'Open' : 'Closed' }}
        </span>
        <span class="flex gap-2">
          <RouterLink
            :to="`/staff/restaurants/${restaurant._id}/menu`"
            class="rounded border border-black px-3 py-1"
          >
            Menu
          </RouterLink>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-black px-3 py-1 disabled:opacity-40"
            @click="startEdit(restaurant)"
          >
            Edit
          </button>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-red-700 px-3 py-1 text-red-700 disabled:opacity-40"
            @click="removeRestaurant(restaurant)"
          >
            Delete
          </button>
        </span>
      </li>
    </ul>

    <PaginationControls :pagination="pagination" :disabled="loading" @change="goToPage" />

    <RestaurantForm :key="formKey" :restaurant="editing" @saved="onSaved" />
  </section>
</template>
