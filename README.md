# StyleHub — Full-Stack Online Clothing Store

> **Discover Your Style. Define Your Look.**  
> 3rd Semester Final Project · Front End Engineering-II (`25CSE0203`) + Database Management Systems (`24CSE0209`) · Chitkara University, Punjab

StyleHub is a full-stack e-commerce clothing storefront built with **React 18 (Vite)**, **Node.js + Express**, and **MySQL 8.0+ (3NF)**. It features real variant-level stock tracking, atomic stored-procedure checkout (`place_order` with `SELECT ... FOR UPDATE OF pv`), verified-purchase reviews, order lifecycle management, and a role-protected Admin Dashboard.

---

## Academic & Team Information

- **Project Type:** 3rd Semester Final Project (FEE-II + DBMS)
- **Program:** B.E. Computer Science & Engineering — 3rd Semester (Batch 2025) · **Group G8**
- **Institution:** Department of Computer Science & Engineering, Chitkara University (CUIET), Punjab

### Team Members & Contributions

| # | Name | Roll No. | GitHub | Assigned Scope & Contributions |
|---|---|---|---|---|
| 1 | **Karanvir Singh** | `2510990746` | `@iblamekaran` | Full-stack architecture, Express REST API setup, MySQL 3NF schema & `place_order` transaction procedures, React routing & `AdminDashboard`, single-command `scripts/dev.js`, documentation & PPT/report |
| 2 | **Harmanpreet Singh** | `2510991133` | `@harmanpreet1133becse25-create` | Storefront editorial UI (`HomePage`, `ShopPage`, `ProductDetailPage`, `Header`, `ProductCard`, `app.css`), Light/Dark themes, responsive mobile/tablet breakpoints & catalog assets |
| 3 | **Gunvir Singh Ahluwalia** | `2510990841` | `@gunvirsinghahluwalia` | Authentication & security (`authController`, `auth.js` JWT/RBAC, `LoginPage`, `RegisterPage`, `AccountPage`, `AuthContext`, `ProtectedRoute`, input validators & normalization docs) |
| 4 | **Tushar Rattan** | `2510990838` | `@tusharrattan23-svg` | Shopping Bag, Wishlist, Checkout & Orders (`cartController`, `orderController`, `paymentController`, `reviewController`, `StoreContext`, `CartDrawer`, `CartPage`, `CheckoutPage`, `OrdersPage`, triggers & evaluation SQL) |

---

## Tech Stack (Fixed)

- **Frontend:** React 18 (Vite), React Router DOM, Context API, Axios, Plain CSS (Flexbox & Grid, Light/Dark modes)
- **Backend:** Node.js, Express, REST API, `mysql2/promise` (parameterized queries only), `bcrypt`, `jsonwebtoken` (`Authorization: Bearer <token>`), `cors`, `dotenv`
- **Database:** MySQL 8.0+ (`stylehub` schema in 3NF with 17 tables, views, stored procedures, stored functions, triggers, secondary & full-text indexes)
- **Security Rules:**
  - Only the JWT (`stylehub_jwt`) is stored in `localStorage` (never cart, user, or product data).
  - Prices, discounts, shipping fees, and stock availability are computed and enforced strictly in MySQL/Express.
  - Admin routes are enforced by backend middleware (`requireAuth` + `requireAdmin`).

---

## Folder Structure

```text
StyleHub/
├── frontend/                  # React + Vite storefront & Admin UI
│   ├── public/images/         # 52 local studio apparel images (no external hotlinks)
│   ├── src/
│   │   ├── api/client.js      # Axios instance attaching Authorization Bearer JWT
│   │   ├── components/        # Header, Footer, MobileNav, ProductCard, CartDrawer, Guards, Toast
│   │   ├── context/           # AuthContext, StoreContext
│   │   ├── pages/             # Home, Shop, ProductDetail, Login, Register, Account, Cart, Checkout, Orders, Wishlist
│   │   │   └── admin/         # Separate AdminDashboard (Stats, Products, Categories, Inventory, Orders, Users, Tx, Reviews)
│   │   └── styles/app.css     # Responsive editorial styling (Light & Dark themes)
├── backend/                   # Express REST API server
│   ├── .env                   # Local MySQL & JWT secrets (gitignored)
│   └── src/
│       ├── config/db.js       # MySQL 8.0 connection pool + transaction helper
│       ├── controllers/       # Route business logic (10 controllers)
│       ├── middleware/        # auth.js (JWT + role check), errorHandler.js
│       ├── routes/            # REST route modules
│       ├── utils/             # validators.js, locationHelper.js
│       ├── app.js             # Express app & CORS config
│       └── server.js          # Server startup & graceful pool shutdown
├── database/                  # Pure MySQL 8.0 SQL scripts & Node bcrypt seeder
│   ├── schema.sql             # 17 3NF tables with PK/FK/UNIQUE/CHECK constraints
│   ├── indexes.sql            # Secondary & FULLTEXT indexes
│   ├── functions.sql          # fn_discounted_price, fn_shipping_fee, fn_product_total_stock, fn_can_user_review
│   ├── views.sql              # vw_catalog_products, vw_low_stock_variants, vw_order_summary, vw_category_sales_summary
│   ├── procedures.sql         # place_order (SELECT ... FOR UPDATE), cancel_order, sp_restock_variant
│   ├── triggers.sql           # Rating sync triggers, inventory audit log trigger, order status guard trigger
│   ├── seed.sql               # Locations, categories, fabrics, fits, 16 products, variants, images, subscribers
│   ├── seed.js                # Node script hashing demo passwords with bcrypt + seeding orders/tx/reviews
│   ├── transactions.sql       # SAVEPOINT / ROLLBACK / COMMIT demos on scratch tables
│   ├── evaluation_queries.sql # DDL/DML/DQL, INNER/LEFT/RIGHT/SELF joins, subqueries, EXISTS, CASE, etc.
│   └── er_diagram.md          # Mermaid ER diagram
├── docs/                      # Project report, PPT, normalization proof & viva Q&A
│   ├── StyleHub_FEE_Presentation.pptx
│   ├── StyleHub_DBMS_Report.pdf
│   ├── StyleHub_DBMS_Report.html
│   ├── project_report.md
│   ├── normalization.md
│   ├── dbms_viva.md
│   └── fee_viva.md
├── scripts/
│   └── dev.js                 # Unified launcher starting backend + frontend in one terminal
├── package.json               # Root scripts (npm run dev, npm start, npm run build, npm run seed)
├── .env.example
└── .gitignore
```

