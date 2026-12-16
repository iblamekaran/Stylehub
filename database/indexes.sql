-- ============================================================================
-- StyleHub — Secondary Indexes for Searched, Filtered, Sorted & Joined Columns
-- ============================================================================

USE stylehub;

-- Catalog search & filtering
CREATE INDEX idx_products_category_active
  ON products (category_id, is_active, price);

CREATE INDEX idx_products_gender_active
  ON products (gender, is_active);

CREATE INDEX idx_products_fabric_fit
  ON products (fabric_id, fit_id);

CREATE INDEX idx_products_flags_created
  ON products (is_new_arrival, is_trending, is_bestseller, created_at DESC);

CREATE FULLTEXT INDEX ftx_products_search
  ON products (name, subtitle, description);

-- Variants & stock checks
CREATE INDEX idx_variants_product_stock
  ON product_variants (product_id, stock_qty);

CREATE INDEX idx_variants_color_size
  ON product_variants (color, size);

-- Images
CREATE INDEX idx_product_images_order
  ON product_images (product_id, sort_order);

-- Orders & Order Items
CREATE INDEX idx_orders_user_placed
  ON orders (user_id, placed_at DESC);

CREATE INDEX idx_orders_status_placed
  ON orders (order_status, placed_at DESC);

CREATE INDEX idx_order_items_product
  ON order_items (product_id, order_id);

-- Transactions
CREATE INDEX idx_transactions_user_status
  ON transactions (user_id, payment_status, created_at DESC);

-- Reviews
CREATE INDEX idx_reviews_product_created
  ON reviews (product_id, created_at DESC);

-- Locations
CREATE INDEX idx_locations_city_state
  ON locations (city, state);

-- Inventory Audit Log
CREATE INDEX idx_audit_log_created
  ON inventory_audit_log (created_at DESC, event_type);
