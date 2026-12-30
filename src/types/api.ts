// Shapes of the data the Stage 1 API returns (see brutaleats-api/models and controllers)

export type RestaurantCategory = 'khmer' | 'chinese' | 'fast-food' | 'drinks' | 'other'

export interface Restaurant {
  _id: string
  name: string
  category: RestaurantCategory
  address: string
  phone?: string
  rating: number
  isOpen: boolean
  createdAt: string
  updatedAt: string
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface PaginatedResponse<T> {
  success: true
  data: T[]
  pagination: Pagination
}

export interface SingleResponse<T> {
  success: true
  data: T
}

export interface MenuItem {
  _id: string
  name: string
  description?: string
  price: number
  restaurant: string
  isAvailable: boolean
  createdAt: string
  updatedAt: string
}

export interface Review {
  _id: string
  restaurant: string
  customerName: string
  rating: number
  comment?: string
  createdAt: string
  updatedAt: string
}

// GET /api/reviews/:id: the restaurant is populated with its name only
export interface ReviewDetail extends Omit<Review, 'restaurant'> {
  restaurant: { _id: string; name: string } | null
}

export type DriverVehicle = 'motorbike' | 'tuktuk' | 'car'

// Shape returned by /api/drivers (see brutaleats-api/models/Driver.js)
export interface Driver {
  _id: string
  name: string
  phone: string
  vehicle: DriverVehicle
  isAvailable: boolean
  createdAt: string
  updatedAt: string
}

export type OrderStatus = 'pending' | 'preparing' | 'delivered' | 'cancelled'

export interface OrderItem {
  menuItem: string
  name: string
  price: number
  quantity: number
}

export interface Order {
  _id: string
  customerName: string
  customerPhone: string
  restaurant: string
  driver?: string
  items: OrderItem[]
  total: number
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

// GET /api/orders: the restaurant and driver are populated with their name and phone.
// The restaurant is null if it was deleted. The driver is null or missing when none is assigned.
export interface OrderListItem extends Omit<Order, 'restaurant' | 'driver'> {
  restaurant: { _id: string; name: string; phone?: string } | null
  driver?: { _id: string; name: string; phone: string } | null
}

// GET /api/orders/:id: the restaurant and driver are populated. The driver is null when none is assigned.
export interface OrderDetail extends Omit<Order, 'restaurant' | 'driver'> {
  restaurant: { _id: string; name: string; phone?: string } | null
  driver: { _id: string; name: string; phone: string } | null
}
