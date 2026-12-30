import type { DriverVehicle } from '@/types/api'

// Vehicle choices shown in forms and labels (values match the API's enum)
export const VEHICLE_OPTIONS: { value: DriverVehicle; label: string }[] = [
  { value: 'motorbike', label: 'Motorbike' },
  { value: 'tuktuk', label: 'Tuk-tuk' },
  { value: 'car', label: 'Car' },
]

export function vehicleLabel(value: DriverVehicle): string {
  return VEHICLE_OPTIONS.find((v) => v.value === value)?.label ?? value
}
