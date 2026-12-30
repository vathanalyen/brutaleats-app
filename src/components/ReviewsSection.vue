<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import PaginationControls from '@/components/PaginationControls.vue'
import { getRestaurantReviews, type ReviewSort } from '@/services/reviewService'
import type { Pagination, Review } from '@/types/api'

const props = defineProps<{
  restaurantId: string
  // Changes after a new review is posted, so the list reloads
  reloadKey: number
}>()

const STARS = [1, 2, 3, 4, 5]
const SORTS: { value: ReviewSort; label: string }[] = [
  { value: '', label: 'Newest' },
  { value: '-rating', label: 'Highest first' },
  { value: 'rating', label: 'Lowest first' },
]

const route = useRoute()
const router = useRouter()

// Stars, sort and page live in the address, so a refresh keeps them
const filters = computed(() => {
  const { rating, sort, page } = route.query
  const stars = Number(rating)

  return {
    rating: STARS.includes(stars) ? stars : ('' as const),
    sort: SORTS.some((s) => s.value === sort) ? (sort as ReviewSort) : ('' as const),
    page: Math.max(1, parseInt(String(page), 10) || 1),
  }
})

const reviews = ref<Review[]>([])
const pagination = ref<Pagination | null>(null)
const loading = ref(true)
const error = ref('')

let latestRequestId = 0

async function loadReviews() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getRestaurantReviews({ restaurantId: props.restaurantId, ...filters.value })
    if (requestId !== latestRequestId) return
    reviews.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load reviews.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(() => [props.restaurantId, props.reloadKey, filters.value], loadReviews, { immediate: true })

// Keep the other filters and change only the one given
function updateQuery(changes: Record<string, string | undefined>) {
  const query: Record<string, string> = {}

  for (const [key, value] of Object.entries({ ...route.query, ...changes })) {
    if (typeof value === 'string' && value !== '') query[key] = value
  }

  router.push({ query })
}

function onStarsChange(event: Event) {
  updateQuery({ rating: (event.target as HTMLSelectElement).value || undefined, page: undefined })
}

function onSortChange(event: Event) {
  updateQuery({ sort: (event.target as HTMLSelectElement).value || undefined, page: undefined })
}

function goToPage(page: number) {
  updateQuery({ page: page > 1 ? String(page) : undefined })
}
</script>

<template>
  <section class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-bold">Reviews</h2>
      <div class="flex gap-2">
        <select
          :value="filters.rating"
          aria-label="Stars"
          class="rounded border border-black px-2 py-1"
          @change="onStarsChange"
        >
          <option value="">All stars</option>
          <option v-for="n in STARS" :key="n" :value="n">{{ n }} ★</option>
        </select>
        <select
          :value="filters.sort"
          aria-label="Sort"
          class="rounded border border-black px-2 py-1"
          @change="onSortChange"
        >
          <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </div>
    </div>

    <p v-if="loading">Loading reviews...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="reviews.length === 0">No reviews yet.</p>
    <ul v-else class="divide-y divide-gray-300 border-y border-gray-300">
      <li v-for="review in reviews" :key="review._id" class="flex items-start justify-between gap-3 py-3">
        <div>
          <p>
            <span class="font-bold">{{ review.customerName }}</span>
            ★{{ review.rating }}
          </p>
          <p v-if="review.comment" class="text-sm">{{ review.comment }}</p>
        </div>
        <RouterLink :to="`/reviews/${review._id}/edit`" class="rounded border border-black px-3 py-1 text-sm">
          Edit
        </RouterLink>
      </li>
    </ul>

    <PaginationControls :pagination="pagination" :disabled="loading" @change="goToPage" />
  </section>
</template>
