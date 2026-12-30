<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCartStore } from '@/stores/cart'
import { createOrder } from '@/services/orderService'

const router = useRouter()
const cart = useCartStore()

const customerName = ref('')
const customerPhone = ref(cart.customerPhone)
const submitting = ref(false)
const error = ref('')

const estimate = computed(() => cart.estimate.toFixed(2))

async function placeOrder() {
  // Ignore clicks while a request is in flight
  if (submitting.value || cart.isEmpty) return

  const name = customerName.value.trim()
  const phone = customerPhone.value.trim()
  if (!name || !phone) {
    error.value = 'Enter your name and phone number.'
    return
  }

  submitting.value = true
  error.value = ''

  try {
    // Only the fields the endpoint takes. No prices: the server calculates the total.
    const result = await createOrder({
      customerName: name,
      customerPhone: phone,
      restaurant: cart.restaurantId,
      items: cart.lines.map((line) => ({ menuItem: line.menuItemId, quantity: line.quantity })),
    })

    cart.rememberPhone(phone)
    // The order page loads the order from the server, so it shows the server's total
    await router.push({ name: 'order', params: { id: result.data._id } })
    cart.clear()
  } catch (err) {
    // The cart is kept, so the user can change it and try again
    error.value = err instanceof Error ? err.message : 'Could not place the order.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="space-y-6">
    <h1 class="text-2xl font-bold">Cart and checkout</h1>

    <template v-if="cart.isEmpty">
      <p>Your cart is empty.</p>
      <RouterLink to="/" class="underline">Browse restaurants</RouterLink>
    </template>

    <template v-else>
      <h2 class="text-lg font-bold">{{ cart.restaurantName }}</h2>

      <ul class="divide-y divide-gray-300 border-y border-gray-300">
        <li
          v-for="line in cart.lines"
          :key="line.menuItemId"
          class="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <span>{{ line.name }} · ${{ line.price.toFixed(2) }}</span>

          <div class="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease quantity"
              :disabled="submitting || line.quantity <= 1"
              class="rounded border border-black px-3 py-1 disabled:border-gray-300 disabled:text-gray-300"
              @click="cart.setQuantity(line.menuItemId, line.quantity - 1)"
            >
              −
            </button>
            <span class="w-8 text-center">{{ line.quantity }}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              :disabled="submitting"
              class="rounded border border-black px-3 py-1 disabled:border-gray-300 disabled:text-gray-300"
              @click="cart.setQuantity(line.menuItemId, line.quantity + 1)"
            >
              +
            </button>
            <button
              type="button"
              :disabled="submitting"
              class="rounded border border-black px-3 py-1 disabled:border-gray-300 disabled:text-gray-300"
              @click="cart.removeItem(line.menuItemId)"
            >
              Remove
            </button>
          </div>
        </li>
      </ul>

      <p class="text-right text-lg font-bold">Estimate: ${{ estimate }}</p>

      <form class="space-y-3" @submit.prevent="placeOrder">
        <input
          v-model="customerName"
          type="text"
          placeholder="Your name"
          :disabled="submitting"
          class="w-full rounded border border-black px-3 py-2"
        />
        <input
          v-model="customerPhone"
          type="tel"
          placeholder="Phone"
          :disabled="submitting"
          class="w-full rounded border border-black px-3 py-2"
        />

        <p v-if="error" class="text-red-700">{{ error }}</p>

        <button
          type="submit"
          :disabled="submitting"
          class="w-full rounded border border-black bg-gray-800 px-3 py-2 text-white disabled:bg-gray-400"
        >
          {{ submitting ? 'Placing order...' : 'Place order' }}
        </button>
      </form>
    </template>
  </section>
</template>
