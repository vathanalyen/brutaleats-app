const BASE_URL = import.meta.env.VITE_API_URL

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

interface ErrorBody {
  error?: string
  message?: string
}

// Shared fetch wrapper used by every service in src/services/.
// Adds the base URL, sends and reads JSON, and throws an Error with the API message on failure.
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, ...rest } = options
  const headers = new Headers(rest.headers)
  const config: RequestInit = { ...rest, headers }

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
    config.body = JSON.stringify(body)
  }

  const response = await fetch(`${BASE_URL}${path}`, config)

  // 204 No Content has no body, so do not try to parse it
  if (response.status === 204) {
    return null as T
  }

  const data: (T & ErrorBody) | null = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || data?.message || `Request failed with status ${response.status}`)
  }

  return data as T
}
