<script setup lang="ts">
import { onMounted, ref } from 'vue'
import PaginationControls from '@/components/PaginationControls.vue'
import { useCartStore } from '@/stores/cart'
import { getOrders } from '@/services/orderService'
import type { OrderListItem, OrderStatus, Pagination } from '@/types/api'

const PAGE_SIZE = 10
const STATUSES: OrderStatus[] = ['pending', 'preparing', 'delivered', 'cancelled']

const cart = useCartStore()

// What the user has typed or picked in the form
const phoneInput = ref(cart.customerPhone)
const statusInput = ref<'' | OrderStatus>('')

// The search behind the list on screen. Changing the form does not change the list until "Show" is pressed.
const activePhone = ref('')
const activeStatus = ref<'' | OrderStatus>('')
const searched = ref(false)

const orders = ref<OrderListItem[]>([])
const pagination = ref<Pagination | null>(null)
const loading = ref(false)
const error = ref('')

// Only the latest request may update the list
let latestRequestId = 0

async function load(page: number) {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getOrders({
      customerPhone: activePhone.value,
      status: activeStatus.value,
      page,
      limit: PAGE_SIZE,
    })
    if (requestId !== latestRequestId) return
    orders.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    orders.value = []
    pagination.value = null
    error.value = err instanceof Error ? err.message : 'Could not load your orders.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

function show() {
  // Ignore clicks while a request is in flight
  if (loading.value) return

  const phone = phoneInput.value.trim()
  if (!phone) {
    // No phone means no list: the server would return everyone's orders
    orders.value = []
    pagination.value = null
    searched.value = false
    error.value = 'Enter the phone number you ordered with.'
    return
  }

  activePhone.value = phone
  activeStatus.value = statusInput.value
  searched.value = true
  load(1)
}

// Show the last order's phone straight away, when there is one
onMounted(() => {
  if (phoneInput.value.trim()) show()
})
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-2xl font-bold">My orders</h1>

    <form class="flex flex-wrap gap-2" @submit.prevent="show">
      <input
        v-model="phoneInput"
        type="tel"
        placeholder="Phone: 098765432"
        :disabled="loading"
        class="min-w-0 flex-1 rounded border border-black px-3 py-2"
      />
      <select
        v-model="statusInput"
        aria-label="Status"
        :disabled="loading"
        class="rounded border border-black px-3 py-2"
      >
        <option value="">All statuses</option>
        <option v-for="status in STATUSES" :key="status" :value="status">{{ status }}</option>
      </select>
      <button
        type="submit"
        :disabled="loading"
        class="rounded border border-black bg-gray-800 px-4 py-2 text-white disabled:bg-gray-400"
      >
        Show
      </button>
    </form>

    <p v-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="loading && orders.length === 0">Loading orders...</p>
    <p v-else-if="!searched">Enter the phone number you ordered with to see your orders.</p>
    <p v-else-if="orders.length === 0">
      No orders found{{ activeStatus ? ` with status ${activeStatus}` : '' }}.
    </p>

    <template v-else>
      <ul class="divide-y divide-gray-300 border-y border-gray-300">
        <li
          v-for="order in orders"
          :key="order._id"
          class="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <span>
            {{ order.restaurant?.name ?? 'Unknown restaurant' }} · ${{ order.total.toFixed(2) }} · {{ order.status }}
          </span>
          <RouterLink
            :to="{ name: 'order', params: { id: order._id } }"
            class="rounded border border-black px-3 py-1"
          >
            Track
          </RouterLink>
        </li>
      </ul>

      <PaginationControls :pagination="pagination" :disabled="loading" @change="load" />
    </template>
  </section>
</template>
