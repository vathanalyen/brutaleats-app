import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

// The cart is shared by the restaurant screen and the cart screen, so it lives in a store.
// It is saved to localStorage so it survives a page refresh.
const STORAGE_KEY = 'brutaleats-cart'

export interface CartLine {
  menuItemId: string
  name: string
  // Only used for the estimate on the cart screen. The server sets the real total.
  price: number
  quantity: number
}

interface SavedCart {
  restaurantId: string
  restaurantName: string
  lines: CartLine[]
  customerPhone: string
}

function isCartLine(value: unknown): value is CartLine {
  const line = value as Partial<CartLine>
  return (
    typeof line?.menuItemId === 'string' &&
    typeof line.name === 'string' &&
    typeof line.price === 'number' &&
    Number.isInteger(line.quantity) &&
    (line.quantity as number) >= 1
  )
}

function loadSaved(): SavedCart {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SavedCart>
      return {
        restaurantId: typeof saved.restaurantId === 'string' ? saved.restaurantId : '',
        restaurantName: typeof saved.restaurantName === 'string' ? saved.restaurantName : '',
        lines: Array.isArray(saved.lines) ? saved.lines.filter(isCartLine) : [],
        customerPhone: typeof saved.customerPhone === 'string' ? saved.customerPhone : '',
      }
    }
  } catch {
    // Damaged data: start with an empty cart
  }
  return { restaurantId: '', restaurantName: '', lines: [], customerPhone: '' }
}

export const useCartStore = defineStore('cart', () => {
  const saved = loadSaved()

  const restaurantId = ref(saved.restaurantId)
  const restaurantName = ref(saved.restaurantName)
  const lines = ref<CartLine[]>(saved.lines)
  // Kept after an order so the next checkout is pre-filled
  const customerPhone = ref(saved.customerPhone)

  const isEmpty = computed(() => lines.value.length === 0)
  // Number of different dishes, shown as "Cart (n)"
  const lineCount = computed(() => lines.value.length)
  const estimate = computed(() => {
    const sum = lines.value.reduce((total, line) => total + line.price * line.quantity, 0)
    return Math.round(sum * 100) / 100
  })

  watch(
    [restaurantId, restaurantName, lines, customerPhone],
    () => {
      const data: SavedCart = {
        restaurantId: restaurantId.value,
        restaurantName: restaurantName.value,
        lines: lines.value,
        customerPhone: customerPhone.value,
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      } catch {
        // Storage is full or blocked: the cart still works for this visit
      }
    },
    { deep: true }
  )

  // Throws an Error when the cart already holds items from another restaurant
  function addItem(restaurant: { id: string; name: string }, item: { id: string; name: string; price: number }) {
    if (!isEmpty.value && restaurantId.value !== restaurant.id) {
      throw new Error(
        `Your cart has items from ${restaurantName.value}. Empty the cart first to order from ${restaurant.name}.`
      )
    }

    restaurantId.value = restaurant.id
    restaurantName.value = restaurant.name

    const existing = lines.value.find((line) => line.menuItemId === item.id)
    if (existing) {
      existing.quantity++
    } else {
      lines.value.push({ menuItemId: item.id, name: item.name, price: item.price, quantity: 1 })
    }
  }

  // Quantity must be a whole number of 1 or more. Use removeItem to take a line out.
  function setQuantity(menuItemId: string, quantity: number) {
    const line = lines.value.find((entry) => entry.menuItemId === menuItemId)
    if (!line || !Number.isInteger(quantity) || quantity < 1) return
    line.quantity = quantity
  }

  function removeItem(menuItemId: string) {
    lines.value = lines.value.filter((line) => line.menuItemId !== menuItemId)
    if (lines.value.length === 0) {
      restaurantId.value = ''
      restaurantName.value = ''
    }
  }

  // Empties the cart. The remembered phone stays.
  function clear() {
    restaurantId.value = ''
    restaurantName.value = ''
    lines.value = []
  }

  function rememberPhone(phone: string) {
    customerPhone.value = phone
  }

  return {
    restaurantId,
    restaurantName,
    lines,
    customerPhone,
    isEmpty,
    lineCount,
    estimate,
    addItem,
    setQuantity,
    removeItem,
    clear,
    rememberPhone,
  }
})
