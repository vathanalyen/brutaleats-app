<script setup lang="ts">
import { ref, watch } from 'vue'
import { getMenuItems } from '@/services/menuItemService'
import { useCartStore } from '@/stores/cart'
import type { MenuItem } from '@/types/api'

const props = defineProps<{
  restaurantId: string
  restaurantName: string
  isOpen: boolean
}>()

const cart = useCartStore()

const items = ref<MenuItem[]>([])
const loading = ref(true)
const error = ref('')
const addError = ref('')

// Only the latest request may update the list
let latestRequestId = 0

async function loadMenu(restaurantId: string) {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getMenuItems({ restaurantId })
    if (requestId !== latestRequestId) return
    items.value = result.data
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load the menu.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(() => props.restaurantId, loadMenu, { immediate: true })

function addToCart(item: MenuItem) {
  addError.value = ''
  try {
    cart.addItem(
      { id: props.restaurantId, name: props.restaurantName },
      { id: item._id, name: item.name, price: item.price }
    )
  } catch (err) {
    addError.value = err instanceof Error ? err.message : 'Could not add the item.'
  }
}
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-lg font-bold">Menu</h2>

    <p v-if="loading">Loading menu...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="items.length === 0">No menu items yet.</p>
    <p v-if="addError" class="text-red-700">{{ addError }}</p>
    <ul v-else class="divide-y divide-gray-300 border-y border-gray-300">
      <li
        v-for="item in items"
        :key="item._id"
        class="flex items-center justify-between gap-3 py-3"
        :class="{ 'text-gray-400': !item.isAvailable }"
      >
        <span>
          {{ item.name }} · ${{ item.price.toFixed(2) }}
          <span v-if="!item.isAvailable">· not available</span>
        </span>
        <button
          v-if="isOpen"
          type="button"
          :disabled="!item.isAvailable"
          @click="addToCart(item)"
          class="rounded border border-black bg-gray-800 px-3 py-1 text-white disabled:border-gray-300 disabled:bg-white disabled:text-gray-300"
        >
          + Add
        </button>
      </li>
    </ul>
  </section>
</template>
