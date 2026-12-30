<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DriverForm from '@/components/DriverForm.vue'
import PaginationControls from '@/components/PaginationControls.vue'
import { VEHICLE_OPTIONS, vehicleLabel } from '@/constants/drivers'
import { deleteDriver, getDrivers, updateDriver } from '@/services/driverService'
import type { Driver, DriverVehicle, Pagination } from '@/types/api'

const route = useRoute()
const router = useRouter()

// Filters and page live in the address, so a refresh keeps them
const filters = computed<{ vehicle: DriverVehicle | ''; isAvailable: '' | 'true' | 'false'; page: number }>(() => {
  const { vehicle, isAvailable, page } = route.query

  return {
    vehicle:
      typeof vehicle === 'string' && VEHICLE_OPTIONS.some((v) => v.value === vehicle)
        ? (vehicle as DriverVehicle)
        : '',
    isAvailable: isAvailable === 'true' || isAvailable === 'false' ? isAvailable : '',
    page: Math.max(1, parseInt(String(page), 10) || 1),
  }
})

const drivers = ref<Driver[]>([])
const pagination = ref<Pagination | null>(null)
const loading = ref(true)
const error = ref('')

// Only the latest request may update the list
let latestRequestId = 0

async function load() {
  const requestId = ++latestRequestId
  loading.value = true
  error.value = ''

  const { vehicle, isAvailable, page } = filters.value

  try {
    const result = await getDrivers({
      page,
      vehicle,
      isAvailable: isAvailable === '' ? undefined : isAvailable === 'true',
    })
    if (requestId !== latestRequestId) return

    // The last driver on this page was deleted: step back to the last page that still has rows
    if (result.data.length === 0 && page > 1) {
      updateQuery({ page: String(Math.max(1, result.pagination.totalPages)) }, 'replace')
      return
    }

    drivers.value = result.data
    pagination.value = result.pagination
  } catch (err) {
    if (requestId !== latestRequestId) return
    error.value = err instanceof Error ? err.message : 'Could not load drivers.'
  } finally {
    if (requestId === latestRequestId) loading.value = false
  }
}

watch(filters, load, { immediate: true })

// Keep the other filters and change only the one given
function updateQuery(changes: Record<string, string | undefined>, mode: 'push' | 'replace' = 'push') {
  const query: Record<string, string> = {}

  for (const [key, value] of Object.entries({ ...route.query, ...changes })) {
    if (typeof value === 'string' && value !== '') query[key] = value
  }

  router[mode]({ query })
}

function goToPage(page: number) {
  updateQuery({ page: page > 1 ? String(page) : undefined })
}

// A new filter starts again from page 1
function changeFilter(key: 'vehicle' | 'isAvailable', event: Event) {
  const value = (event.target as HTMLSelectElement).value
  updateQuery({ [key]: value || undefined, page: undefined })
}

function onAvailableChange(driver: Driver, event: Event) {
  toggleAvailable(driver, (event.target as HTMLInputElement).checked)
}

// ----- Form and row actions -----

// The driver being edited, or null for a new one
const editing = ref<Driver | null>(null)
// Changes for every new target so the form starts from fresh values
const formKey = ref(0)
// Id of the row with a request in flight; stops a second click on any row action
const busyId = ref<string | null>(null)
const actionError = ref('')

function startNew() {
  editing.value = null
  formKey.value++
}

// The list already has every field the form needs, so no extra request is made
function startEdit(driver: Driver) {
  editing.value = driver
  formKey.value++
}

// The server refuses to make a driver with an active order available
async function toggleAvailable(driver: Driver, isAvailable: boolean) {
  if (busyId.value) return

  busyId.value = driver._id
  actionError.value = ''

  try {
    await updateDriver(driver._id, { isAvailable })
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not update the driver.'
  } finally {
    busyId.value = null
  }

  // Reload either way, so the checkbox shows what the server has
  await load()
}

// The server refuses to delete a driver with an active order
async function removeDriver(driver: Driver) {
  if (busyId.value) return

  const confirmed = window.confirm(`Delete driver "${driver.name}"?`)
  if (!confirmed) return

  busyId.value = driver._id
  actionError.value = ''

  try {
    await deleteDriver(driver._id)
    if (editing.value?._id === driver._id) startNew()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : 'Could not delete the driver.'
  } finally {
    busyId.value = null
  }

  await load()
}

// After a save, the list comes from the server again, so the new row survives a refresh
async function onSaved() {
  startNew()
  await load()
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="text-2xl font-bold">Manage drivers</h1>

    <div class="flex flex-wrap items-center gap-2">
      <select
        :value="filters.vehicle"
        aria-label="Vehicle filter"
        class="rounded border border-black px-3 py-2"
        @change="changeFilter('vehicle', $event)"
      >
        <option value="">All vehicles</option>
        <option v-for="v in VEHICLE_OPTIONS" :key="v.value" :value="v.value">{{ v.label }}</option>
      </select>
      <select
        :value="filters.isAvailable"
        aria-label="Availability filter"
        class="rounded border border-black px-3 py-2"
        @change="changeFilter('isAvailable', $event)"
      >
        <option value="">All drivers</option>
        <option value="true">Available</option>
        <option value="false">Not available</option>
      </select>
      <button
        type="button"
        class="ml-auto rounded bg-gray-800 px-4 py-2 text-white"
        @click="startNew"
      >
        + New driver
      </button>
    </div>

    <p v-if="actionError" class="text-red-700">{{ actionError }}</p>

    <p v-if="loading">Loading drivers...</p>
    <p v-else-if="error" class="text-red-700">{{ error }}</p>
    <p v-else-if="drivers.length === 0">No drivers found.</p>
    <ul v-else class="divide-y divide-gray-300 border-y border-gray-300">
      <li
        v-for="driver in drivers"
        :key="driver._id"
        class="flex flex-wrap items-center justify-between gap-2 py-3"
      >
        <span>{{ driver.name }} · {{ vehicleLabel(driver.vehicle) }} · {{ driver.phone }}</span>
        <span class="flex flex-wrap items-center gap-2">
          <label class="flex items-center gap-2">
            <input
              type="checkbox"
              :checked="driver.isAvailable"
              :disabled="busyId !== null"
              @change="onAvailableChange(driver, $event)"
            />
            Available
          </label>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-black px-3 py-1 disabled:opacity-40"
            @click="startEdit(driver)"
          >
            Edit
          </button>
          <button
            type="button"
            :disabled="busyId !== null"
            class="rounded border border-red-700 px-3 py-1 text-red-700 disabled:opacity-40"
            @click="removeDriver(driver)"
          >
            Delete
          </button>
        </span>
      </li>
    </ul>

    <PaginationControls :pagination="pagination" :disabled="loading" @change="goToPage" />

    <DriverForm :key="formKey" :driver="editing" @saved="onSaved" />
  </section>
</template>
