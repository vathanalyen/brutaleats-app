import { request } from './api'
import type { Order, OrderDetail, OrderListItem, OrderStatus, PaginatedResponse, SingleResponse } from '@/types/api'

// Fields the checkout sends. Prices and the total are never sent: the server calculates them.
export interface CreateOrderInput {
  customerName: string
  customerPhone: string
  restaurant: string
  items: { menuItem: string; quantity: number }[]
}

// POST /api/orders — 201 with the created order; 400/404 with an error message (closed, unavailable, ...)
export const createOrder = (input: CreateOrderInput) =>
  request<SingleResponse<Order>>('/api/orders', { method: 'POST', body: input })

export interface OrderQuery {
  // Customer screens must always send it: without a phone the server returns every customer's orders.
  // Staff screens leave it out to see all orders.
  customerPhone?: string
  // '' means all statuses
  status?: '' | OrderStatus
  // '' means all restaurants
  restaurant?: string
  page?: number
  limit?: number
}

// GET /api/orders — filtered by phone, status and restaurant, paged, newest first.
// Each order includes its restaurant's name and its driver.
export const getOrders = ({ customerPhone = '', status = '', restaurant = '', page = 1, limit = 10 }: OrderQuery = {}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })

  if (customerPhone) params.set('customerPhone', customerPhone)
  if (status) params.set('status', status)
  if (restaurant) params.set('restaurant', restaurant)

  return request<PaginatedResponse<OrderListItem>>(`/api/orders?${params.toString()}`)
}

// GET /api/orders/:id — 404 "Order not found" or 400 "Invalid id"
export const getOrderById = (id: string) => request<SingleResponse<OrderDetail>>(`/api/orders/${id}`)

// PATCH /api/orders/:id/status — 400 with "Cannot change status from X to Y" when the change is not allowed.
// The response order is not populated, so only its status is used.
export const updateOrderStatus = (id: string, status: OrderStatus) =>
  request<SingleResponse<Order>>(`/api/orders/${id}/status`, { method: 'PATCH', body: { status } })

// DELETE /api/orders/:id — only pending or cancelled orders; 400 for other statuses; answers 204 with no body
export const deleteOrder = (id: string) => request<void>(`/api/orders/${id}`, { method: 'DELETE' })
