<script setup lang="ts">
import { ref } from 'vue'
import {
  createMenuItem,
  updateMenuItem,
  type MenuItemUpdateInput,
} from '@/services/menuItemService'
import type { MenuItem } from '@/types/api'

// null means "new item"; a menu item means "edit this one"
const props = defineProps<{
  restaurantId: string
  menuItem: MenuItem | null
}>()

const emit = defineEmits<{
  saved: [menuItem: MenuItem]
}>()

// The parent remounts this form for each new target, so the fields start from its values
const name = ref(props.menuItem?.name ?? '')
// v-model.number gives a number, or '' while the field is empty
const price = ref<number | string>(props.menuItem?.price ?? '')
const description = ref(props.menuItem?.description ?? '')

const saving = ref(false)
const error = ref('')

// Only the fields that differ from the loaded item (the availability box is not part of this form)
function changesSince(original: MenuItem, next: { name: string; description: string; price: number }) {
  const changes: MenuItemUpdateInput = {}

  if (next.name !== original.name) changes.name = next.name
  if (next.description !== (original.description ?? '')) changes.description = next.description
  if (next.price !== original.price) changes.price = next.price

  return changes
}

async function save() {
  // Ignore clicks while a request is in flight
  if (saving.value) return

  // An empty price cannot be sent as a number
  if (price.value === '' || Number.isNaN(Number(price.value))) {
    error.value = 'Enter a price.'
    return
  }

  const values = {
    name: name.value.trim(),
    description: description.value.trim(),
    price: Number(price.value),
  }

  saving.value = true
  error.value = ''

  try {
    if (props.menuItem) {
      const changes = changesSince(props.menuItem, values)

      if (Object.keys(changes).length === 0) {
        error.value = 'Nothing changed.'
        return
      }

      const result = await updateMenuItem(props.menuItem._id, changes)
      emit('saved', result.data)
    } else {
      // Leave out an empty description: the API rejects an empty string
      const result = await createMenuItem({
        name: values.name,
        price: values.price,
        restaurant: props.restaurantId,
        ...(values.description ? { description: values.description } : {}),
      })
      emit('saved', result.data)
    }
  } catch (err) {
    // The API message (e.g. "Price must be a number of at least 0.5") is shown as it is
    error.value = err instanceof Error ? err.message : 'Could not save the menu item.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-3 rounded border border-black p-4" @submit.prevent="save">
    <h2 class="text-lg font-bold">New or edit item</h2>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="name"
        type="text"
        placeholder="Name"
        aria-label="Name"
        class="min-w-48 flex-1 rounded border border-black px-3 py-2"
      />
      <input
        v-model.number="price"
        type="number"
        step="0.01"
        placeholder="Price"
        aria-label="Price"
        class="w-32 rounded border border-black px-3 py-2"
      />
    </div>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="description"
        type="text"
        placeholder="Description"
        aria-label="Description"
        class="min-w-48 flex-1 rounded border border-black px-3 py-2"
      />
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
