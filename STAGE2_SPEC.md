# BrutalEats — Stage 2 Frontend Specification & Agent Instructions

## 1. Project Overview & Paths

- **Frontend Project:** `brutaleats-app` (Vue 3, Vite, Vue Router, Pinia, TypeScript — all `.js` files are `.ts` files)
- **Vue Style:** Composition API (`<script setup>`) with `@/` import alias (configured in `tsconfig.json`)
- **Backend API Reference Path:** `/Users/aurora-fader/Study/Learn-Full-stack/Final-Project/brutaleats-api`
  - Inspect the backend routes, controllers, models, and `middleware/validator.js` in that folder whenever needed to verify exact endpoint URLs, query parameter names, request body fields/types, status codes, and response shapes.

---

## 2. Backend API Conventions (Stage 1 Reference)

- **Success responses:**
  - Single resource / create / update: `{ "success": true, "data": { ... } }`
  - Paginated list endpoints:
    ```json
    {
      "success": true,
      "data": [],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 0,
        "totalPages": 1,
        "hasNextPage": false,
        "hasPrevPage": false
      }
    }
    ```
  - Delete endpoints: either `204 No Content` (empty body — e.g., deleting an order) or `200 OK` with `{ "success": true, "message": "..." }`.
- **Error responses (`400`, `404`, etc.):**
  - `{ "success": false, "error": "Error message here" }`
- **Strict backend validation (`express-validator` + `matchedData`):**
  - Backend strictly validates JSON types (e.g., integer numbers for ratings `1–5`, real booleans, valid MongoDB ObjectIds, exact enum values, trimmed non-empty strings).
  - Always send properly typed values (numbers as numbers, booleans as booleans) and **only** the fields expected by each endpoint.

---

## 3. Existing Frontend Project Structure (`brutaleats-app`)

```text
brutaleats-app/
├── src/
│   ├── assets/
│   ├── components/                # Small reusable UI parts shared across screens
│   ├── router/
│   │   └── index.ts               # Vue Router definitions
│   ├── services/                  # All HTTP requests to the API (one function per request)
│   │   ├── api.ts                 # Shared fetch wrapper
│   │   ├── driverService.ts
│   │   ├── menuItemService.ts
│   │   ├── orderService.ts
│   │   ├── restaurantService.ts
│   │   └── reviewService.ts
│   ├── stores/
│   │   └── cart.ts                # Pinia store (shared cross-screen state only)
│   ├── types/
│   │   └── api.ts                 # Shared TypeScript types for API data
│   ├── views/                     # One file per screen
│   │   ├── CartView.vue
│   │   ├── EditReviewView.vue
│   │   ├── ManageDriversView.vue
│   │   ├── ManageMenuView.vue
│   │   ├── ManageRestaurantsView.vue
│   │   ├── MyOrdersView.vue
│   │   ├── NotFoundView.vue
│   │   ├── OrderDeskView.vue
│   │   ├── OrderView.vue
│   │   ├── RestaurantListView.vue
│   │   └── RestaurantView.vue
│   ├── App.vue
│   ├── env.d.ts                   # Types for import.meta.env
│   └── main.ts
├── .env
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. Architecture & Layering Rules (Strict)

Follow this exact one-way data flow:

```text
Views & Components (displays data, reacts to user actions)
        ↓
Store (Pinia — ONLY for state shared by multiple screens, e.g., cart)
        ↓
Services (one function per API request)
        ↓
Backend API (Stage 1 Express + MongoDB API)
```

- **Components and views NEVER call `fetch` directly.** They must call a service function, or a store action that calls a service function.
- **Services NEVER mutate UI or screen state** (no router navigation, no toasts, no refs). They only send the request and either return parsed data or throw an `Error`.
- **Views can call services directly.** Only put state in a Pinia store when more than one screen needs it (such as `src/stores/cart.ts`).

---

## 5. API Client Requirements (`src/services/api.ts`)

All service modules in `src/services/` must use `request` exported from `src/services/api.ts`.

`src/services/api.ts` MUST:
1. Prepend the base URL from `import.meta.env.VITE_API_URL`.
2. Send and parse JSON (`Content-Type: application/json` when a body is sent).
3. **Not** attempt to read or parse a response body when HTTP status is `204` (`204 No Content`).
4. Throw an `Error` containing the API's error message (from `body.error` / `body.message`) whenever HTTP status is `400` or higher (`!response.ok`).

### Service Function Pattern

```ts
// Example pattern (src/services/<resource>Service.ts)
import { request } from './api'

export const getItems = (page = 1) => request(`/api/items?page=${page}`)
```

---

## 6. Required Screen State Pattern (Composition API)

Every view/screen that loads data from the API MUST handle all **four states**:
1. **Loading** (`loading === true`)
2. **Error** (`error` message returned from the API)
3. **Empty** (successful response with no items)
4. **Data** (rendered content)

### Reference Pattern (`<script setup>`)

```vue
<script setup>
import { onMounted, ref } from 'vue'
import { getItems } from '@/services/itemService'

const items = ref([])
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    const result = await getItems()
    items.value = result.data
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <p v-if="loading">Loading...</p>
  <p v-else-if="error">{{ error }}</p>
  <p v-else-if="items.length === 0">No items yet.</p>
  <ul v-else>
    <li v-for="item in items" :key="item._id">{{ item.name }}</li>
  </ul>
</template>
```

---

## 7. API Usage Quality Rubric (20 Points — Strictly Enforced)

Every implementation will be verified via the browser **Network** tab and code review against these rules:

| Rule | Requirement & Verification |
| :--- | :--- |
| **Server-side search, filter, sort & pagination** | Always pass search, filter, sort, and page parameters to the API via query string (do not fetch all records and filter/sort/paginate only on the client). |
| **Use data already in the response** | Make **one** request for a list—never trigger N+1 follow-up requests per card/row when the list response already includes the needed data. |
| **Send only what the API needs** | Keep `POST` and `PATCH` request bodies minimal—only include fields accepted/needed by that endpoint, with exact JSON types. |
| **Trust server-computed values** | Always display `total`, `rating`, and `status` returned from the server rather than overriding them with client-side guesses. |
| **Surface API error messages** | Catch errors thrown by services and show `err.message` directly to the user in the UI (e.g., trying to order from a closed restaurant or deleting a driver with an active order). |
| **Handle `204 No Content`** | Ensure `204` responses (such as deleting an order) succeed cleanly without attempting `response.json()`. |
| **No double-submit & debounced search** | Disable submit/action buttons while a request is in flight (clicking twice must not send two requests). Debounce search inputs so fast typing does not fire a request on every keypress. |
| **Offer only allowed actions** | Only display/enable valid actions for the current state (e.g., valid next order status buttons, only eligible/available drivers in the assignment list). |
| **All requests through `src/services/`** | Zero `fetch` or HTTP client calls inside `.vue` files or Pinia stores outside service calls. |

---

## 8. Working Instructions for the Coding Agent

- Wait for me to provide the specific screen requirements, UI screenshots, and rules for each screen/task.
- Before writing any service or view code, verify the matching backend endpoint in `/Users/aurora-fader/Study/Learn-Full-stack/Final-Project/brutaleats-api` so URLs, query params, request payloads, and response fields match 100%.
- Keep all code modular, clean, and faithful to the existing folder structure and rules above.