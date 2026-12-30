<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import PaginationControls from '@/components/PaginationControls.vue'
import { deleteOrder, getOrders, updateOrderStatus } from '@/services/orderService'
import { getRestaurants } from '@/services/restaurantService'
import type { OrderListItem, OrderStatus, Pagination, Restaurant } from '@/types/api'

const PAGE_SIZE = 10
const RESTAURANT_LIMIT = 100
const STATUSES: OrderStatus[] = ['pending', 'preparing', 'delivered', 'cancelled']

// The buttons each status allows (the order lifecycle). Delivered and cancelled orders have no step forward.
const NEXT_STEPS: Record<OrderStatus, { label: string; to: OrderStatus }[]> = {
  pending: [
    { label: 'Prepare', to: 'preparing' },
    { label: 'Cancel', to: 'cancelled' },
  ],
  preparing: [{ label: 'Delivered', to: 'delivered' }],
  delivered: [],
  cancelled: [],
}

// The server only deletes pending or cancelled orders
const DELETABLE: OrderStatus[] = ['pending', 'cancelled']

const statusFilter = ref<'' | OrderStatus>('')
const restaurantFilter = ref('')
const restaurants = ref<Restaurant[]>([])
const restaurantsError = ref('')

const orders = ref<OrderListItem[]>([])
const pagination = ref<Pagination | null>(null)
const loading = ref(false)
const error = ref('')

// The order whose button was pressed. While it is set, every action button is off.
const busyOrderId = ref('')
const actionError = ref('')

// Only the latest request may update the list
let latestRequestId = 0

async function loadOrders(page = 1) {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  try {
    const result = await getOrders({
      status: statusFilter.value,
      restaurant: restaurantFilter.value,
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
    error.value = err instanceof Error ? err.message : 'Could not load the orders.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

async function loadRestaurants() {
  try {
    const result = await getRestaurants({ limit: RESTAURANT_LIMIT })
    restaurants.value = result.data
  } catch (err) {
    restaurantsError.value = err instanceof Error ? err.message : 'Could not load the restaurants.'
  }
}

// Reloads the page the user is on after a change. If it is now empty, the list shows that.
async function reloadCurrentPage() {
  await loadOrders(pagination.value?.page ?? 1)
}

async function runAction(order: OrderListItem, action: () => Promise<unknown>) {
  // Ignore clicks while any request is in flight
  if (busyOrderId.value) return

  busyOrderId.value = order._id
  actionError.value = ''

  try {
    await action()
    await reloadCurrentPage()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'The action failed.'
    // Reload so the list shows the order's real status
    await reloadCurrentPage()
  } finally {
    busyOrderId.value = ''
  }
}

function changeStatus(order: OrderListItem, to: OrderStatus) {
  return runAction(order, () => updateOrderStatus(order._id, to))
}

function removeOrder(order: OrderListItem) {
  if (!DELETABLE.includes(order.status)) return
  if (!window.confirm('Delete this order? This cannot be undone.')) return
  return runAction(order, () => deleteOrder(order._id))
}

// Filters go to the server. Changing one starts again from page 1.
watch([statusFilter, restaurantFilter], () => loadOrders(1), { immediate: true })

onMounted(loadRestaurants)
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-2xl font-bold">Order desk</h1>

    <div class="flex flex-wrap gap-2">
      <select
        v-model="statusFilter"
        aria-label="Status"
        :disabled="loading"
        class="rounded border border-black px-3 py-2"
      >
        <option value="">All statuses</option>
        <option v-for="status in STATUSES" :key="status" :value="status">{{ status }}</option>
      </select>
      <select
        v-model="restaurantFilter"
        aria-label="Restaurant"
        :disabled="loading"
        class="rounded border border-black px-3 py-2"
      >
        <option value="">All restaurants</option>
        <option v-for="restaurant in restaurants" :key="restaurant._id" :value="restaurant._id">
          {{ restaurant.name }}
        </option>
      </select>
    </div>
    <p v-if="restaurantsError" class="text-red-700">{{ restaurantsError }}</p>

    <p v-if="actionError" class="text-red-700">{{ actionError }}</p>

    <p v-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="loading && orders.length === 0">Loading orders...</p>
    <p v-else-if="orders.length === 0">No orders match these filters.</p>

    <template v-else>
      <ul class="space-y-3">
        <li v-for="order in orders" :key="order._id" class="space-y-2 rounded border border-black p-4">
          <p>
            {{ order.customerName }} · {{ order.restaurant?.name ?? 'Unknown restaurant' }} ·
            ${{ order.total.toFixed(2) }} · {{ order.status }}
            <span v-if="order.driver">· Driver: {{ order.driver.name }}</span>
          </p>

          <div class="flex flex-wrap gap-2">
            <button
              v-for="step in NEXT_STEPS[order.status]"
              :key="step.to"
              type="button"
              :disabled="busyOrderId !== ''"
              class="rounded border border-black px-3 py-1 disabled:border-gray-300 disabled:text-gray-300"
              :class="step.to === 'preparing' || step.to === 'delivered' ? 'bg-gray-800 text-white disabled:bg-gray-400' : ''"
              @click="changeStatus(order, step.to)"
            >
              {{ busyOrderId === order._id ? 'Saving...' : step.label }}
            </button>
            <button
              v-if="DELETABLE.includes(order.status)"
              type="button"
              :disabled="busyOrderId !== ''"
              class="rounded border border-black px-3 py-1 disabled:border-gray-300 disabled:text-gray-300"
              @click="removeOrder(order)"
            >
              Delete
            </button>
          </div>
        </li>
      </ul>

      <PaginationControls :pagination="pagination" :disabled="loading || busyOrderId !== ''" @change="loadOrders" />
    </template>
  </section>
</template>
