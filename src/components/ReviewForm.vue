<script setup lang="ts">
import { ref } from 'vue'
import { createReview } from '@/services/reviewService'

const props = defineProps<{
  restaurantId: string
}>()

const emit = defineEmits<{
  submitted: []
}>()

const customerName = ref('')
const rating = ref<number | ''>('')
const comment = ref('')
const submitting = ref(false)
const error = ref('')

async function submit() {
  // Ignore clicks while a request is in flight
  if (submitting.value) return

  if (rating.value === '') {
    error.value = 'Choose a rating from 1 to 5.'
    return
  }

  // Send only the fields the endpoint takes; leave out an empty comment
  const trimmedComment = comment.value.trim()
  const review = {
    customerName: customerName.value.trim(),
    rating: rating.value,
    ...(trimmedComment ? { comment: trimmedComment } : {}),
  }

  submitting.value = true
  error.value = ''

  try {
    await createReview(props.restaurantId, review)
    customerName.value = ''
    rating.value = ''
    comment.value = ''
    emit('submitted')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Could not send the review.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="space-y-3 rounded border border-black p-4" @submit.prevent="submit">
    <h2 class="text-lg font-bold">Write a review</h2>

    <input
      v-model="customerName"
      type="text"
      placeholder="Your name"
      required
      class="w-full rounded border border-black px-3 py-2"
    />

    <div class="flex gap-2">
      <select v-model="rating" aria-label="Rating" class="rounded border border-black px-3 py-2">
        <option value="">★ 1–5</option>
        <option v-for="n in [1, 2, 3, 4, 5]" :key="n" :value="n">{{ n }} ★</option>
      </select>
      <input
        v-model="comment"
        type="text"
        placeholder="Comment"
        maxlength="500"
        class="min-w-0 flex-1 rounded border border-black px-3 py-2"
      />
      <button
        type="submit"
        :disabled="submitting"
        class="rounded bg-gray-800 px-4 py-2 text-white disabled:opacity-50"
      >
        {{ submitting ? 'Sending...' : 'Send' }}
      </button>
    </div>

    <p v-if="error" class="text-red-700">{{ error }}</p>
  </form>
</template>
