<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MenuItemForm from '@/components/MenuItemForm.vue'
import PaginationControls from '@/components/PaginationControls.vue'
import {
  deleteMenuItem,
  getMenuItemById,
  getMenuItems,
  updateMenuItem,
  type MenuItemSort,
} from '@/services/menuItemService'
import { getRestaurantById } from '@/services/restaurantService'
import type { MenuItem, Pagination } from '@/types/api'

const PRICE_DELAY_MS = 300
const PAGE_SIZE = 10

const route = useRoute()
const router = useRouter()

const restaurantId = computed(() => String(route.params.id))

// Price box value or URL value to number; '' or a non-number means "no limit".
// A number input's v-model gives a number, not a string, so accept both.
function parsePrice(value: unknown): number | undefined {
  const text = String(value ?? '').trim()
  if (text === '') return undefined

  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : undefined
}

function priceText(value: number | undefined): string {
  return value === undefined ? '' : String(value)
}

// Filters, sort and page live in the address, so a refresh keeps them
const filters = computed(() => {
  const { minPrice, maxPrice, isAvailable, sort, page } = route.query

  return {
    restaurantId: restaurantId.value,
    page: Math.max(1, parseInt(String(page), 10) || 1),
    minPrice: parsePrice(minPrice),
    maxPrice: parsePrice(maxPrice),
    isAvailable: isAvailable === 'true' ? true : isAvailable === 'false' ? false : undefined,
    sort: (sort === 'price' || sort === '-price' ? sort : '') as MenuItemSort,
  }
})

const items = ref<MenuItem[]>([])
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
    const result = await getMenuItems({ ...filters.value, limit: PAGE_SIZE })
    if (requestId !== latestRequestId) return

    // The last item on this page was deleted or hidden by a filter: step back to the last page that still has rows
    if (result.data.length === 0 && filters.value.page > 1) {
      updateQuery({ page: String(Math.max(1, result.pagination.totalPages)) }, 'replace')
      return
    }

    items.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load the menu.'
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

// Selects change the address at once; a new filter starts again from page 1
function setSelectFilter(key: 'isAvailable' | 'sort', event: Event) {
  const value = (event.target as HTMLSelectElement).value
  updateQuery({ [key]: value || undefined, page: undefined })
}

// Price boxes: wait until the user stops typing before changing the address (and fetching)
const minText = ref(priceText(filters.value.minPrice))
const maxText = ref(priceText(filters.value.maxPrice))
let priceTimer: ReturnType<typeof setTimeout> | null = null

watch([minText, maxText], () => {
  if (priceTimer) clearTimeout(priceTimer)
  priceTimer = setTimeout(() => {
    // String(...) because a number input's v-model gives a number, which has no trim()
    updateQuery(
      {
        minPrice: String(minText.value).trim() || undefined,
        maxPrice: String(maxText.value).trim() || undefined,
        page: undefined,
      },
      'replace'
    )
  }, PRICE_DELAY_MS)
})

// Keep the boxes in sync when the address changes outside them (e.g. the Back button)
watch(
  () => filters.value.minPrice,
  (value) => {
    if (parsePrice(minText.value) !== value) minText.value = priceText(value)
  }
)
watch(
  () => filters.value.maxPrice,
  (value) => {
    if (parsePrice(maxText.value) !== value) maxText.value = priceText(value)
  }
)

onBeforeUnmount(() => {
  if (priceTimer) clearTimeout(priceTimer)
})

const availableValue = computed(() => {
  const { isAvailable } = filters.value
  return isAvailable === undefined ? '' : String(isAvailable)
})

// ----- Restaurant name for the title -----

const restaurantName = ref('')
const restaurantError = ref('')

async function loadRestaurant(id: string) {
  restaurantName.value = ''
  restaurantError.value = ''

  try {
    const result = await getRestaurantById(id)
    restaurantName.value = result.data.name
  } catch (err) {
    restaurantError.value = err instanceof Error ? err.message : 'Could not load the restaurant.'
  }
}

watch(restaurantId, loadRestaurant, { immediate: true })

// ----- Form and row actions -----

