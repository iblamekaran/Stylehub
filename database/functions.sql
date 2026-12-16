-- ============================================================================
-- StyleHub — Stored Functions (MySQL 8.0+)
-- ============================================================================

USE stylehub;

DROP FUNCTION IF EXISTS fn_discounted_price;
DROP FUNCTION IF EXISTS fn_shipping_fee;
DROP FUNCTION IF EXISTS fn_product_total_stock;
DROP FUNCTION IF EXISTS fn_can_user_review;
DROP FUNCTION IF EXISTS fn_price_tier;

DELIMITER $$

-- 1. Compute discounted selling price from base MRP and discount_percent
--    Avoids storing derived price column in products (3NF compliant).
CREATE FUNCTION fn_discounted_price(
  p_price DECIMAL(10, 2),
  p_discount_percent TINYINT UNSIGNED
)
RETURNS DECIMAL(10, 2)
DETERMINISTIC
NO SQL
BEGIN
  RETURN ROUND(p_price * (1 - COALESCE(p_discount_percent, 0) / 100), 2);
END$$

-- 2. Compute shipping fee (Free shipping at or above INR 2,500)
CREATE FUNCTION fn_shipping_fee(p_subtotal DECIMAL(10, 2))
RETURNS DECIMAL(10, 2)
DETERMINISTIC
NO SQL
BEGIN
  IF p_subtotal <= 0 OR p_subtotal >= 2500.00 THEN
    RETURN 0.00;
  END IF;
  RETURN 99.00;
END$$

-- 3. Total available stock across all size/color variants of a product
CREATE FUNCTION fn_product_total_stock(p_product_id INT)
RETURNS INT
READS SQL DATA
BEGIN
  DECLARE v_total INT DEFAULT 0;
  SELECT COALESCE(SUM(stock_qty), 0)
  INTO v_total
  FROM product_variants
  WHERE product_id = p_product_id;
  RETURN v_total;
END$$

-- 4. Check whether a user is eligible to review a product:
--    Must have at least one DELIVERED order containing that product
--    and must not have already submitted a review for that product.
CREATE FUNCTION fn_can_user_review(p_user_id INT, p_product_id INT)
RETURNS TINYINT(1)
READS SQL DATA
BEGIN
  DECLARE v_delivered_count INT DEFAULT 0;
  DECLARE v_existing_review INT DEFAULT 0;

  SELECT COUNT(*)
  INTO v_delivered_count
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.user_id = p_user_id
    AND o.order_status = 'DELIVERED'
    AND oi.product_id = p_product_id;

  IF v_delivered_count = 0 THEN
    RETURN 0;
  END IF;

  SELECT COUNT(*)
  INTO v_existing_review
  FROM reviews
  WHERE user_id = p_user_id
    AND product_id = p_product_id;

  IF v_existing_review > 0 THEN
    RETURN 0;
  END IF;

  RETURN 1;
END$$

-- 5. Classify selling price into merchandising tiers using IF / ELSEIF / ELSE
CREATE FUNCTION fn_price_tier(p_selling_price DECIMAL(10, 2))
RETURNS VARCHAR(20)
DETERMINISTIC
NO SQL
BEGIN
  IF p_selling_price < 1500.00 THEN
    RETURN 'Budget';
  ELSEIF p_selling_price < 3000.00 THEN
    RETURN 'Mid-Range';
  ELSE
    RETURN 'Premium';
  END IF;
END$$

DELIMITER ;
