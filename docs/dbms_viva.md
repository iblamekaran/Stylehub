# StyleHub — DBMS Viva Questions & Answers

### 1. Why did you choose MySQL 8.0 InnoDB over SQLite or NoSQL (MongoDB)?
E-commerce requires strict **ACID transactions**, row-level locking (`SELECT ... FOR UPDATE`), foreign key integrity across orders/items/transactions/variants, and `CHECK` constraints (`stock_qty >= 0`). InnoDB provides true row-level locking and multi-statement stored procedures with `SIGNAL` error handling.

### 2. Explain how your schema achieves 3NF. Give a concrete StyleHub example.
- **1NF:** Eliminated multi-valued image/review lists into `product_images` and `reviews` with atomic columns.
- **2NF:** Removed partial dependencies from composite keys (e.g., `cart_items` has `(user_id, variant_id)` with `quantity` depending on the full pair; product attributes live in `products`, order attributes in `orders`).
- **3NF:** Removed transitive dependencies: `pincode → city, state` was extracted into `locations` referenced by `location_id` in `users` and `orders`. Similarly, fabric and fit descriptions live in `product_fabric` and `fit_style`. We also store `discount_percent` instead of the derived `discounted_price`.

### 3. Why do `order_items` store `unit_price` and `product_name` if `products` already has them? Isn't that redundant?
That is an intentional **historical purchase snapshot**, not a normalization flaw. If an admin changes a jacket's MRP or discount a month later, past invoices in `order_items` must still reflect the exact price the customer actually paid at checkout.

### 4. How does `place_order` prevent two concurrent users from buying the last item in stock?
Inside a transaction, `place_order` executes `SELECT ... FROM cart_items ... JOIN product_variants ... ORDER BY pv.variant_id ASC FOR UPDATE`. InnoDB acquires exclusive locks in deterministic `variant_id` order (preventing deadlocks). The second transaction blocks until the first commits, then reads the updated `stock_qty = 0`, fails the `v_stock < v_qty` check, raises `SIGNAL SQLSTATE '45000'`, and rolls back.

### 5. Why is cancellation stock restoration placed only in `cancel_order` and not also in an `AFTER UPDATE` trigger?
Duplicating stock restoration in both a trigger and backend/procedure code would **double-increment** `stock_qty` on cancellation and cause subtle bugs. Keeping it in `cancel_order()` provides one atomic, auditable source of truth while `trg_variants_after_update_audit` records the change in `inventory_audit_log`.

### 6. Explain the triggers used in `triggers.sql`.
1. `trg_reviews_after_insert` / `update` / `delete` — Automatically recompute `products.avg_rating` and `review_count` whenever reviews change.
2. `trg_variants_after_update_audit` — Logs `LOW_STOCK` (`<= 5`), `OUT_OF_STOCK` (`= 0`), `ORDER_DEDUCTION`, and `RESTOCK` events into `inventory_audit_log`.
3. `trg_orders_before_update_guard` — Enforces the order state machine (`PENDING → CONFIRMED → SHIPPED → DELIVERED`, `CANCELLED` only from `PENDING`/`CONFIRMED`) even on direct SQL updates.

### 7. What is the difference between a Stored Procedure and a Stored Function in your project?
- **Functions** (`fn_discounted_price`, `fn_shipping_fee`, `fn_can_user_review`) return a single scalar value and can be called directly inside `SELECT` queries and `VIEW` definitions (`vw_catalog_products`).
- **Procedures** (`place_order`, `cancel_order`, `sp_restock_variant`) perform multi-table DML modifications, accept `IN`/`OUT` parameters, use cursors and `SIGNAL`, and are invoked with `CALL`.

### 8. Explain `SAVEPOINT` vs `ROLLBACK` in `transactions.sql`.
`SAVEPOINT sp_name` marks an intermediate point inside a transaction. `ROLLBACK TO SAVEPOINT sp_name` undoes only statements executed after the savepoint while keeping earlier work intact before `COMMIT`. A full `ROLLBACK` aborts the entire transaction.

### 9. How do you enforce that only verified buyers can review a product?
1. `reviews` has `UNIQUE(user_id, product_id)` and an `order_id` foreign key.
2. Before inserting, the API and `fn_can_user_review` check for an order where `user_id = ?`, `order_status = 'DELIVERED'`, and `order_items.product_id = ?`.

### 10. What indexes did you create and why?
In `indexes.sql`, we created composite indexes on `(category_id, is_active, price)`, `(gender, is_active)`, `(fabric_id, fit_id)`, `(product_id, stock_qty)`, `(user_id, placed_at DESC)`, and a `FULLTEXT` index on `(name, subtitle, description)` to speed up Shop filtering, sorting, order history, and search queries.

### 11. What happens if an admin tries to delete a product that already appears in past orders?
`order_items.product_id` uses `ON DELETE RESTRICT` to protect invoice history. Our API detects past order references and archives the product (`is_active = FALSE`) instead of breaking historical order records.

### 12. How do you prevent SQL Injection?
Every MySQL query in `backend/src/` uses `mysql2`'s parameterized placeholders (`?`) via `pool.execute(...)` / `conn.query(...)`. User input is never concatenated into SQL strings.
