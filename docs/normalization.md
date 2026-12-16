# StyleHub Database Normalization (UNF → 1NF → 2NF → 3NF)

This document explains how the StyleHub relational database (`stylehub`) is normalized from an Unnormalized Form (UNF) e-commerce spreadsheet into **Third Normal Form (3NF)**.

---

## 1. Unnormalized Form (UNF)

Suppose we initially dump all e-commerce order and catalog data into a single flat sheet `StyleHub_Flat`:

```text
StyleHub_Flat(
  order_number, placed_at,
  user_id, username, email, phone, address_line, pincode, city, state,
  products_list [ { sku, product_name, category_name, fabric_name, fabric_care,
                    fit_name, size, color, qty, mrp, discount_percent,
                    discounted_price, images_csv } ],
  payment_method, payment_status, payment_ref,
  review_ratings_csv, review_comments_csv
)
```

### Anomalies in UNF
- **Multi-valued / repeating groups**: `products_list`, `images_csv`, and `review_ratings_csv` pack multiple values into one cell.
- **Insertion anomaly**: Cannot add a new product or fabric unless an order exists (or requires NULL order fields).
- **Update anomaly**: Changing a category name, fabric care instruction, or city name for a pincode requires updating hundreds of order rows.
- **Deletion anomaly**: Deleting an order removes customer/product/location information.

---

## 2. First Normal Form (1NF)

**Rule**: Every attribute must hold atomic values (no repeating groups or comma-separated lists), and every row must be uniquely identifiable.

### Transformation UNF → 1NF
1. Flatten repeating line items so each row represents **one variant in one order** (`order_number, variant_sku`), and split multi-valued `images_csv` and `reviews` into separate atomic rows.
2. Separate unrelated multi-valued entities (`product_images`, `reviews`, `cart_items`, `wishlist_items`, `newsletter_subscribers`) into distinct atomic relations with primary keys.

After 1NF, an intermediate composite order-line table would look like:

```text
OrderLine_1NF(
  order_number, variant_sku,           -- Composite Candidate Key
  placed_at, user_id, username, email, pincode, city, state,
  product_id, product_name, category_id, category_name,
  fabric_name, fabric_care, fit_name,
  size, color, stock_qty,
  unit_mrp, discount_percent, quantity
)
```

### Candidate Keys & Functional Dependencies in `OrderLine_1NF`
- **Primary / Candidate Key**: `(order_number, variant_sku)`
- **Partial Dependencies** (violating 2NF):
  - `order_number → placed_at, user_id, username, email, pincode, city, state`
  - `variant_sku → product_id, product_name, category_id, category_name, fabric_name, fabric_care, fit_name, size, color, stock_qty, unit_mrp, discount_percent`

---

## 3. Second Normal Form (2NF)

**Rule**: Must be in 1NF, and **every non-key attribute must be fully functionally dependent on the entire primary key** (no partial dependencies on part of a composite key).

### Transformation 1NF → 2NF
We decompose `OrderLine_1NF` by separating attributes that depend only on `order_number`, only on `variant_sku`, or only on `product_id`:

1. **`orders`**: `(order_id PK, order_number UK, user_id, shipping_address, pincode, city, state, ...)`
2. **`users`**: `(user_id PK, username UK, email UK, password_hash, phone, address_line, pincode, city, state)`
3. **`products`**: `(product_id PK, sku UK, name, category_id, category_name, fabric_name, fabric_care, fit_name, price, discount_percent)`
4. **`product_variants`**: `(variant_id PK, product_id FK, variant_sku UK, size, color, stock_qty)`
5. **`order_items`**: `(order_item_id PK, order_id FK, variant_id FK, product_id FK, product_name, size, color, quantity, unit_mrp, discount_percent, unit_price, line_total)`
   - *Note*: `order_items` (`product_name`, `size`, `color`, `unit_mrp`, `discount_percent`, `unit_price`, `line_total`) and `orders` (`subtotal`, `discount_amount`, `shipping_fee`, `total_amount`) intentionally **snapshot** historical prices and invoice totals at checkout time.

### Partial Dependency Example in `OrderLine_1NF` (Resolved in 2NF)
Because `(order_number, variant_sku)` is a composite candidate key:
- **`order_number -> placed_at, user_id, pincode, city, state`** depends on only the first half of the key.
- **`variant_sku -> product_id, product_name, size, color, unit_mrp, discount_percent`** depends on only the second half of the key.
Extracting `orders`, `users`, `products`, and `product_variants` eliminates every partial dependency in 2NF, leaving only `quantity` in line/cart relations dependent on the full key.
6. **`cart_items`**: `(cart_item_id PK, user_id FK, variant_id FK, quantity)` with `UNIQUE(user_id, variant_id)` — `quantity` depends on the full composite candidate key `(user_id, variant_id)`.

### Remaining Transitive Dependencies (violating 3NF)
Look closely at the 2NF tables above:
- In `users` and `orders`: `user_id → pincode → (city, state)` and `order_id → pincode → (city, state)`.
- In `products`:
  - `product_id → category_id → category_name`
  - `product_id → fabric_id → (fabric_name, composition, care_instructions)`
  - `product_id → fit_id → (fit_name, description)`
  - Storing `discounted_price` in `products` would be derived from `price` and `discount_percent`: `(price, discount_percent) → discounted_price`.

---

## 4. Third Normal Form (3NF)

**Rule**: Must be in 2NF, and **no non-key attribute may depend transitively on a candidate key** (every non-key attribute depends on *"the key, the whole key, and nothing but the key"*).

