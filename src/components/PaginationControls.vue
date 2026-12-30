<script setup lang="ts">
import type { Pagination } from '@/types/api'

defineProps<{
  pagination: Pagination | null
  disabled?: boolean
}>()

const emit = defineEmits<{
  change: [page: number]
}>()
</script>

<template>
  <nav v-if="pagination" class="flex items-center justify-center gap-3">
    <button
      type="button"
      :disabled="disabled || !pagination.hasPrevPage"
      class="rounded border border-black px-3 py-1 disabled:opacity-40"
      @click="emit('change', pagination.page - 1)"
    >
      ← Previous
    </button>
    <span>Page {{ pagination.page }} of {{ pagination.totalPages }}</span>
    <button
      type="button"
      :disabled="disabled || !pagination.hasNextPage"
      class="rounded border border-black px-3 py-1 disabled:opacity-40"
      @click="emit('change', pagination.page + 1)"
    >
      Next →
    </button>
  </nav>
</template>
