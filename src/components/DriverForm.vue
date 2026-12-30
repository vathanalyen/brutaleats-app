<script setup lang="ts">
import { ref } from 'vue'
import { VEHICLE_OPTIONS } from '@/constants/drivers'
import { createDriver, updateDriver, type DriverInput } from '@/services/driverService'
import type { Driver, DriverVehicle } from '@/types/api'

// null means "new driver"; a driver means "edit this one"
const props = defineProps<{
  driver: Driver | null
}>()

const emit = defineEmits<{
  saved: [driver: Driver]
}>()

// The parent remounts this form for each new target, so the fields start from its values
const name = ref(props.driver?.name ?? '')
const phone = ref(props.driver?.phone ?? '')
const vehicle = ref<DriverVehicle | ''>(props.driver?.vehicle ?? '')

const saving = ref(false)
const error = ref('')

async function save() {
  // Ignore clicks while a request is in flight
  if (saving.value) return

  if (vehicle.value === '') {
    error.value = 'Choose a vehicle.'
    return
  }

  const input: DriverInput = {
    name: name.value.trim(),
    phone: phone.value.trim(),
    vehicle: vehicle.value,
  }

  saving.value = true
  error.value = ''

  try {
    const result = props.driver
      ? await updateDriver(props.driver._id, input)
      : await createDriver(input)
    emit('saved', result.data)
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Could not save the driver.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-3 rounded border border-black p-4" @submit.prevent="save">
    <h2 class="text-lg font-bold">{{ driver ? 'Edit driver' : 'New driver' }}</h2>

    <div class="flex flex-wrap gap-2">
      <input
        v-model="name"
        type="text"
        placeholder="Name"
        class="min-w-40 flex-1 rounded border border-black px-3 py-2"
      />
      <input
        v-model="phone"
        type="text"
        placeholder="Phone"
        class="min-w-40 flex-1 rounded border border-black px-3 py-2"
      />
      <select v-model="vehicle" aria-label="Vehicle" class="rounded border border-black px-3 py-2">
        <option value="">Vehicle</option>
        <option v-for="v in VEHICLE_OPTIONS" :key="v.value" :value="v.value">{{ v.label }}</option>
      </select>
    </div>

    <div>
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