### Transformation 2NF → 3NF
1. **Extract `locations`** (`pincode → city, state, estimated_days`):
   - `locations(location_id PK, pincode UK, city, state, estimated_days, is_serviceable, cod_available)`
   - Both `users.location_id` and `orders.location_id` reference `locations(location_id)`. Changing a city spelling or delivery SLA happens in **one row**.
2. **Extract `categories`, `product_fabric`, `fit_style`**:
   - `categories(category_id PK, name UK, slug UK, description)`
   - `product_fabric(fabric_id PK, fabric_name UK, composition, care_instructions)`
   - `fit_style(fit_id PK, fit_name UK, description)`
   - `products` holds only FKs `category_id`, `fabric_id`, `fit_id`.
3. **Eliminate derived discounted price**:
   - `products` stores only `price` (MRP) and `discount_percent` (`CHECK 0..90`). Discounted selling price is computed dynamically via SQL expressions / the `fn_discounted_price(price, discount_percent)` stored function and `vw_catalog_products` view.
4. **Separate payment tracking into `transactions`**:
   - `transactions(transaction_id PK, order_id UK FK, user_id FK, payment_method, payment_reference UK, payment_meta, amount, payment_status)` keeps payment audit fields out of `orders`.
5. **Separate `wishlists` & `wishlist_items`, `product_images`, `reviews`, `newsletter_subscribers`, `inventory_audit_log`**:
   - `reviews` enforces `UNIQUE(user_id, product_id)` and stores `order_id` FK so every review is tied to a verified `DELIVERED` purchase.

---

## 5. Summary of Candidate Keys & Functional Dependencies (3NF Tables)

| Table | Primary Key | Other Candidate Keys | Non-Trivial FDs |
|---|---|---|---|
| `locations` | `location_id` | `pincode` | `location_id, pincode → city, state, estimated_days, is_serviceable, cod_available` |
| `users` | `user_id` | `username`, `email` | `user_id, username, email → full_name, password_hash, phone, role, address_line, location_id` |
| `categories` | `category_id` | `name`, `slug` | `category_id, name, slug → description, image_url, display_order` |
| `product_fabric` | `fabric_id` | `fabric_name` | `fabric_id, fabric_name → composition, care_instructions` |
| `fit_style` | `fit_id` | `fit_name` | `fit_id, fit_name → description` |
| `products` | `product_id` | `sku`, `slug` | `product_id, sku, slug → name, subtitle, description, category_id, fabric_id, fit_id, gender, price, discount_percent, ...` |
| `product_images` | `image_id` | `(product_id, image_url)` | `image_id → product_id, image_url, alt_text, is_primary, sort_order` |
| `product_variants` | `variant_id` | `variant_sku`, `(product_id, size, color)` | `variant_id, variant_sku, (product_id, size, color) → stock_qty, color_hex, swatch_image_url` |
| `cart_items` | `cart_item_id` | `(user_id, variant_id)` | `cart_item_id, (user_id, variant_id) → quantity, added_at, updated_at` |
| `orders` | `order_id` | `order_number` | `order_id, order_number → user_id, recipient_name, recipient_phone, shipping_address, location_id, subtotal, discount_amount, shipping_fee, total_amount, order_status` |
| `order_items` | `order_item_id` | `(order_id, variant_id)` | `order_item_id → order_id, variant_id, product_id, product_name, size, color, quantity, unit_mrp, discount_percent, unit_price, line_total` |
| `transactions` | `transaction_id` | `order_id`, `payment_reference` | `transaction_id, order_id, payment_reference → user_id, payment_method, payment_meta, amount, payment_status` |
| `reviews` | `review_id` | `(user_id, product_id)` | `review_id, (user_id, product_id) → order_id, rating, title, comment, created_at` |
| `wishlists` | `wishlist_id` | `user_id` | `wishlist_id, user_id → created_at` |
| `wishlist_items` | `wishlist_item_id` | `(wishlist_id, product_id)` | `wishlist_item_id, (wishlist_id, product_id) → added_at` |
| `newsletter_subscribers` | `subscriber_id` | `email` | `subscriber_id, email → is_active, subscribed_at` |

---

## 6. Controlled Denormalization & BCNF Scope

All core base entities (`locations`, `users`, `categories`, `product_fabric`, `fit_style`, `products`, `product_images`, `product_variants`, `cart_items`, `wishlists`, `wishlist_items`, `newsletter_subscribers`) satisfy **3NF and BCNF** — every non-trivial determinant is a candidate key.

Three intentional, controlled denormalizations exist in transactional/read-heavy tables for correctness and performance:
1. **Immutable Invoice Snapshots (`order_items` & `orders`)**: `order_items` stores `unit_mrp`, `discount_percent`, `unit_price = fn_discounted_price(unit_mrp, discount_percent)`, and `line_total = ROUND(unit_price * quantity, 2)`; `orders` stores header totals (`subtotal`, `discount_amount`, `shipping_fee`, `total_amount`). Strictly, these depend on line/discount attributes and create transitive dependencies, which are deliberately accepted so historical customer invoices never change if a catalog price is edited months later.
2. **Cached Rating Aggregates (`products.avg_rating`, `products.review_count`)**: Maintained automatically by triggers `trg_reviews_after_insert`, `trg_reviews_after_update`, and `trg_reviews_after_delete` so storefront cards sort and render ratings in O(1) without scanning `reviews` on every request.
3. **Append-Only Stock Audit (`inventory_audit_log`)**: Trigger-maintained log storing `(old_stock, new_stock, event_type, note)` for forensic inventory history.
