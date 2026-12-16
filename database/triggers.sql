-- ============================================================================
-- StyleHub — Triggers (MySQL 8.0+)
-- 1. Maintain products.avg_rating and review_count on review INSERT/UPDATE/DELETE
-- 2. Log inventory changes and low-stock / out-of-stock alerts in inventory_audit_log
-- 3. Guard order_status state transitions on orders
-- Note: Stock restoration on cancellation is handled ONLY in cancel_order().
-- ============================================================================

USE stylehub;

DROP TRIGGER IF EXISTS trg_reviews_after_insert;
DROP TRIGGER IF EXISTS trg_reviews_after_update;
DROP TRIGGER IF EXISTS trg_reviews_after_delete;
DROP TRIGGER IF EXISTS trg_variants_after_update_audit;
DROP TRIGGER IF EXISTS trg_orders_before_update_guard;

DELIMITER $$

-- 1a. After review INSERT -> update product rating summary
CREATE TRIGGER trg_reviews_after_insert
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
  UPDATE products
  SET
    avg_rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE product_id = NEW.product_id), 0.00),
    review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = NEW.product_id)
  WHERE product_id = NEW.product_id;
END$$

-- 1b. After review UPDATE -> update product rating summary
CREATE TRIGGER trg_reviews_after_update
AFTER UPDATE ON reviews
FOR EACH ROW
BEGIN
  UPDATE products
  SET
    avg_rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE product_id = NEW.product_id), 0.00),
    review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = NEW.product_id)
  WHERE product_id = NEW.product_id;
END$$

-- 1c. After review DELETE -> update product rating summary
CREATE TRIGGER trg_reviews_after_delete
AFTER DELETE ON reviews
FOR EACH ROW
BEGIN
  UPDATE products
  SET
    avg_rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE product_id = OLD.product_id), 0.00),
    review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = OLD.product_id)
  WHERE product_id = OLD.product_id;
END$$

-- 2. Audit inventory changes and flag out-of-stock / low-stock / sale / restock events
CREATE TRIGGER trg_variants_after_update_audit
AFTER UPDATE ON product_variants
FOR EACH ROW
BEGIN
  IF OLD.stock_qty <> NEW.stock_qty THEN
    INSERT INTO inventory_audit_log (
      variant_id, product_id, old_stock, new_stock, event_type, note
    ) VALUES (
      NEW.variant_id,
      NEW.product_id,
      OLD.stock_qty,
      NEW.stock_qty,
      CASE
        WHEN NEW.stock_qty = 0 THEN 'OUT_OF_STOCK'
        WHEN NEW.stock_qty < OLD.stock_qty AND NEW.stock_qty <= 5 THEN 'LOW_STOCK'
        WHEN NEW.stock_qty < OLD.stock_qty THEN 'SALE'
        ELSE 'RESTOCK'
      END,
      CONCAT(NEW.variant_sku, ': ', OLD.stock_qty, ' -> ', NEW.stock_qty)
    );
  END IF;
END$$

-- 3. Enforce valid order_status transitions at database level
CREATE TRIGGER trg_orders_before_update_guard
BEFORE UPDATE ON orders
FOR EACH ROW
BEGIN
  IF OLD.order_status <> NEW.order_status THEN
    IF OLD.order_status = 'CANCELLED' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cancelled orders cannot change status.';
    END IF;
    IF OLD.order_status = 'DELIVERED' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Delivered orders cannot change status.';
    END IF;
    IF NEW.order_status = 'CANCELLED' AND OLD.order_status NOT IN ('PENDING', 'CONFIRMED') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Orders can only be cancelled from PENDING or CONFIRMED.';
    END IF;
    IF OLD.order_status = 'PENDING' AND NEW.order_status NOT IN ('CONFIRMED', 'CANCELLED') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PENDING orders must transition to CONFIRMED or CANCELLED.';
    END IF;
    IF OLD.order_status = 'CONFIRMED' AND NEW.order_status NOT IN ('SHIPPED', 'CANCELLED') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'CONFIRMED orders must transition to SHIPPED or CANCELLED.';
    END IF;
    IF OLD.order_status = 'SHIPPED' AND NEW.order_status <> 'DELIVERED' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'SHIPPED orders can only transition to DELIVERED.';
    END IF;
  END IF;
END$$

DELIMITER ;
