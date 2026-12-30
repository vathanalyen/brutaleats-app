<script setup lang="ts">
import { ref } from 'vue'
import { CATEGORY_OPTIONS } from '@/constants/restaurants'
import { createRestaurant, updateRestaurant, type RestaurantInput } from '@/services/restaurantService'
import type { Restaurant, RestaurantCategory } from '@/types/api'

// null means "new restaurant"; a restaurant means "edit this one"
const props = defineProps<{
  restaurant: Restaurant | null
}>()

const emit = defineEmits<{
  saved: [restaurant: Restaurant]
}>()

// The parent remounts this form for each new target, so the fields start from its values
const name = ref(props.restaurant?.name ?? '')
const category = ref<RestaurantCategory | ''>(props.restaurant?.category ?? '')
const address = ref(props.restaurant?.address ?? '')
const phone = ref(props.restaurant?.phone ?? '')
const isOpen = ref(props.restaurant?.isOpen ?? true)

const saving = ref(false)
const error = ref('')

async function save() {
  // Ignore clicks while a request is in flight
  if (saving.value) return

  if (category.value === '') {
    error.value = 'Choose a category.'
    return
  }

  // Leave out an empty phone: the API rejects an empty string
  const trimmedPhone = phone.value.trim()
  const input: RestaurantInput = {
    name: name.value.trim(),
    category: category.value,
    address: address.value.trim(),
    isOpen: isOpen.value,
    ...(trimmedPhone ? { phone: trimmedPhone } : {}),
  }

  saving.value = true
  error.value = ''

  try {
    const result = props.restaurant
      ? await updateRestaurant(props.restaurant._id, input)
      : await createRestaurant(input)
    emit('saved', result.data)
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Could not save the restaurant.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-3 rounded border border-black p-4" @submit.prevent="save">
    <h2 class="text-lg font-bold">{{ restaurant ? 'Edit restaurant' : 'New restaurant' }}</h2>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="name"
        type="text"
        placeholder="Name"
        class="min-w-48 flex-1 rounded border border-black px-3 py-2"
      />
      <select v-model="category" aria-label="Category" class="rounded border border-black px-3 py-2">
        <option value="">Category</option>
        <option v-for="c in CATEGORY_OPTIONS" :key="c.value" :value="c.value">{{ c.label }}</option>
      </select>
    </div>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="address"
        type="text"
        placeholder="Address"
        class="min-w-48 flex-1 rounded border border-black px-3 py-2"
      />
      <input
        v-model="phone"
        type="text"
        placeholder="Phone"
        class="min-w-40 flex-1 rounded border border-black px-3 py-2"
      />
    </div>

    <div class="flex items-center gap-3">
      <label class="flex items-center gap-2">
        <input v-model="isOpen" type="checkbox" />
        Open
      </label>
      <button
        type="submit"
        :disabled="saving"
        class="rounded bg-gray-800 px-4 py-2 text-white disabled:opacity-50"
      >
        {{ saving ? 'Saving...' : 'Save' }}
      </button>
    </div>

    <p v-if="error" class="text-red-700">{{ error }}</p>
  </form>
</template>
