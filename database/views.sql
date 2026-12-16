-- ============================================================================
-- StyleHub — Views (MySQL 8.0+)
-- ============================================================================

USE stylehub;

DROP VIEW IF EXISTS vw_catalog_products;
DROP VIEW IF EXISTS vw_low_stock_variants;
DROP VIEW IF EXISTS vw_order_summary;
DROP VIEW IF EXISTS vw_category_sales_summary;

-- 1. Catalog product view with category, fabric, fit, primary image,
--    dynamically computed selling_price, and total available stock.
CREATE VIEW vw_catalog_products AS
SELECT
  p.product_id,
  p.sku,
  p.slug,
  p.name,
  p.subtitle,
  p.description,
  p.category_id,
  c.name AS category_name,
  c.slug AS category_slug,
  p.fabric_id,
  pf.fabric_name,
  pf.composition AS fabric_composition,
  pf.care_instructions,
  p.fit_id,
  fs.fit_name,
  p.gender,
  p.price AS mrp_price,
  p.discount_percent,
  fn_discounted_price(p.price, p.discount_percent) AS selling_price,
  p.badge,
  p.is_new_arrival,
  p.is_trending,
  p.is_bestseller,
  p.is_active,
  p.avg_rating,
  p.review_count,
  COALESCE(SUM(pv.stock_qty), 0) AS total_stock,
  (
    SELECT pi.image_url
    FROM product_images pi
    WHERE pi.product_id = p.product_id
    ORDER BY pi.is_primary DESC, pi.sort_order ASC
    LIMIT 1
  ) AS primary_image,
  p.created_at
FROM products p
JOIN categories c ON c.category_id = p.category_id
JOIN product_fabric pf ON pf.fabric_id = p.fabric_id
JOIN fit_style fs ON fs.fit_id = p.fit_id
LEFT JOIN product_variants pv ON pv.product_id = p.product_id
GROUP BY
  p.product_id, p.sku, p.slug, p.name, p.subtitle, p.description,
  p.category_id, c.name, c.slug, p.fabric_id, pf.fabric_name,
  pf.composition, pf.care_instructions, p.fit_id, fs.fit_name,
  p.gender, p.price, p.discount_percent, p.badge, p.is_new_arrival,
  p.is_trending, p.is_bestseller, p.is_active, p.avg_rating,
  p.review_count, p.created_at;

-- 2. Low-stock alert view (variants with stock_qty <= 5) for Admin Inventory
CREATE VIEW vw_low_stock_variants AS
SELECT
  pv.variant_id,
  pv.variant_sku,
  p.product_id,
  p.sku AS product_sku,
  p.name AS product_name,
  c.name AS category_name,
  pv.size,
  pv.color,
  pv.stock_qty
FROM product_variants pv
JOIN products p ON p.product_id = pv.product_id
JOIN categories c ON c.category_id = p.category_id
WHERE pv.stock_qty <= 5
ORDER BY pv.stock_qty ASC, p.name ASC;

-- 3. Order summary view joining orders, users, locations, transactions, items
CREATE VIEW vw_order_summary AS
SELECT
  o.order_id,
  o.order_number,
  o.user_id,
  u.username,
  u.email,
  o.recipient_name,
  o.recipient_phone,
  o.shipping_address,
  l.pincode,
  l.city,
  l.state,
  o.subtotal,
  o.discount_amount,
  o.shipping_fee,
  o.total_amount,
  o.order_status,
  t.payment_method,
  t.payment_reference,
  t.payment_status,
  COUNT(oi.order_item_id) AS line_count,
  COALESCE(SUM(oi.quantity), 0) AS total_units,
  o.placed_at
FROM orders o
JOIN users u ON u.user_id = o.user_id
JOIN locations l ON l.location_id = o.location_id
LEFT JOIN transactions t ON t.order_id = o.order_id
LEFT JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY
  o.order_id, o.order_number, o.user_id, u.username, u.email,
  o.recipient_name, o.recipient_phone, o.shipping_address,
  l.pincode, l.city, l.state, o.subtotal, o.discount_amount,
  o.shipping_fee, o.total_amount, o.order_status,
  t.payment_method, t.payment_reference, t.payment_status, o.placed_at;

-- 4. Category sales summary view for Admin analytics
CREATE VIEW vw_category_sales_summary AS
SELECT
  c.category_id,
  c.name AS category_name,
  COUNT(DISTINCT p.product_id) AS product_count,
  COALESCE(SUM(CASE WHEN o.order_status <> 'CANCELLED' THEN oi.quantity ELSE 0 END), 0) AS units_sold,
  COALESCE(SUM(CASE WHEN o.order_status <> 'CANCELLED' THEN oi.line_total ELSE 0 END), 0.00) AS net_revenue
FROM categories c
LEFT JOIN products p ON p.category_id = c.category_id
LEFT JOIN order_items oi ON oi.product_id = p.product_id
LEFT JOIN orders o ON o.order_id = oi.order_id
GROUP BY c.category_id, c.name
ORDER BY net_revenue DESC, c.display_order ASC;
