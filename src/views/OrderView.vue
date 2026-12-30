<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getOrderById, updateOrderStatus } from '@/services/orderService'
import type { OrderDetail, OrderStatus } from '@/types/api'

const route = useRoute()
const orderId = computed(() => String(route.params.id))

// The steps of a normal order. A cancelled order shows "cancelled" instead.
const STEPS: OrderStatus[] = ['pending', 'preparing', 'delivered']

const order = ref<OrderDetail | null>(null)
const loading = ref(false)
const error = ref('')
const cancelling = ref(false)
const actionError = ref('')

const stepIndex = computed(() => (order.value ? STEPS.indexOf(order.value.status) : -1))

// Only the latest request may update the order
let latestRequestId = 0

async function loadOrder() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getOrderById(orderId.value)
    if (requestId !== latestRequestId) return
    order.value = result.data
  } catch (err) {
    if (requestId !== latestRequestId) return
    order.value = null
    error.value = err instanceof Error ? err.message : 'Could not load the order.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

async function cancelOrder() {
  // Ignore clicks while a request is in flight, and only pending orders can be cancelled
  if (cancelling.value || !order.value || order.value.status !== 'pending') return
  if (!window.confirm('Cancel this order?')) return

  cancelling.value = true
  actionError.value = ''

  try {
    const result = await updateOrderStatus(orderId.value, 'cancelled')
    // Only the status changed; the restaurant and driver stay as loaded
    order.value.status = result.data.status
  } catch (err) {
    // The order may have moved on (e.g. already preparing). Show the message, then reload the real status.
    actionError.value = err instanceof Error ? err.message : 'Could not cancel the order.'
    loadOrder()
  } finally {
    cancelling.value = false
  }
}

// A different id means a different order, so reload when the route changes
watch(orderId, loadOrder, { immediate: true })
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-2xl font-bold">Order tracking</h1>

    <p v-if="loading && !order">Loading order...</p>
    <p v-else-if="!order" class="text-red-700">{{ error }}</p>

    <template v-else>
      <header>
        <p class="font-bold">{{ order.restaurant?.name ?? 'Unknown restaurant' }}</p>
        <p class="text-sm">{{ order.customerName }} · {{ order.customerPhone }}</p>
      </header>

      <div v-if="order.status === 'cancelled'" class="rounded border border-black p-4 font-bold">
        cancelled
      </div>
      <ol v-else class="flex flex-wrap items-center gap-3">
        <li
          v-for="(step, index) in STEPS"
          :key="step"
          class="flex items-center gap-2"
          :class="index <= stepIndex ? 'font-bold' : 'text-gray-400'"
        >
          <span
            class="flex h-7 w-7 items-center justify-center rounded-full border"
            :class="index <= stepIndex ? 'border-black bg-gray-800 text-white' : 'border-gray-400'"
          >
            {{ index + 1 }}
          </span>
          {{ step }}
          <span v-if="index < STEPS.length - 1" class="px-2 text-gray-400">——</span>
        </li>
      </ol>

      <div class="space-y-2 rounded border border-black p-4">
        <p v-for="item in order.items" :key="item.menuItem">{{ item.name }} × {{ item.quantity }}</p>
        <p class="border-t border-gray-300 pt-2 font-bold">Total ${{ order.total.toFixed(2) }}</p>
      </div>

      <div class="rounded border border-black p-4">
        <p v-if="order.driver">Driver: {{ order.driver.name }} · {{ order.driver.phone }}</p>
        <p v-else class="text-gray-600">No driver assigned yet.</p>
      </div>

      <p v-if="actionError" class="text-red-700">{{ actionError }}</p>

      <div class="flex flex-wrap gap-3">
        <button
          type="button"
          :disabled="loading || cancelling"
          class="rounded border border-black px-4 py-2 disabled:border-gray-300 disabled:text-gray-300"
          @click="loadOrder"
        >
          {{ loading ? 'Refreshing...' : 'Refresh' }}
        </button>
        <button
          v-if="order.status === 'pending'"
          type="button"
          :disabled="cancelling || loading"
          class="rounded border border-black px-4 py-2 disabled:border-gray-300 disabled:text-gray-300"
          @click="cancelOrder"
        >
          {{ cancelling ? 'Cancelling...' : 'Cancel order' }}
        </button>
      </div>
    </template>
  </section>
</template>
