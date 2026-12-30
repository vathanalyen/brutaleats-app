import type { RestaurantCategory } from '@/types/api'

// Category choices shown in forms and labels (values match the API's enum)
export const CATEGORY_OPTIONS: { value: RestaurantCategory; label: string }[] = [
  { value: 'khmer', label: 'Khmer' },
  { value: 'chinese', label: 'Chinese' },
  { value: 'fast-food', label: 'Fast food' },
  { value: 'drinks', label: 'Drinks' },
  { value: 'other', label: 'Other' },
]

export function categoryLabel(value: RestaurantCategory): string {
  return CATEGORY_OPTIONS.find((c) => c.value === value)?.label ?? value
}
