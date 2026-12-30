<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MenuSection from '@/components/MenuSection.vue'
import ReviewForm from '@/components/ReviewForm.vue'
import ReviewsSection from '@/components/ReviewsSection.vue'
import { getRestaurantById } from '@/services/restaurantService'
import type { Restaurant } from '@/types/api'

const route = useRoute()
const restaurantId = computed(() => String(route.params.id))

const restaurant = ref<Restaurant | null>(null)
const loading = ref(true)
const error = ref('')
// Bumped after a new review, so the reviews list reloads
const reviewsVersion = ref(0)

let latestRequestId = 0

async function loadRestaurant() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getRestaurantById(restaurantId.value)
    if (requestId !== latestRequestId) return
    restaurant.value = result.data
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load the restaurant.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

// A different id means a different restaurant, so clear the old one first
watch(
  restaurantId,
  () => {
    restaurant.value = null
    loadRestaurant()
  },
  { immediate: true }
)

// The server recalculates the rating after a review, so reload the restaurant too
function onReviewSubmitted() {
  reviewsVersion.value++
  loadRestaurant()
}
</script>

<template>
  <section class="space-y-6">
    <p v-if="loading && !restaurant">Loading restaurant...</p>
    <p v-else-if="!restaurant" class="text-red-700">{{ error }}</p>

    <template v-else>
      <header>
        <h1 class="text-2xl font-bold">{{ restaurant.name }}</h1>
        <p class="text-sm">
          ★ {{ restaurant.rating }} · {{ restaurant.isOpen ? 'Open' : 'Closed' }} · {{ restaurant.address }}
        </p>
        <p v-if="error" class="text-red-700">{{ error }}</p>
      </header>

      <MenuSection
        :restaurant-id="restaurant._id"
        :restaurant-name="restaurant.name"
        :is-open="restaurant.isOpen"
      />

      <ReviewsSection :restaurant-id="restaurant._id" :reload-key="reviewsVersion" />

      <ReviewForm :restaurant-id="restaurant._id" @submitted="onReviewSubmitted" />
    </template>
  </section>
</template>
