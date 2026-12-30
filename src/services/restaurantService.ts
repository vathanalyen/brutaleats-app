import { request } from './api'
import type { PaginatedResponse, Restaurant, RestaurantCategory, SingleResponse } from '@/types/api'

export interface RestaurantQuery {
  page?: number
  limit?: number
  search?: string
  category?: RestaurantCategory | ''
  sort?: string
}

// GET /api/restaurants — search, category, sort, page and limit are all sent to the server
export const getRestaurants = ({ page = 1, limit, search = '', category = '', sort = '' }: RestaurantQuery = {}) => {
  const params = new URLSearchParams({ page: String(page) })

  if (limit !== undefined) params.set('limit', String(limit))
  if (search) params.set('search', search)
  if (category) params.set('category', category)
  if (sort) params.set('sort', sort)

  return request<PaginatedResponse<Restaurant>>(`/api/restaurants?${params.toString()}`)
}

// GET /api/restaurants/:id — 404 with "Restaurant not found" when the id does not exist
export const getRestaurantById = (id: string) => request<SingleResponse<Restaurant>>(`/api/restaurants/${id}`)

// Fields the staff form sends. The rating is never sent: the server calculates it.
export interface RestaurantInput {
  name: string
  category: RestaurantCategory
  address: string
  phone?: string
  isOpen: boolean
}

// POST /api/restaurants
export const createRestaurant = (input: RestaurantInput) =>
  request<SingleResponse<Restaurant>>('/api/restaurants', { method: 'POST', body: input })

// PUT /api/restaurants/:id — the whole restaurant is sent
export const updateRestaurant = (id: string, input: RestaurantInput) =>
  request<SingleResponse<Restaurant>>(`/api/restaurants/${id}`, { method: 'PUT', body: input })

// DELETE /api/restaurants/:id — also deletes the restaurant's menu items, orders and reviews; answers 204
export const deleteRestaurant = (id: string) => request<void>(`/api/restaurants/${id}`, { method: 'DELETE' })
