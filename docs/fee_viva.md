# StyleHub — FEE (Full-Stack Web Engineering) Viva Questions & Answers

### 1. Why did you migrate from vanilla JS / multi-HTML pages to React + React Router DOM?
React Router DOM (`BrowserRouter`, `Routes`, `Route`, dynamic `:idOrSlug` & `:id` params, `useSearchParams`) provides true SPA navigation without full page reloads, supports bookmarkable filter URLs like `/shop?gender=Women&sort=price_asc`, and cleanly separates customer views from `/admin`.

### 2. How does your React app manage global state without Redux?
We use two focused **Context API** providers:
- `AuthContext.jsx`: manages authenticated `user`, `isAdmin`, `login`, `register`, `logout`, and token validation via `/api/auth/me`.
- `StoreContext.jsx`: manages `theme` (React state, no `localStorage`), toast notifications, DB-persisted `cartItems` + `cartSummary`, and `wishlistItems`.

### 3. Why is ONLY the JWT stored in `localStorage`, and not cart, user, or product data?
Storing user roles, prices, or cart totals in `localStorage` risks stale data and client-side tampering. Keeping **only** `stylehub_jwt` in `localStorage` ensures every reload re-fetches authoritative user info (`/api/auth/me`), live stock/prices (`/api/cart`), and role claims directly from Express + MySQL.

### 4. How does Axios automatically send the JWT on protected API requests?
`frontend/src/api/client.js` registers a request interceptor on `apiClient` (`axios.create({ baseURL: '/api' })`) that reads `localStorage.getItem('stylehub_jwt')` and attaches `Authorization: Bearer <token>` on every outgoing request.

### 5. Explain how `ProtectedRoute` and `AdminRoute` work — and why frontend checks alone are not enough.
On the frontend, `ProtectedRoute` redirects unauthenticated visitors to `/login`, and `AdminRoute` shows a `403` screen to non-admin users for clean UX. However, any user can bypass frontend routing with `curl` or Postman, so **real security lives in Express** via `requireAuth` (verifying the JWT signature and active DB user) and `requireAdmin` (`req.user.role === 'admin'`).

### 6. How does the Vite dev server talk to Express without CORS issues during development?
`frontend/vite.config.js` proxies `/api` requests to `http://127.0.0.1:5000`, AND `backend/src/app.js` configures `cors()` with `CLIENT_ORIGIN` allowing `http://localhost:5173` and `http://127.0.0.1:5173` with `Authorization` and `Content-Type` headers.

### 7. Why do we hash passwords with `bcrypt` instead of SHA-256?
`bcrypt` automatically embeds a per-password random **salt** and uses an intentionally slow adaptive cost factor (`10` rounds), defending against rainbow tables and high-speed GPU brute-force attacks. Plain SHA-256 is too fast for passwords.

### 8. How does the frontend ensure users cannot tamper with product prices or checkout totals?
When a user clicks "Add to Bag" or "Place Order", the frontend sends **only** `{ variantId, quantity }` or shipping/payment fields — never prices, discounts, or totals. Express and MySQL look up `price` and `discount_percent` directly from `products` and calculate all totals server-side.

### 9. How are loading, error, and empty states handled in the UI?
Every data-fetching page (`HomePage`, `ShopPage`, `ProductDetailPage`, `CartPage`, `OrdersPage`, `AdminDashboard`) tracks `loading` and `error` states, shows clear loading indicators and error cards (including `503` if MySQL is down), and provides helpful empty-state CTAs (e.g., "Reset filters", "Explore catalog").

### 10. How did you make the UI responsive and theme-aware without UI frameworks like Tailwind or Bootstrap?
`src/styles/app.css` uses CSS Custom Properties (`:root` and `[data-theme="dark"]`), CSS Grid (`repeat(auto-fill, minmax(250px, 1fr))`, 2-column shop/checkout layouts collapsing cleanly at `1024px` and `768px`), Flexbox headers/drawers, and a dedicated mobile bottom navigation bar (`MobileNav.jsx`).
