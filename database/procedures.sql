-- ============================================================================
-- StyleHub — Stored Procedures (MySQL 8.0+)
-- Single source of truth for atomic order placement (SELECT ... FOR UPDATE)
-- and order cancellation stock restoration.
-- ============================================================================

USE stylehub;

DROP PROCEDURE IF EXISTS place_order;
DROP PROCEDURE IF EXISTS cancel_order;
DROP PROCEDURE IF EXISTS sp_restock_variant;

DELIMITER $$

-- ----------------------------------------------------------------------------
-- 1. place_order:
--    Called from Node.js inside an explicit transaction.
--    - Locks user's cart variant rows with SELECT ... FOR UPDATE (ordered by
--      variant_id ASC to avoid deadlocks under concurrency).
--    - Verifies stock_qty >= requested quantity for every item.
--    - Recalculates MRP subtotal, discount, discounted unit prices, shipping
--      fee (INR 0 >= 2500 else INR 99), and grand total strictly from DB.
--    - Inserts orders, order_items, and transactions rows.
--    - Deducts stock_qty on product_variants and clears cart_items.
--    - Uses SIGNAL SQLSTATE '45000' on validation/stock failure so the caller's
--      transaction rolls back cleanly.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE place_order(
  IN  p_user_id           INT,
  IN  p_recipient_name    VARCHAR(80),
  IN  p_recipient_phone   CHAR(10),
  IN  p_shipping_address  VARCHAR(255),
  IN  p_location_id       INT,
  IN  p_delivery_note     VARCHAR(255),
  IN  p_payment_method    VARCHAR(20),
  IN  p_payment_meta      VARCHAR(120),
  OUT p_order_id          INT,
  OUT p_order_number      VARCHAR(24),
  OUT p_total_amount      DECIMAL(10, 2)
)
BEGIN
  DECLARE v_done            TINYINT DEFAULT 0;
  DECLARE v_cart_count      INT DEFAULT 0;
  DECLARE v_variant_id      INT;
  DECLARE v_product_id      INT;
  DECLARE v_qty             INT;
  DECLARE v_stock           INT;
  DECLARE v_size            VARCHAR(10);
  DECLARE v_color           VARCHAR(40);
  DECLARE v_prod_name       VARCHAR(120);
  DECLARE v_mrp             DECIMAL(10, 2);
  DECLARE v_discount_pct    TINYINT UNSIGNED;
  DECLARE v_is_active       TINYINT(1);
  DECLARE v_unit_price      DECIMAL(10, 2);
  DECLARE v_line_total      DECIMAL(10, 2);
  DECLARE v_subtotal_mrp    DECIMAL(10, 2) DEFAULT 0.00;
  DECLARE v_items_net       DECIMAL(10, 2) DEFAULT 0.00;
  DECLARE v_discount_amount DECIMAL(10, 2) DEFAULT 0.00;
  DECLARE v_shipping_fee    DECIMAL(10, 2) DEFAULT 0.00;
  DECLARE v_payment_ref     VARCHAR(64);
  DECLARE v_err_msg         VARCHAR(255);

  -- Cursor locks ONLY product_variants rows FOR UPDATE OF pv (MySQL 8.0.1+)
  -- so buyers of different sizes/variants do not block on shared products rows.
  DECLARE cur_cart CURSOR FOR
    SELECT
      ci.variant_id,
      ci.quantity,
      pv.product_id,
      pv.stock_qty,
      pv.size,
      pv.color,
      p.name,
      p.price,
      p.discount_percent,
      p.is_active
    FROM cart_items ci
    JOIN product_variants pv ON pv.variant_id = ci.variant_id
    JOIN products p ON p.product_id = pv.product_id
    WHERE ci.user_id = p_user_id
    ORDER BY pv.variant_id ASC
    FOR UPDATE OF pv;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

  IF p_payment_method NOT IN ('COD', 'UPI', 'CARD', 'NETBANKING') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unsupported payment method.';
  END IF;

  SELECT COUNT(*) INTO v_cart_count
  FROM cart_items
  WHERE user_id = p_user_id;

  IF v_cart_count = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Your shopping cart is empty.';
  END IF;

  -- Pass 1: Lock all variants, validate active status & stock, accumulate DB totals
  OPEN cur_cart;
  read_loop: LOOP
    FETCH cur_cart INTO
      v_variant_id, v_qty, v_product_id, v_stock, v_size, v_color,
      v_prod_name, v_mrp, v_discount_pct, v_is_active;

    IF v_done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_is_active = 0 THEN
      CLOSE cur_cart;
      SET v_err_msg = CONCAT('Product is no longer available: ', v_prod_name);
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_err_msg;
    END IF;

    IF v_stock < v_qty THEN
      CLOSE cur_cart;
      SET v_err_msg = CONCAT(
        'Insufficient stock for ', v_prod_name, ' (', v_size, ' / ', v_color,
        '). Available: ', v_stock, ', requested: ', v_qty
      );
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_err_msg;
    END IF;

    SET v_unit_price = fn_discounted_price(v_mrp, v_discount_pct);
    SET v_line_total = ROUND(v_unit_price * v_qty, 2);
    SET v_subtotal_mrp = v_subtotal_mrp + ROUND(v_mrp * v_qty, 2);
    SET v_items_net = v_items_net + v_line_total;
  END LOOP;
  CLOSE cur_cart;

  SET v_discount_amount = ROUND(v_subtotal_mrp - v_items_net, 2);
  SET v_shipping_fee = fn_shipping_fee(v_items_net);
  SET p_total_amount = ROUND(v_items_net + v_shipping_fee, 2);
  SET p_order_number = CONCAT('SH-', LPAD(FLOOR(100000 + RAND() * 899999), 6, '0'));
  SET v_payment_ref = CONCAT('TXN-', p_order_number, '-', UPPER(LEFT(UUID(), 8)));

  -- Ensure unique order_number if random collided
  WHILE EXISTS (SELECT 1 FROM orders WHERE order_number = p_order_number) DO
    SET p_order_number = CONCAT('SH-', LPAD(FLOOR(100000 + RAND() * 899999), 6, '0'));
    SET v_payment_ref = CONCAT('TXN-', p_order_number, '-', UPPER(LEFT(UUID(), 8)));
  END WHILE;

  -- Insert Order (starts in PENDING; online simulated payment confirms it)
  INSERT INTO orders (
    order_number, user_id, recipient_name, recipient_phone,
    shipping_address, location_id, delivery_note,
    subtotal, discount_amount, shipping_fee, total_amount, order_status
  ) VALUES (
    p_order_number, p_user_id, p_recipient_name, p_recipient_phone,
    p_shipping_address, p_location_id, COALESCE(p_delivery_note, ''),
    v_subtotal_mrp, v_discount_amount, v_shipping_fee, p_total_amount, 'PENDING'
  );
  SET p_order_id = LAST_INSERT_ID();

  -- Snapshot order_items from DB pricing
  INSERT INTO order_items (
    order_id, variant_id, product_id, product_name, size, color,
    quantity, unit_mrp, discount_percent, unit_price, line_total
  )
  SELECT
    p_order_id,
    ci.variant_id,
    pv.product_id,
    p.name,
    pv.size,
    pv.color,
    ci.quantity,
    p.price,
    p.discount_percent,
    fn_discounted_price(p.price, p.discount_percent),
    ROUND(fn_discounted_price(p.price, p.discount_percent) * ci.quantity, 2)
  FROM cart_items ci
  JOIN product_variants pv ON pv.variant_id = ci.variant_id
  JOIN products p ON p.product_id = pv.product_id
  WHERE ci.user_id = p_user_id;

  -- Deduct inventory atomically
  UPDATE product_variants pv
  JOIN cart_items ci ON ci.variant_id = pv.variant_id
  SET pv.stock_qty = pv.stock_qty - ci.quantity
  WHERE ci.user_id = p_user_id;

  -- Create initial transaction record (PENDING until COD delivery or simulated payment)
  INSERT INTO transactions (
    order_id, user_id, payment_method, payment_reference,
    payment_meta, amount, payment_status
  ) VALUES (
    p_order_id, p_user_id, p_payment_method, v_payment_ref,
    COALESCE(p_payment_meta, ''), p_total_amount, 'PENDING'
  );

  -- Clear user's cart
  DELETE FROM cart_items WHERE user_id = p_user_id;
