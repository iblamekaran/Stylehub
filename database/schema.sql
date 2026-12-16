-- ============================================================================
-- StyleHub — Online Clothing Store Database Schema (MySQL 8.0+, 3NF)
-- Tagline: "Discover Your Style. Define Your Look."
-- Currency: INR (Indian Rupee)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS stylehub
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE stylehub;

-- Drop in reverse dependency order for clean re-initialization
DROP TABLE IF EXISTS inventory_audit_log;
DROP TABLE IF EXISTS newsletter_subscribers;
DROP TABLE IF EXISTS wishlist_items;
DROP TABLE IF EXISTS wishlists;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS product_variants;
DROP TABLE IF EXISTS product_images;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS fit_style;
DROP TABLE IF EXISTS product_fabric;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS locations;

-- ----------------------------------------------------------------------------
-- 1. LOCATIONS (Removes transitive dependency: pincode -> city, state)
-- ----------------------------------------------------------------------------
CREATE TABLE locations (
  location_id    INT AUTO_INCREMENT PRIMARY KEY,
  pincode        CHAR(6) NOT NULL,
  city           VARCHAR(80) NOT NULL,
  state          VARCHAR(80) NOT NULL,
  estimated_days TINYINT UNSIGNED NOT NULL DEFAULT 4,
  is_serviceable BOOLEAN NOT NULL DEFAULT TRUE,
  cod_available  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_locations_pincode UNIQUE (pincode),
  CONSTRAINT chk_locations_pincode CHECK (pincode REGEXP '^[0-9]{6}$'),
  CONSTRAINT chk_locations_days CHECK (estimated_days BETWEEN 1 AND 15)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. USERS (Customers & Admin; bcrypt password hashes, FK to locations)
-- ----------------------------------------------------------------------------
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(30) NOT NULL,
  full_name     VARCHAR(80) NOT NULL,
  email         VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone         CHAR(10) NULL,
  role          ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  address_line  VARCHAR(255) NULL,
  location_id   INT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_username UNIQUE (username),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_users_phone CHECK (phone IS NULL OR phone REGEXP '^[0-9]{10}$'),
  CONSTRAINT fk_users_location
    FOREIGN KEY (location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(60) NOT NULL,
  slug          VARCHAR(60) NOT NULL,
  description   VARCHAR(255) NULL,
  image_url     VARCHAR(255) NULL,
  display_order INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_categories_name UNIQUE (name),
  CONSTRAINT uq_categories_slug UNIQUE (slug)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. PRODUCT_FABRIC (Normalized fabric & care lookup)
-- ----------------------------------------------------------------------------
CREATE TABLE product_fabric (
  fabric_id         INT AUTO_INCREMENT PRIMARY KEY,
  fabric_name       VARCHAR(80) NOT NULL,
  composition       VARCHAR(140) NOT NULL,
  care_instructions VARCHAR(255) NOT NULL,
  CONSTRAINT uq_product_fabric_name UNIQUE (fabric_name)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. FIT_STYLE (Normalized fit lookup)
-- ----------------------------------------------------------------------------
CREATE TABLE fit_style (
  fit_id      INT AUTO_INCREMENT PRIMARY KEY,
  fit_name    VARCHAR(60) NOT NULL,
  description VARCHAR(200) NULL,
  CONSTRAINT uq_fit_style_name UNIQUE (fit_name)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. PRODUCTS (Stores base MRP price and discount_percent, NOT final price)
-- ----------------------------------------------------------------------------
CREATE TABLE products (
  product_id       INT AUTO_INCREMENT PRIMARY KEY,
  sku              VARCHAR(32) NOT NULL,
  slug             VARCHAR(120) NOT NULL,
  name             VARCHAR(120) NOT NULL,
  subtitle         VARCHAR(140) NULL,
  description      TEXT NOT NULL,
  category_id      INT NOT NULL,
  fabric_id        INT NOT NULL,
  fit_id           INT NOT NULL,
  gender           ENUM('Men', 'Women', 'Unisex') NOT NULL DEFAULT 'Unisex',
  price            DECIMAL(10, 2) NOT NULL,
  discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  badge            VARCHAR(40) NULL,
  is_new_arrival   BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending      BOOLEAN NOT NULL DEFAULT FALSE,
  is_bestseller    BOOLEAN NOT NULL DEFAULT FALSE,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  avg_rating       DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
  review_count     INT UNSIGNED NOT NULL DEFAULT 0,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_products_sku UNIQUE (sku),
  CONSTRAINT uq_products_slug UNIQUE (slug),
  CONSTRAINT chk_products_price CHECK (price > 0),
  CONSTRAINT chk_products_discount CHECK (discount_percent BETWEEN 0 AND 90),
  CONSTRAINT chk_products_rating CHECK (avg_rating BETWEEN 0.00 AND 5.00),
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_products_fabric
    FOREIGN KEY (fabric_id) REFERENCES product_fabric(fabric_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_products_fit
    FOREIGN KEY (fit_id) REFERENCES fit_style(fit_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. PRODUCT_IMAGES (Multi-image gallery per product)
-- ----------------------------------------------------------------------------
CREATE TABLE product_images (
  image_id   INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  image_url  VARCHAR(255) NOT NULL,
  alt_text   VARCHAR(160) NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT uq_product_image_url UNIQUE (product_id, image_url),
  CONSTRAINT fk_product_images_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. PRODUCT_VARIANTS (Single source of truth for (size, color) stock_qty)
-- ----------------------------------------------------------------------------
CREATE TABLE product_variants (
  variant_id       INT AUTO_INCREMENT PRIMARY KEY,
  product_id       INT NOT NULL,
  variant_sku      VARCHAR(48) NOT NULL,
  size             ENUM('XS', 'S', 'M', 'L', 'XL', 'XXL') NOT NULL,
  color            VARCHAR(40) NOT NULL,
  color_hex        CHAR(7) NOT NULL DEFAULT '#22201b',
  swatch_image_url VARCHAR(255) NULL,
  stock_qty        INT NOT NULL DEFAULT 0,
  CONSTRAINT uq_variant_sku UNIQUE (variant_sku),
  CONSTRAINT uq_product_size_color UNIQUE (product_id, size, color),
  CONSTRAINT chk_variant_stock CHECK (stock_qty >= 0),
  CONSTRAINT fk_variants_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. CART_ITEMS (DB-persisted cart referencing product_variants)
-- ----------------------------------------------------------------------------
CREATE TABLE cart_items (
  cart_item_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  variant_id   INT NOT NULL,
  quantity     INT NOT NULL,
  added_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_cart_user_variant UNIQUE (user_id, variant_id),
  CONSTRAINT chk_cart_qty CHECK (quantity BETWEEN 1 AND 99),
  CONSTRAINT fk_cart_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_cart_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. ORDERS (Shipping & order lifecycle; totals verified server-side in DB)
-- ----------------------------------------------------------------------------
CREATE TABLE orders (
  order_id         INT AUTO_INCREMENT PRIMARY KEY,
  order_number     VARCHAR(24) NOT NULL,
  user_id          INT NOT NULL,
  recipient_name   VARCHAR(80) NOT NULL,
  recipient_phone  CHAR(10) NOT NULL,
  shipping_address VARCHAR(255) NOT NULL,
  location_id      INT NOT NULL,
  delivery_note    VARCHAR(255) NOT NULL DEFAULT '',
  subtotal         DECIMAL(10, 2) NOT NULL,
  discount_amount  DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  shipping_fee     DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount     DECIMAL(10, 2) NOT NULL,
  order_status     ENUM('PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  placed_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_orders_number UNIQUE (order_number),
  CONSTRAINT chk_orders_phone CHECK (recipient_phone REGEXP '^[0-9]{10}$'),
  CONSTRAINT chk_orders_totals CHECK (
    subtotal >= 0 AND discount_amount >= 0 AND shipping_fee >= 0 AND total_amount >= 0
  ),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_orders_location
    FOREIGN KEY (location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. ORDER_ITEMS (Snapshots unit_price & discount_percent at purchase time)
-- ----------------------------------------------------------------------------
CREATE TABLE order_items (
  order_item_id    INT AUTO_INCREMENT PRIMARY KEY,
  order_id         INT NOT NULL,
  variant_id       INT NOT NULL,
  product_id       INT NOT NULL,
  product_name     VARCHAR(120) NOT NULL,
  size             VARCHAR(10) NOT NULL,
  color            VARCHAR(40) NOT NULL,
  quantity         INT NOT NULL,
  unit_mrp         DECIMAL(10, 2) NOT NULL,
  discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  unit_price       DECIMAL(10, 2) NOT NULL,
  line_total       DECIMAL(10, 2) NOT NULL,
  CONSTRAINT chk_order_items_qty CHECK (quantity >= 1),
  CONSTRAINT chk_order_items_prices CHECK (
    unit_mrp > 0 AND discount_percent BETWEEN 0 AND 90 AND unit_price >= 0 AND line_total >= 0
  ),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_order_items_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 12. TRANSACTIONS (1:1 payment tracking linked to orders)
-- ----------------------------------------------------------------------------
CREATE TABLE transactions (
  transaction_id    INT AUTO_INCREMENT PRIMARY KEY,
  order_id          INT NOT NULL,
  user_id           INT NOT NULL,
  payment_method    ENUM('COD', 'UPI', 'CARD', 'NETBANKING') NOT NULL,
  payment_reference VARCHAR(64) NOT NULL,
  payment_meta      VARCHAR(120) NOT NULL DEFAULT '',
  amount            DECIMAL(10, 2) NOT NULL,
  payment_status    ENUM('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_transactions_order UNIQUE (order_id),
  CONSTRAINT uq_transactions_ref UNIQUE (payment_reference),
  CONSTRAINT chk_transactions_amount CHECK (amount >= 0),
  CONSTRAINT fk_transactions_order
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_transactions_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 13. REVIEWS (Allowed only for users with a DELIVERED order for the product)
-- ----------------------------------------------------------------------------
CREATE TABLE reviews (
  review_id  INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  product_id INT NOT NULL,
  order_id   INT NOT NULL,
  rating     TINYINT UNSIGNED NOT NULL,
  title      VARCHAR(100) NULL,
  comment    TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_review_user_product UNIQUE (user_id, product_id),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_reviews_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_reviews_order
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 14 & 15. WISHLISTS & WISHLIST_ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE wishlists (
  wishlist_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_wishlists_user UNIQUE (user_id),
  CONSTRAINT fk_wishlists_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE wishlist_items (
  wishlist_item_id INT AUTO_INCREMENT PRIMARY KEY,
  wishlist_id      INT NOT NULL,
  product_id       INT NOT NULL,
  added_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_wishlist_item UNIQUE (wishlist_id, product_id),
  CONSTRAINT fk_wishlist_items_wishlist
    FOREIGN KEY (wishlist_id) REFERENCES wishlists(wishlist_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_items_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 16. NEWSLETTER_SUBSCRIBERS
-- ----------------------------------------------------------------------------
CREATE TABLE newsletter_subscribers (
  subscriber_id INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(100) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  subscribed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_newsletter_email UNIQUE (email)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 17. INVENTORY_AUDIT_LOG (Populated automatically by stock triggers)
-- ----------------------------------------------------------------------------
CREATE TABLE inventory_audit_log (
  log_id     INT AUTO_INCREMENT PRIMARY KEY,
  variant_id INT NOT NULL,
  product_id INT NOT NULL,
  old_stock  INT NOT NULL,
  new_stock  INT NOT NULL,
  event_type ENUM('OUT_OF_STOCK', 'LOW_STOCK', 'SALE', 'RESTOCK') NOT NULL,
  note       VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_audit_product
    FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;
