-- ============================================================================
-- StyleHub — Comprehensive DBMS Evaluation Queries (MySQL 8.0+)
-- Covers: DDL, DML, DQL, INNER/LEFT/RIGHT/SELF Joins, Subqueries, Aggregates,
-- GROUP BY/HAVING, EXISTS, IN, BETWEEN, LIKE, CASE, Views, Functions.
-- NOTE: Destructive DDL/DML demos run strictly on scratch tables.
-- ============================================================================

USE stylehub;

-- ----------------------------------------------------------------------------
-- 1. DDL & DML DEMO ON A SCRATCH TABLE (CREATE / ALTER / INSERT / UPDATE /
--    DELETE / TRUNCATE / DROP — never run destructively on live tables)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS scratch_seasonal_tags;

CREATE TABLE scratch_seasonal_tags (
  tag_id   INT AUTO_INCREMENT PRIMARY KEY,
  tag_name VARCHAR(40) NOT NULL UNIQUE
);

ALTER TABLE scratch_seasonal_tags
  ADD COLUMN priority TINYINT NOT NULL DEFAULT 1;

INSERT INTO scratch_seasonal_tags (tag_name, priority)
VALUES ('Monsoon Edit', 1), ('Winter Outerwear', 2), ('Festive Linen', 3);

UPDATE scratch_seasonal_tags SET priority = 10 WHERE tag_name = 'Winter Outerwear';
DELETE FROM scratch_seasonal_tags WHERE tag_name = 'Monsoon Edit';
SELECT * FROM scratch_seasonal_tags;

TRUNCATE TABLE scratch_seasonal_tags;
DROP TABLE scratch_seasonal_tags;

-- ----------------------------------------------------------------------------
-- 2. DQL + COMPUTED SELLING PRICE USING STORED FUNCTION (fn_discounted_price)
-- ----------------------------------------------------------------------------
SELECT sku, name, gender, price AS mrp_inr, discount_percent,
       fn_discounted_price(price, discount_percent) AS selling_price_inr
FROM products
ORDER BY selling_price_inr DESC
LIMIT 6;

-- ----------------------------------------------------------------------------
-- 3. INNER JOIN: Orders + Customers + Locations + Transactions
-- ----------------------------------------------------------------------------
SELECT o.order_number, u.username, l.city, l.state, l.pincode,
       o.order_status, t.payment_method, t.payment_status, o.total_amount
FROM orders o
INNER JOIN users u ON u.user_id = o.user_id
INNER JOIN locations l ON l.location_id = o.location_id
INNER JOIN transactions t ON t.order_id = o.order_id
ORDER BY o.placed_at DESC;

-- ----------------------------------------------------------------------------
-- 4. LEFT JOIN + AGGREGATES + GROUP BY: All Products & Review Metrics
-- ----------------------------------------------------------------------------
SELECT p.sku, p.name, COUNT(r.review_id) AS review_total,
       ROUND(COALESCE(AVG(r.rating), 0), 2) AS calculated_avg_rating
FROM products p
LEFT JOIN reviews r ON r.product_id = p.product_id
GROUP BY p.product_id, p.sku, p.name
ORDER BY review_total DESC, p.sku ASC;

-- ----------------------------------------------------------------------------
-- 5. RIGHT JOIN: Ensure Every Category Appears With Product Count
-- ----------------------------------------------------------------------------
SELECT c.name AS category_name, COUNT(p.product_id) AS item_count
FROM products p
RIGHT JOIN categories c ON c.category_id = p.category_id
GROUP BY c.category_id, c.name
ORDER BY item_count DESC;

-- ----------------------------------------------------------------------------
-- 6. SELF JOIN: Pair Cheaper vs Higher-Priced Products in the Same Category
-- ----------------------------------------------------------------------------
SELECT c.name AS category_name,
       p1.name AS entry_piece, p1.price AS entry_price,
       p2.name AS premium_piece, p2.price AS premium_price
FROM products p1
JOIN products p2
  ON p1.category_id = p2.category_id
 AND p1.price < p2.price
JOIN categories c ON c.category_id = p1.category_id
ORDER BY c.name, p1.price
LIMIT 8;

-- ----------------------------------------------------------------------------
-- 7. CORRELATED SUBQUERY: Products Priced Above Their Own Category Average
-- ----------------------------------------------------------------------------
SELECT p.sku, p.name, c.name AS category_name,
       fn_discounted_price(p.price, p.discount_percent) AS selling_price
FROM products p
JOIN categories c ON c.category_id = p.category_id
WHERE fn_discounted_price(p.price, p.discount_percent) > (
  SELECT AVG(fn_discounted_price(p2.price, p2.discount_percent))
  FROM products p2
  WHERE p2.category_id = p.category_id
)
ORDER BY selling_price DESC;

-- ----------------------------------------------------------------------------
-- 8. EXISTS: Customers Who Have At Least One DELIVERED Order
-- ----------------------------------------------------------------------------
SELECT u.user_id, u.username, u.full_name, u.email
FROM users u
WHERE u.role = 'customer'
  AND EXISTS (
    SELECT 1 FROM orders o
    WHERE o.user_id = u.user_id AND o.order_status = 'DELIVERED'
  );

-- ----------------------------------------------------------------------------
-- 9. IN / BETWEEN / LIKE: Filtered Catalog Discovery
-- ----------------------------------------------------------------------------
SELECT p.sku, p.name, c.name AS category_name, pf.fabric_name,
       fn_discounted_price(p.price, p.discount_percent) AS selling_price
FROM products p
JOIN categories c ON c.category_id = p.category_id
JOIN product_fabric pf ON pf.fabric_id = p.fabric_id
WHERE c.slug IN ('jackets-outerwear', 'ethnic-kurtas')
  AND p.price BETWEEN 1500 AND 3600
  AND (pf.fabric_name LIKE '%Cotton%' OR pf.fabric_name LIKE '%Linen%')
ORDER BY p.price ASC;

-- ----------------------------------------------------------------------------
-- 10. CASE + HAVING: Inventory Urgency Classification Across Products
-- ----------------------------------------------------------------------------
SELECT p.sku, p.name,
       SUM(pv.stock_qty) AS total_units,
       CASE
         WHEN SUM(pv.stock_qty) = 0 THEN 'OUT OF STOCK'
         WHEN SUM(pv.stock_qty) <= 15 THEN 'LOW INVENTORY'
         ELSE 'HEALTHY STOCK'
       END AS inventory_status
FROM products p
JOIN product_variants pv ON pv.product_id = p.product_id
GROUP BY p.product_id, p.sku, p.name
HAVING SUM(pv.stock_qty) >= 0
ORDER BY total_units ASC
LIMIT 10;

-- ----------------------------------------------------------------------------
-- 11. VIEWS & STORED FUNCTION VERIFICATION
-- ----------------------------------------------------------------------------
SELECT * FROM vw_category_sales_summary;
SELECT * FROM vw_low_stock_variants LIMIT 6;
SELECT fn_can_user_review(
  (SELECT user_id FROM users WHERE username = 'Arjun_Style'),
  (SELECT product_id FROM products WHERE sku = 'SH-P02')
) AS arjun_can_review_unbought_p02;