---

## Demo Credentials (Testing Only)

| Role | Username | Email | Password |
|---|---|---|---|
| **Admin** | `admin_stylehub` | `admin@stylehub.demo` | `Admin@StyleHub2026` |
| **Customer 1** | `Arjun_Style` | `arjun@stylehub.demo` | `StyleHub@2026` |
| **Customer 2** | `Ananya_Rao` | `ananya@stylehub.demo` | `Customer@2026` |
| **Customer 3** | `Kabir_Mehta` | `kabir@stylehub.demo` | `Customer@2026` |
| **Customer 4** | `Meera_Nair` | `meera@stylehub.demo` | `Customer@2026` |
| **Customer 5** | `Rohan_Gill` | `rohan@stylehub.demo` | `Customer@2026` |

---

## Exact Commands to Setup & Run Everything

### 1. Create MySQL Database & App User (One-Time Setup)
Run in MySQL Workbench / MySQL 8.0 CLI as `root`:
```sql
CREATE DATABASE IF NOT EXISTS stylehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'stylehub_dev'@'localhost' IDENTIFIED BY 'StyleHub_Dev@2026';
GRANT ALL PRIVILEGES ON stylehub.* TO 'stylehub_dev'@'localhost';
SET GLOBAL log_bin_trust_function_creators = 1;
FLUSH PRIVILEGES;
```

### 2. Configure Environment & Install Dependencies
```powershell
Copy-Item .env.example backend\.env
# Edit backend\.env with your DB_USER and DB_PASSWORD

cd backend
npm install

cd ..\frontend
npm install
```

### 3. Initialize Schema, Routines, Triggers & Seed Data (UTF-8)
From `StyleHub_2`:
```powershell
$mysql = '"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"'
$env:MYSQL_PWD = "StyleHub_Dev@2026"
foreach ($f in @("schema.sql","indexes.sql","functions.sql","views.sql","procedures.sql","triggers.sql","seed.sql")) {
  cmd /c "$mysql --default-character-set=utf8mb4 -u stylehub_dev stylehub < `"database\$f`""
}
node database\seed.js
```

### 4. Start Backend & Frontend Servers

**Option A — Single Command (Recommended, from `StyleHub/`):**
```powershell
npm run dev
```
*(Starts both the Express API on port `5000` with auto-reload and the React/Vite app on port `5173` in one terminal. Use `npm start` for a non-watch run.)*

**Option B — Two Separate Terminals:**

**Terminal 1 (Backend API — port 5000):**
```powershell
cd backend
npm start
```

**Terminal 2 (Frontend Vite — port 5173):**
```powershell
cd frontend
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Viva Guide — One-Line Summary per Major File