END$$

-- ----------------------------------------------------------------------------
-- 2. cancel_order:
--    Single source of truth for cancelling an order and restoring stock.
--    Allowed ONLY from PENDING or CONFIRMED.
--    Payment status stays consistent: SUCCESS -> REFUNDED, PENDING -> CANCELLED.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE cancel_order(
  IN p_order_id      INT,
  IN p_actor_user_id INT,
  IN p_is_admin      TINYINT(1)
)
BEGIN
  DECLARE v_owner_id INT;
  DECLARE v_status   VARCHAR(20);

  SELECT user_id, order_status
  INTO v_owner_id, v_status
  FROM orders
  WHERE order_id = p_order_id
  FOR UPDATE;

  IF v_owner_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Order not found.';
  END IF;

  IF p_is_admin = 0 AND v_owner_id <> p_actor_user_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'You are not authorized to cancel this order.';
  END IF;

  IF v_status NOT IN ('PENDING', 'CONFIRMED') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Only PENDING or CONFIRMED orders can be cancelled.';
  END IF;

  -- Restore stock in one place only
  UPDATE product_variants pv
  JOIN order_items oi ON oi.variant_id = pv.variant_id
  SET pv.stock_qty = pv.stock_qty + oi.quantity
  WHERE oi.order_id = p_order_id;

  UPDATE orders
  SET order_status = 'CANCELLED'
  WHERE order_id = p_order_id;

  UPDATE transactions
  SET payment_status = CASE
    WHEN payment_status = 'SUCCESS' THEN 'REFUNDED'
    ELSE 'CANCELLED'
  END
  WHERE order_id = p_order_id;
END$$

-- ----------------------------------------------------------------------------
-- 3. sp_restock_variant: Admin helper procedure to restock or set variant qty
-- ----------------------------------------------------------------------------
CREATE PROCEDURE sp_restock_variant(
  IN p_variant_id INT,
  IN p_add_qty    INT
)
BEGIN
  IF p_add_qty <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Restock quantity must be positive.';
  END IF;

  UPDATE product_variants
  SET stock_qty = stock_qty + p_add_qty
  WHERE variant_id = p_variant_id;

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variant not found.';
  END IF;
END$$

DELIMITER ;
