# StyleHub — Academic Project Report (FEE + DBMS)

**Project Title:** StyleHub — Full-Stack Online Clothing Store  
**Tagline:** *"Discover Your Style. Define Your Look."*  
**Course:** 3rd Semester B.E. CSE (Front End Engineering + Database Management Systems)  
**Institution:** Chitkara University  
**Tech Stack:** React (Vite), React Router DOM, Context API, Axios, Plain CSS, Node.js, Express, MySQL 8.0+

---

## 1. Abstract & Problem Statement
Prototype storefronts often store products in static arrays and maintain shopping carts or balances in browser `localStorage`. That architecture fails under real-world e-commerce requirements: prices can be tampered with on the client, concurrent buyers can oversell limited stock into negative inventory, unverified users can spam product reviews, and data lacks relational integrity.

**StyleHub** solves these problems by coupling a responsive editorial fashion React frontend with an Express REST API and a **17-table Third Normal Form (3NF) MySQL 8.0 relational database**:
- All prices, discounts (`discount_percent`), shipping charges, and variant `stock_qty` are stored and computed strictly on the server.
- Order placement runs inside a single atomic transaction calling the `place_order` stored procedure with `SELECT ... FOR UPDATE` pessimistic row locking.
- Order cancellation restores stock in one centralized procedure (`cancel_order`) and keeps `transactions.payment_status` synchronized with `orders.order_status`.
- Reviews are gated by verified `DELIVERED` purchases (`UNIQUE(user_id, product_id)`).

---

## 2. System Architecture

```text
+-------------------------------------------------------------------+
|                     React 18 + Vite Frontend                      |
|  React Router DOM • Context API (Auth, Store) • Axios (JWT)       |
|  Plain CSS (Light/Dark, Flexbox/Grid) • Local /public/images/     |
+----------------------------------+--------------------------------+
                                   | HTTP/JSON (Authorization: Bearer <JWT>)
                                   v
+-------------------------------------------------------------------+
|                   Node.js + Express REST API                      |
|  JWT Auth & Admin RBAC Middleware • Input Validators • bcrypt     |
|  mysql2/promise Parameterized Queries • Centralized Error Handler |
+----------------------------------+--------------------------------+
                                   | TCP/IP (mysql2 pool)
                                   v
+-------------------------------------------------------------------+
|                  MySQL 8.0.46 InnoDB Database                     |
|  17 Normalized Tables (3NF) • Views • Functions • Triggers        |
|  Stored Procedures (place_order with FOR UPDATE, cancel_order)    |
+-------------------------------------------------------------------+
```

---

## 3. Database Design & 3NF Highlights
1. **17 Tables:** `locations`, `users`, `categories`, `product_fabric`, `fit_style`, `products`, `product_images`, `product_variants`, `cart_items`, `orders`, `order_items`, `transactions`, `reviews`, `wishlists`, `wishlist_items`, `newsletter_subscribers`, `inventory_audit_log`.
2. **Elimination of Transitive Dependencies:** Separating `locations(pincode -> city, state)` removes transitive dependencies from both `users` and `orders`. Separating `categories`, `product_fabric`, and `fit_style` removes repeating descriptive strings from `products`.
3. **Elimination of Derived Columns:** `products` stores `price` (MRP) and `discount_percent` (`CHECK 0..90`). Selling price is computed dynamically via `fn_discounted_price(price, discount_percent)`.
4. **Temporal Snapshots:** `order_items` snapshots `product_name`, `unit_mrp`, `discount_percent`, `unit_price`, and `line_total` at purchase time so historical receipts stay immutable if admin edits catalog prices later.
5. **Constraints & Indexing:** `CHECK` constraints enforce `price > 0`, `stock_qty >= 0`, `rating BETWEEN 1 AND 5`, 6-digit `pincode`, and 10-digit `phone`; composite and `FULLTEXT` indexes accelerate search and filtering.

---

## 4. Concurrency Control & Transaction Safety
When two shoppers simultaneously attempt to purchase the last `1` unit of a garment:
1. Both requests begin a transaction and call `CALL place_order(...)`.
2. `place_order` opens a cursor with `SELECT ... FROM cart_items JOIN product_variants ... ORDER BY pv.variant_id ASC FOR UPDATE`.
3. InnoDB grants an exclusive row lock (`X` lock) to Transaction A and makes Transaction B wait.
4. Transaction A reads `stock_qty = 1`, deducts it to `0`, records `orders` + `order_items` + `transactions`, clears its cart, and commits.
5. Transaction B acquires the lock, reads the newly committed `stock_qty = 0`, raises `SIGNAL SQLSTATE '45000' ('Insufficient stock...')`, and rolls back cleanly. Stock **never** becomes negative.

---

## 5. Frontend Engineering Highlights
- **Route Architecture (`react-router-dom`):** Public browsing (`/`, `/shop`, `/product/:idOrSlug`, `/login`, `/register`), protected customer routes (`/account`, `/cart`, `/checkout`, `/orders`, `/orders/:id`, `/wishlist`), and separate Admin Dashboard (`/admin`).
- **Security Discipline:** Only the JWT (`stylehub_jwt`) is persisted in `localStorage`. Cart, wishlist, profile, and catalog state live strictly in React memory + MySQL.
- **Responsive UI States:** Every API-driven page renders clean loading indicators, error banners, and empty-state recovery actions across desktop and mobile viewports.

---

## 6. Verification Summary
- **MySQL 8.0.46:** Verified `schema.sql`, `indexes.sql`, `functions.sql`, `views.sql`, `procedures.sql`, `triggers.sql`, `seed.sql`, `seed.js`, `transactions.sql`, and `evaluation_queries.sql`.
- **REST API Suite (20 Test Groups):** Verified registration, duplicate rejection, bcrypt login, RBAC 403 enforcement, DB-driven cart/checkout, invalid payment rollback, order cancellation + stock restoration, verified-only review rules, and concurrent last-item race protection.
- **Browser End-to-End QA:** Verified Home, Shop search/filter/sort, Product Details gallery/pincode check, Login, CartDrawer, COD checkout, Order cancellation, and Admin Dashboard tabs at `http://127.0.0.1:5173/` with zero console/network errors.
