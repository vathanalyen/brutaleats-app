import { request } from './api'
import type { PaginatedResponse, Review, ReviewDetail, SingleResponse } from '@/types/api'

export type ReviewSort = '' | 'rating' | '-rating'

export interface ReviewQuery {
  restaurantId: string
  page?: number
  rating?: number | ''
  sort?: ReviewSort
}

export interface NewReview {
  customerName: string
  rating: number
  comment?: string
}

// GET /api/restaurants/:restaurantId/reviews — filter by stars and sort on the server, paged
export const getRestaurantReviews = ({ restaurantId, page = 1, rating = '', sort = '' }: ReviewQuery) => {
  const params = new URLSearchParams({ page: String(page) })

  if (rating !== '') params.set('rating', String(rating))
  if (sort) params.set('sort', sort)

  return request<PaginatedResponse<Review>>(`/api/restaurants/${restaurantId}/reviews?${params.toString()}`)
}

// POST /api/restaurants/:restaurantId/reviews
export const createReview = (restaurantId: string, review: NewReview) =>
  request<SingleResponse<Review>>(`/api/restaurants/${restaurantId}/reviews`, {
    method: 'POST',
    body: review,
  })

// GET /api/reviews/:id — 404 with "Review not found" when the id does not exist
export const getReviewById = (id: string) => request<SingleResponse<ReviewDetail>>(`/api/reviews/${id}`)

// Fields the edit form may send. Send only the fields that changed.
export interface UpdateReviewInput {
  rating?: number
  comment?: string
}

// PATCH /api/reviews/:id — 200 with the updated review; the restaurant rating is recalculated on the server
export const updateReview = (id: string, input: UpdateReviewInput) =>
  request<SingleResponse<Review>>(`/api/reviews/${id}`, { method: 'PATCH', body: input })

// DELETE /api/reviews/:id — answers 200 with a message (not 204)
export const deleteReview = (id: string) =>
  request<{ success: true; message: string }>(`/api/reviews/${id}`, { method: 'DELETE' })