// The item being edited, or null for a new one
const editing = ref<MenuItem | null>(null)
// Changes for every new target so the form starts from fresh values
const formKey = ref(0)
// Id of the row with a request in flight; stops a second click on any row action
const busyId = ref<string | null>(null)
const actionError = ref('')

function startNew() {
  editing.value = null
  formKey.value++
}

// Load the item first, then fill the form with what the server has
async function startEdit(item: MenuItem) {
  if (busyId.value) return

  busyId.value = item._id
  actionError.value = ''

  try {
    const result = await getMenuItemById(item._id)
    editing.value = result.data
    formKey.value++
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not load the menu item.'
  } finally {
    busyId.value = null
  }
}

// Only the availability box changes: the request sends just isAvailable
async function toggleAvailable(item: MenuItem) {
  if (busyId.value) return

  busyId.value = item._id
  actionError.value = ''

  try {
    await updateMenuItem(item._id, { isAvailable: !item.isAvailable })
    // Reload so the list also follows the availability filter
    await load()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not update the menu item.'
  } finally {
    busyId.value = null
  }
}

async function removeItem(item: MenuItem) {
  if (busyId.value) return

  const confirmed = window.confirm(`Delete "${item.name}" from the menu?`)
  if (!confirmed) return

  busyId.value = item._id
  actionError.value = ''

  try {
    await deleteMenuItem(item._id)
    if (editing.value?._id === item._id) startNew()
    await load()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not delete the menu item.'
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
      <h1 class="mr-auto text-2xl font-bold">
        {{ restaurantName ? `Menu of ${restaurantName}` : 'Menu' }}
      </h1>
      <button
        type="button"
        class="rounded bg-gray-800 px-4 py-2 text-white"
        @click="startNew"
      >
        + New item
      </button>
    </div>

    <p v-if="restaurantError" class="text-red-700">{{ restaurantError }}</p>

    <div class="flex flex-wrap items-center gap-2">
      <input
        v-model="minText"
        type="number"
        min="0"
        step="0.01"
        placeholder="Min $"
        aria-label="Minimum price"
        class="w-28 rounded border border-black px-3 py-2"
      />
      <input
        v-model="maxText"
        type="number"
        min="0"
        step="0.01"
        placeholder="Max $"
        aria-label="Maximum price"
        class="w-28 rounded border border-black px-3 py-2"
      />
      <select
        :value="availableValue"
        aria-label="Availability"
        class="rounded border border-black px-3 py-2"
        @change="setSelectFilter('isAvailable', $event)"
      >
        <option value="">All items</option>
        <option value="true">Available</option>
        <option value="false">Not available</option>
      </select>
      <select
        :value="filters.sort"
        aria-label="Sort by price"
        class="rounded border border-black px-3 py-2"
        @change="setSelectFilter('sort', $event)"
      >
        <option value="">Newest</option>
        <option value="price">Price ↑</option>
        <option value="-price">Price ↓</option>
      </select>
    </div>

    <p v-if="actionError" class="text-red-700">{{ actionError }}</p>

    <p v-if="loading">Loading menu...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="items.length === 0">No menu items found.</p>
    <ul v-else class="divide-y divide-gray-300 border-y border-gray-300">
      <li
        v-for="item in items"
        :key="item._id"
        class="flex flex-wrap items-center justify-between gap-2 py-3"
        :class="{ 'text-gray-400': !item.isAvailable }"
      >
        <span>{{ item.name }} · ${{ item.price.toFixed(2) }}</span>
        <span class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-1">
            <!-- prevent: the box only changes once the server has saved it -->
            <input
              type="checkbox"
              :checked="item.isAvailable"
              :disabled="busyId !== null"
              @click.prevent="toggleAvailable(item)"
            />
            Available
          </label>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-black px-3 py-1 disabled:opacity-40"
            @click="startEdit(item)"
          >
            Edit
          </button>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-red-700 px-3 py-1 text-red-700 disabled:opacity-40"
            @click="removeItem(item)"
          >
            Delete
          </button>
        </span>
      </li>
    </ul>

    <PaginationControls :pagination="pagination" :disabled="loading" @change="goToPage" />

    <MenuItemForm
      :key="formKey"
      :restaurant-id="restaurantId"
      :menu-item="editing"
      @saved="onSaved"
    />
  </section>
</template>
