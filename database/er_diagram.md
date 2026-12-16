# StyleHub — Entity–Relationship (E-R) Diagram

This ER diagram models the **3NF MySQL 8.0** relational schema (`stylehub`).

```mermaid
erDiagram
    LOCATIONS ||--o{ USERS : "resolves address"
    LOCATIONS ||--o{ ORDERS : "ships to"
    USERS ||--o{ CART_ITEMS : "holds in bag"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ TRANSACTIONS : "authorizes"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--|| WISHLISTS : "owns"
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    PRODUCT_FABRIC ||--o{ PRODUCTS : "made of"
    FIT_STYLE ||--o{ PRODUCTS : "tailored in"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "displays"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "stocked as"
    PRODUCTS ||--o{ REVIEWS : "receives"
    PRODUCTS ||--o{ WISHLIST_ITEMS : "saved in"
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : "added as"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "purchased as"
    PRODUCT_VARIANTS ||--o{ INVENTORY_AUDIT_LOG : "audited in"
    PRODUCTS ||--o{ INVENTORY_AUDIT_LOG : "tracks"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    ORDERS ||--|| TRANSACTIONS : "paid via"
    ORDERS ||--o{ REVIEWS : "verifies delivery"
    WISHLISTS ||--o{ WISHLIST_ITEMS : "lists"

    LOCATIONS {
        int location_id PK
        char pincode UK
        varchar city
        varchar state
        tinyint estimated_days
        boolean is_serviceable
        boolean cod_available
    }

    USERS {
        int user_id PK
        varchar username UK
        varchar full_name
        varchar email UK
        varchar password_hash
        char phone
        enum role
        varchar address_line
        int location_id FK
        boolean is_active
    }

    CATEGORIES {
        int category_id PK
        varchar name UK
        varchar slug UK
        varchar description
        int display_order
    }

    PRODUCT_FABRIC {
        int fabric_id PK
        varchar fabric_name UK
        varchar composition
        varchar care_instructions
    }

    FIT_STYLE {
        int fit_id PK
        varchar fit_name UK
        varchar description
    }

    PRODUCTS {
        int product_id PK
        varchar sku UK
        varchar slug UK
        varchar name
        int category_id FK
        int fabric_id FK
        int fit_id FK
        enum gender
        decimal price
        tinyint discount_percent
        decimal avg_rating
        int review_count
    }

    PRODUCT_IMAGES {
        int image_id PK
        int product_id FK
        varchar image_url
        boolean is_primary
        int sort_order
    }

    PRODUCT_VARIANTS {
        int variant_id PK
        int product_id FK
        varchar variant_sku UK
        enum size
        varchar color
        char color_hex
        int stock_qty
    }

    CART_ITEMS {
        int cart_item_id PK
        int user_id FK
        int variant_id FK
        int quantity
    }

    ORDERS {
        int order_id PK
        varchar order_number UK
        int user_id FK
        varchar recipient_name
        char recipient_phone
        varchar shipping_address
        int location_id FK
        decimal subtotal
        decimal discount_amount
        decimal shipping_fee
        decimal total_amount
        enum order_status
    }

    ORDER_ITEMS {
        int order_item_id PK
        int order_id FK
        int variant_id FK
        int product_id FK
        varchar product_name
        varchar size
        varchar color
        int quantity
        decimal unit_mrp
        tinyint discount_percent
        decimal unit_price
        decimal line_total
    }

    TRANSACTIONS {
        int transaction_id PK
        int order_id FK
        int user_id FK
        enum payment_method
        varchar payment_reference UK
        decimal amount
        enum payment_status
    }

    REVIEWS {
        int review_id PK
        int user_id FK
        int product_id FK
        int order_id FK
        tinyint rating
        text comment
    }

    WISHLISTS {
        int wishlist_id PK
        int user_id FK
    }

    WISHLIST_ITEMS {
        int wishlist_item_id PK
        int wishlist_id FK
        int product_id FK
    }

    NEWSLETTER_SUBSCRIBERS {
        int subscriber_id PK
        varchar email UK
        boolean is_active
    }

    INVENTORY_AUDIT_LOG {
        int log_id PK
        int variant_id FK
        int product_id FK
        int old_stock
        int new_stock
        enum event_type
    }
```

## Key Cardinalities & Integrity Rules
- **1 : 1** — `users ↔ wishlists` (`UNIQUE(user_id)`), `orders ↔ transactions` (`UNIQUE(order_id)`).
- **1 : N** — `locations → users`, `locations → orders`, `categories → products`, `product_fabric → products`, `fit_style → products`, `products → product_images`, `products → product_variants`, `users → orders`, `orders → order_items`.
- **M : N (resolved via junction tables)** —
  - `users ↔ product_variants` resolved by `cart_items` (`UNIQUE(user_id, variant_id)`).
  - `wishlists ↔ products` resolved by `wishlist_items` (`UNIQUE(wishlist_id, product_id)`).
  - `users ↔ products` (verified reviews) resolved by `reviews` (`UNIQUE(user_id, product_id)`, anchored to a `DELIVERED` `order_id`).
