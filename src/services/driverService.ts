import { request } from './api'
import type { Driver, DriverVehicle, PaginatedResponse, SingleResponse } from '@/types/api'

export interface DriverQuery {
  page?: number
  vehicle?: DriverVehicle | ''
  isAvailable?: boolean
}

// GET /api/drivers — vehicle, isAvailable and page are all sent to the server
export const getDrivers = ({ page = 1, vehicle = '', isAvailable }: DriverQuery = {}) => {
  const params = new URLSearchParams({ page: String(page) })

  if (vehicle) params.set('vehicle', vehicle)
  if (isAvailable !== undefined) params.set('isAvailable', String(isAvailable))

  return request<PaginatedResponse<Driver>>(`/api/drivers?${params.toString()}`)
}

// Fields the driver form sends
export interface DriverInput {
  name: string
  phone: string
  vehicle: DriverVehicle
}

// POST /api/drivers — 400 "Phone already exists" when the phone is taken
export const createDriver = (input: DriverInput) =>
  request<SingleResponse<Driver>>('/api/drivers', { method: 'POST', body: input })

// PATCH /api/drivers/:id — send only the fields that change.
// Setting isAvailable to true fails with 400 when the driver still has an active order.
export interface DriverUpdate extends Partial<DriverInput> {
  isAvailable?: boolean
}

export const updateDriver = (id: string, changes: DriverUpdate) =>
  request<SingleResponse<Driver>>(`/api/drivers/${id}`, { method: 'PATCH', body: changes })

// DELETE /api/drivers/:id — 400 when the driver still has an active order; answers 200 with a message
export const deleteDriver = (id: string) =>
  request<{ success: true; message: string }>(`/api/drivers/${id}`, { method: 'DELETE' })
