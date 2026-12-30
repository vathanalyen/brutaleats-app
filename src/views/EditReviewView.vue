<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { deleteReview, getReviewById, updateReview } from '@/services/reviewService'
import type { ReviewDetail } from '@/types/api'

const route = useRoute()
const router = useRouter()

const reviewId = computed(() => String(route.params.id))

const review = ref<ReviewDetail | null>(null)
const loading = ref(true)
const loadError = ref('')

// Form fields, plus the saved values so only the changed fields are sent
const rating = ref<number | ''>('')
const comment = ref('')
const savedRating = ref<number>(0)
const savedComment = ref('')

// One flag for Save and Delete, so a second click cannot send a second request
const busy = ref(false)
const actionError = ref('')

let latestRequestId = 0

async function loadReview() {
  const requestId = ++latestRequestId
  loading.value = true
  loadError.value = ''
  review.value = null

  try {
    const result = await getReviewById(reviewId.value)
    if (requestId !== latestRequestId) return
    review.value = result.data
    rating.value = result.data.rating
    comment.value = result.data.comment ?? ''
    savedRating.value = result.data.rating
    savedComment.value = result.data.comment ?? ''
  } catch (err) {
    if (requestId !== latestRequestId) return
    loadError.value = err instanceof Error ? err.message : 'Could not load the review.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(reviewId, loadReview, { immediate: true })

// After save or delete, go back to the restaurant the review belongs to
function backToRestaurant() {
  const restaurantId = review.value?.restaurant?._id
  router.push(restaurantId ? `/restaurants/${restaurantId}` : '/')
}

async function save() {
  if (busy.value) return

  if (rating.value === '') {
    actionError.value = 'Choose a rating from 1 to 5.'
    return
  }

  const trimmedComment = comment.value.trim()

  // The API cannot clear a comment, so an emptied comment cannot be saved
  if (trimmedComment === '' && savedComment.value !== '') {
    actionError.value = 'The comment cannot be empty. Write a new comment or restore the old one.'
    return
  }

  // Send only the fields that changed
  const changes: { rating?: number; comment?: string } = {}
  if (rating.value !== savedRating.value) changes.rating = rating.value
  if (trimmedComment !== savedComment.value) changes.comment = trimmedComment

  // Nothing changed: no request needed
  if (Object.keys(changes).length === 0) {
    backToRestaurant()
    return
  }

  busy.value = true
  actionError.value = ''

  try {
    await updateReview(reviewId.value, changes)
    backToRestaurant()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not save the review.'
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (busy.value) return
  if (!window.confirm('Delete this review? This cannot be undone.')) return

  busy.value = true
  actionError.value = ''

  try {
    await deleteReview(reviewId.value)
    backToRestaurant()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not delete the review.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="space-y-4">
    <p v-if="loading">Loading review...</p>
    <p v-else-if="loadError" class="text-red-700">{{ loadError }}</p>

    <template v-else-if="review">
      <h1 class="text-2xl font-bold">Review for {{ review.restaurant?.name ?? 'this restaurant' }}</h1>

      <form class="space-y-4" @submit.prevent="save">
        <div class="flex items-center gap-3">
          <label for="review-rating" class="w-20">Rating</label>
          <select
            id="review-rating"
            v-model="rating"
            :disabled="busy"
            class="rounded border border-black px-3 py-2"
          >
            <option v-for="n in [1, 2, 3, 4, 5]" :key="n" :value="n">{{ n }} ★</option>
          </select>
        </div>

        <div class="space-y-1">
          <label for="review-comment">Comment</label>
          <textarea
            id="review-comment"
            v-model="comment"
            :disabled="busy"
            maxlength="500"
            rows="4"
            class="w-full rounded border border-black px-3 py-2"
          />
        </div>

        <div class="flex gap-2">
          <button
            type="submit"
            :disabled="busy"
            class="rounded bg-gray-800 px-4 py-2 text-white disabled:opacity-50"
          >
            {{ busy ? 'Working...' : 'Save' }}
          </button>
          <button
            type="button"
            :disabled="busy"
            class="rounded border border-black px-4 py-2 text-red-700 disabled:opacity-50"
            @click="remove"
          >
            Delete review
          </button>
        </div>

        <p v-if="actionError" class="text-red-700">{{ actionError }}</p>
      </form>
    </template>
  </section>
</template>
