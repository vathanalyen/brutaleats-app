import { request } from './api'
import type { MenuItem, PaginatedResponse, SingleResponse } from '@/types/api'

// '' means the server's default order (newest first)
export type MenuItemSort = '' | 'price' | '-price'

export interface MenuItemQuery {
  restaurantId: string
  page?: number
  limit?: number
  minPrice?: number
  maxPrice?: number
  isAvailable?: boolean
  sort?: MenuItemSort
}

// GET /api/menu-items — the server filters by restaurant, price and availability, sorts and pages
export const getMenuItems = ({
  restaurantId,
  page = 1,
  limit = 100,
  minPrice,
  maxPrice,
  isAvailable,
  sort = '',
}: MenuItemQuery) => {
  const params = new URLSearchParams({
    restaurant: restaurantId,
    page: String(page),
    limit: String(limit),
  })

  if (minPrice !== undefined) params.set('minPrice', String(minPrice))
  if (maxPrice !== undefined) params.set('maxPrice', String(maxPrice))
  if (isAvailable !== undefined) params.set('isAvailable', String(isAvailable))
  if (sort) params.set('sort', sort)

  return request<PaginatedResponse<MenuItem>>(`/api/menu-items?${params.toString()}`)
}

// GET /api/menu-items/:id — 404 with "Menu item not found" when the id does not exist
export const getMenuItemById = (id: string) => request<SingleResponse<MenuItem>>(`/api/menu-items/${id}`)

// Fields the create request sends. isAvailable is left out: the server defaults it to true.
export interface MenuItemCreateInput {
  name: string
  description?: string
  price: number
  restaurant: string
}

// Only the fields that changed. The restaurant can never change, so it is not part of this type.
export interface MenuItemUpdateInput {
  name?: string
  description?: string
  price?: number
  isAvailable?: boolean
}

// POST /api/menu-items
export const createMenuItem = (input: MenuItemCreateInput) =>
  request<SingleResponse<MenuItem>>('/api/menu-items', { method: 'POST', body: input })

// PATCH /api/menu-items/:id — send only the fields that changed
export const updateMenuItem = (id: string, input: MenuItemUpdateInput) =>
  request<SingleResponse<MenuItem>>(`/api/menu-items/${id}`, { method: 'PATCH', body: input })

// DELETE /api/menu-items/:id — answers 200 with a message
export const deleteMenuItem = (id: string) =>
  request<{ success: true; message: string }>(`/api/menu-items/${id}`, { method: 'DELETE' })