### Database (`database/`)
- `schema.sql` — Defines 17 normalized InnoDB tables (`locations`, `users`, `categories`, `product_fabric`, `fit_style`, `products`, `product_images`, `product_variants`, `cart_items`, `orders`, `order_items`, `transactions`, `reviews`, `wishlists`, `wishlist_items`, `newsletter_subscribers`, `inventory_audit_log`) with PK/FK/CHECK/UNIQUE constraints.
- `indexes.sql` — Adds B-Tree composite indexes and a `FULLTEXT` index on searched, filtered, and joined columns.
- `functions.sql` — Implements reusable stored functions for discount pricing, shipping fee calculation, total product stock, and review eligibility.
- `views.sql` — Creates 4 read-optimized views (`vw_catalog_products`, `vw_low_stock_variants`, `vw_order_summary`, `vw_category_sales_summary`).
- `procedures.sql` — Implements `place_order` (using `SELECT ... FOR UPDATE` row locking), `cancel_order` (single-source stock restoration), and `sp_restock_variant`.
- `triggers.sql` — Auto-updates `avg_rating`/`review_count`, logs stock changes into `inventory_audit_log`, and guards order status transitions.
- `seed.sql` — Populates Indian pincode locations, categories, fabrics, fits, 16 products, multi-image rows, variants, and newsletter subscribers.
- `seed.js` — Hashes demo passwords with `bcrypt` and seeds 6 users, wishlists, carts, 7 orders across all statuses, transactions, and verified reviews.
- `transactions.sql` — Demonstrates `START TRANSACTION`, `SAVEPOINT`, `ROLLBACK TO SAVEPOINT`, `ROLLBACK`, and `COMMIT` on scratch copy tables.
- `evaluation_queries.sql` — Showcases DDL, DML, DQL, INNER/LEFT/RIGHT/SELF joins, correlated subqueries, `EXISTS`, `IN`, `BETWEEN`, `LIKE`, and `CASE`.
- `er_diagram.md` — Documents entity cardinalities and schema relationships in Mermaid ER notation.

### Backend (`backend/src/`)
- `server.js` — Verifies MySQL 8.0 connectivity, starts the Express HTTP listener, and closes the pool cleanly on shutdown.
- `app.js` — Configures CORS, JSON body parsing, API route mounting (`/api/*`), 404 fallback, and centralized error middleware.
- `config/db.js` — Creates the `mysql2/promise` connection pool and provides `withTransaction()` for atomic commits/rollbacks.
- `middleware/auth.js` — Verifies `Authorization: Bearer <JWT>` tokens and enforces `requireAdmin` role checks against live DB state.
- `middleware/errorHandler.js` — Maps `SIGNAL SQLSTATE '45000'`, duplicate-key, FK conflict, and MySQL connection errors (`503`) to consistent JSON responses.
- `utils/validators.js` — Validates usernames, emails, passwords, 10-digit phones, 6-digit pincodes, UPI IDs, and card inputs.
- `utils/locationHelper.js` — Resolves or registers `(pincode, city, state)` rows in `locations` to preserve 3NF during profile/checkout updates.
- `controllers/authController.js` — Handles customer registration (`bcrypt`), login (JWT issuance), `/auth/me`, and profile address updates.
- `controllers/productController.js` — Powers catalog search/filtering/sorting/pagination, product details with related pieces, and admin product CRUD.
- `controllers/categoryController.js` — Exposes public category listings and admin category CRUD.
- `controllers/cartController.js` — Manages DB-persisted `cart_items` with live stock validation and server-side totals.
- `controllers/wishlistController.js` — Manages `wishlists` and `wishlist_items` per authenticated user.
- `controllers/orderController.js` — Invokes `CALL place_order(...)` inside a transaction, enforces per-user order isolation, and runs `CALL cancel_order(...)`.
- `controllers/paymentController.js` — Simulates UPI/Card/NetBanking authorization and rolls back stock via `cancel_order` on payment failure.
- `controllers/reviewController.js` — Lists product reviews and blocks new reviews unless the user has a `DELIVERED` order for that product.
- `controllers/newsletterController.js` — Persists newsletter subscriptions and serves pincode delivery lookup from `locations`.
- `controllers/adminController.js` — Serves admin KPIs, low-stock alerts, order status progression, inventory updates, users, transactions, and review moderation.

### Frontend (`frontend/src/`)
- `main.jsx` — Mounts React inside `BrowserRouter` and imports global stylesheet.
- `App.jsx` — Defines public, authenticated (`ProtectedRoute`), and admin (`AdminRoute`) routes while isolating the Admin Dashboard layout.
- `api/client.js` — Configures Axios `/api` client and injects `Authorization: Bearer <jwt>` from `localStorage`.
- `context/AuthContext.jsx` — Manages in-memory user state and JWT persistence (`stylehub_jwt` only).
- `context/StoreContext.jsx` — Manages theme state, toast alerts, and DB-backed cart & wishlist state.
- `pages/HomePage.jsx` — Renders Hero, Categories, New Arrivals, Men/Women Split, Trending, Promo Banner, Best Sellers, and Newsletter.
- `pages/ShopPage.jsx` — Implements URL-synced search, category/gender/price/fabric/fit filters, sorting, and pagination.
- `pages/ProductDetailPage.jsx` — Displays multi-image gallery, color/size stock checks, Add to Bag, Buy Now, Pincode checker, verified reviews, and related items.
- `pages/CheckoutPage.jsx` — Captures shipping address, auto-fills city/state by pincode, simulates payments, and renders order receipt.
- `pages/OrdersPage.jsx` & `pages/OrderDetailPage.jsx` — Lists customer orders, displays 4-stage tracking, and allows `PENDING`/`CONFIRMED` cancellations.
- `pages/admin/AdminDashboard.jsx` — Separate Admin console for overview KPIs, Products/Categories CRUD, Inventory restocking, Order status transitions, Users, Transactions, and Reviews.
