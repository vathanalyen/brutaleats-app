<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getRestaurants } from '@/services/restaurantService'

const CATEGORIES = [
  { value: 'khmer', label: 'Khmer' },
  { value: 'chinese', label: 'Chinese' },
  { value: 'fast-food', label: 'Fast food' },
  { value: 'drinks', label: 'Drinks' },
  { value: 'other', label: 'Other' },
]

const SORTS = [
  { value: '', label: 'Newest' },
  { value: 'rating', label: 'Rating: low to high' },
  { value: '-rating', label: 'Rating: high to low' },
  { value: 'name', label: 'Name A–Z' },
]

const SEARCH_DELAY_MS = 300

const route = useRoute()
const router = useRouter()

// The page address is the source of truth for search, category, sort and page
const filters = computed(() => {
  const { search, category, sort, page } = route.query

  return {
    search: typeof search === 'string' ? search.trim() : '',
    category: CATEGORIES.some((c) => c.value === category) ? category : '',
    sort: SORTS.some((s) => s.value === sort) ? sort : '',
    page: Math.max(1, parseInt(page, 10) || 1),
  }
})

const restaurants = ref([])
const pagination = ref(null)
const loading = ref(true)
const error = ref('')
const searchText = ref(filters.value.search)

// Only the latest request may update the screen (older responses are ignored)
let latestRequestId = 0

async function load() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getRestaurants(filters.value)
    if (requestId !== latestRequestId) return

    restaurants.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err.message
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(filters, load, { immediate: true })

// Build the address from the current filters, overriding the changed ones
function updateQuery(changes, mode = 'push') {
  const next = { ...filters.value, ...changes }
  const query = {}

  if (next.search) query.search = next.search
  if (next.category) query.category = next.category
  if (next.sort) query.sort = next.sort
  if (next.page > 1) query.page = String(next.page)

  router[mode]({ query })
}

function onCategoryChange(event) {
  updateQuery({ category: event.target.value, page: 1 })
}

function onSortChange(event) {
  updateQuery({ sort: event.target.value, page: 1 })
}

function goToPage(page) {
  updateQuery({ page })
}

// Wait until the user stops typing before changing the address (and fetching)
let searchTimer = null

watch(searchText, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    updateQuery({ search: value.trim(), page: 1 }, 'replace')
  }, SEARCH_DELAY_MS)
})

// Keep the input in sync when the address changes outside the input (e.g. the Back button)
watch(
  () => filters.value.search,
  (value) => {
    if (searchText.value.trim() !== value) searchText.value = value
  }
)

onBeforeUnmount(() => clearTimeout(searchTimer))

function categoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="text-2xl font-bold">Restaurants</h1>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="searchText"
        type="search"
        placeholder="Search by name..."
        class="min-w-48 flex-1 rounded border border-black px-3 py-2"
      />
      <select
        :value="filters.category"
        aria-label="Category"
        class="rounded border border-black px-3 py-2"
        @change="onCategoryChange"
      >
        <option value="">All categories</option>
        <option v-for="c in CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
      </select>
      <select
        :value="filters.sort"
        aria-label="Sort"
        class="rounded border border-black px-3 py-2"
        @change="onSortChange"
      >
        <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
    </div>

    <p v-if="loading">Loading restaurants...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="restaurants.length === 0">No restaurants found.</p>
    <ul v-else class="grid gap-3 sm:grid-cols-2">
      <li v-for="restaurant in restaurants" :key="restaurant._id">
        <RouterLink
          :to="`/restaurants/${restaurant._id}`"
          class="block rounded border p-3"
          :class="restaurant.isOpen ? 'border-black' : 'border-dashed border-gray-400 text-gray-500'"
        >
          <p class="font-bold">{{ restaurant.name }}</p>
          <p class="text-sm">
            {{ categoryLabel(restaurant.category) }} · ★ {{ restaurant.rating }} ·
            {{ restaurant.isOpen ? 'Open' : 'Closed' }}
          </p>
        </RouterLink>
      </li>
    </ul>

    <nav v-if="pagination" class="flex items-center justify-center gap-3">
      <button
        type="button"
        :disabled="loading || !pagination.hasPrevPage"
        class="rounded border border-black px-3 py-1 disabled:opacity-40"
        @click="goToPage(pagination.page - 1)"
      >
        ← Previous
      </button>
      <span>Page {{ pagination.page }} of {{ pagination.totalPages }}</span>
      <button
        type="button"
        :disabled="loading || !pagination.hasNextPage"
        class="rounded border border-black px-3 py-1 disabled:opacity-40"
        @click="goToPage(pagination.page + 1)"
      >
        Next →
      </button>
    </nav>
  </section>
</template>
