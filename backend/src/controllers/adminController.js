import { pool, withTransaction } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { fetchOrderWithDetails } from "./orderController.js";

const ALLOWED_TRANSITIONS = {
  PENDING: new Set(["CONFIRMED", "CANCELLED"]),
  CONFIRMED: new Set(["SHIPPED", "CANCELLED"]),
  SHIPPED: new Set(["DELIVERED"]),
  DELIVERED: new Set(),
  CANCELLED: new Set(),
};

export const getDashboardStats = asyncHandler(async (_req, res) => {
  const [[kpi]] = await pool.query(`
    SELECT
      (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE order_status <> 'CANCELLED') AS total_revenue,
      (SELECT COUNT(*) FROM orders) AS total_orders,
      (SELECT COUNT(*) FROM orders WHERE order_status = 'PENDING') AS pending_orders,
      (SELECT COUNT(*) FROM users WHERE role = 'customer') AS total_customers,
      (SELECT COUNT(*) FROM products WHERE is_active = 1) AS active_products,
      (SELECT COUNT(*) FROM vw_low_stock_variants) AS low_stock_count,
      (SELECT COUNT(*) FROM reviews) AS total_reviews,
      (SELECT COUNT(*) FROM newsletter_subscribers WHERE is_active = 1) AS newsletter_count
  `);

  const [lowStock] = await pool.query("SELECT * FROM vw_low_stock_variants LIMIT 10");
  const [recentOrders] = await pool.query(
    "SELECT * FROM vw_order_summary ORDER BY placed_at DESC LIMIT 8"
  );
  const [categorySales] = await pool.query("SELECT * FROM vw_category_sales_summary");
  const [auditLogs] = await pool.query(
    `SELECT l.*, pv.variant_sku, p.name AS product_name
     FROM inventory_audit_log l
     JOIN product_variants pv ON pv.variant_id = l.variant_id
     JOIN products p ON p.product_id = l.product_id
     ORDER BY l.created_at DESC, l.log_id DESC
     LIMIT 10`
  );

  res.json({
    ok: true,
    stats: kpi,
    lowStock,
    recentOrders,
    categorySales,
    auditLogs,
  });
});

export const listAllOrders = asyncHandler(async (req, res) => {
  const status = String(req.query.status || "").trim().toUpperCase();
  const q = String(req.query.q || "").trim();

  const clauses = [];
  const params = [];
  if (status && status !== "ALL") {
    clauses.push("order_status = ?");
    params.push(status);
  }
  if (q) {
    const like = `%${q}%`;
    clauses.push("(order_number LIKE ? OR username LIKE ? OR recipient_name LIKE ? OR pincode LIKE ?)");
    params.push(like, like, like, like);
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const [orders] = await pool.execute(
    `SELECT * FROM vw_order_summary ${whereSql} ORDER BY placed_at DESC`,
    params
  );

  res.json({ ok: true, orders });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const orderId = Number.parseInt(req.params.id, 10);
  const nextStatus = String(req.body.status || "").trim().toUpperCase();

  if (!Number.isInteger(orderId)) throw new AppError("Invalid order ID.", 400);
  if (!["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"].includes(nextStatus)) {
    throw new AppError("Invalid order status.", 400);
  }

  const order = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT o.order_id, o.order_status, t.payment_method, t.payment_status
       FROM orders o
       LEFT JOIN transactions t ON t.order_id = o.order_id
       WHERE o.order_id = ?
       FOR UPDATE`,
      [orderId]
    );
    const current = rows[0];
    if (!current) throw new AppError("Order not found.", 404);

    if (current.order_status === nextStatus) {
      return fetchOrderWithDetails(conn, orderId);
    }

    const allowed = ALLOWED_TRANSITIONS[current.order_status] || new Set();
    if (!allowed.has(nextStatus)) {
      throw new AppError(
        `Invalid status transition: ${current.order_status} → ${nextStatus}.`,
        400
      );
    }

    if (nextStatus === "CANCELLED") {
      await conn.query("CALL cancel_order(?, ?, ?)", [orderId, req.user.userId, 1]);
    } else {
      await conn.execute("UPDATE orders SET order_status = ? WHERE order_id = ?", [
        nextStatus,
        orderId,
      ]);

      // Keep COD payment status consistent when order is delivered
      if (nextStatus === "DELIVERED" && current.payment_method === "COD" && current.payment_status === "PENDING") {
        await conn.execute(
          `UPDATE transactions
           SET payment_status = 'SUCCESS', payment_meta = 'Cash collected on delivery'
           WHERE order_id = ?`,
          [orderId]
        );
      }
    }

    return fetchOrderWithDetails(conn, orderId);
  });

  res.json({ ok: true, order });
});

export const getInventory = asyncHandler(async (req, res) => {
  const onlyLow = req.query.lowOnly === "true";
  const whereSql = onlyLow ? "WHERE pv.stock_qty <= 5" : "";

  const [variants] = await pool.query(`
    SELECT pv.variant_id, pv.variant_sku, pv.size, pv.color, pv.color_hex, pv.stock_qty,
           p.product_id, p.sku AS product_sku, p.name AS product_name, p.price, p.discount_percent,
           c.name AS category_name
    FROM product_variants pv
    JOIN products p ON p.product_id = pv.product_id
    JOIN categories c ON c.category_id = p.category_id
    ${whereSql}
    ORDER BY pv.stock_qty ASC, p.name ASC, FIELD(pv.size, 'XS','S','M','L','XL','XXL')
  `);

  const [auditLogs] = await pool.query(`
    SELECT l.*, pv.variant_sku, p.name AS product_name
    FROM inventory_audit_log l
    JOIN product_variants pv ON pv.variant_id = l.variant_id
    JOIN products p ON p.product_id = l.product_id
    ORDER BY l.created_at DESC, l.log_id DESC
    LIMIT 25
  `);

  res.json({ ok: true, variants, auditLogs });
});

export const updateVariantStock = asyncHandler(async (req, res) => {
  const variantId = Number.parseInt(req.params.variantId, 10);
  const stockQty = Number.parseInt(req.body.stockQty, 10);

  if (!Number.isInteger(variantId)) throw new AppError("Invalid variantId.", 400);
  if (!Number.isInteger(stockQty) || stockQty < 0 || stockQty > 10000) {
    throw new AppError("stockQty must be an integer between 0 and 10000.", 400);
  }

  const [upd] = await pool.execute(
    "UPDATE product_variants SET stock_qty = ? WHERE variant_id = ?",
    [stockQty, variantId]
  );
  if (upd.affectedRows === 0) throw new AppError("Variant not found.", 404);

  const [rows] = await pool.execute(
    `SELECT pv.*, p.name AS product_name
     FROM product_variants pv
     JOIN products p ON p.product_id = pv.product_id
     WHERE pv.variant_id = ?`,
    [variantId]
  );
  res.json({ ok: true, variant: rows[0] });
});

export const listUsersAdmin = asyncHandler(async (_req, res) => {
  const [users] = await pool.query(`
    SELECT
      u.user_id, u.username, u.full_name, u.email, u.phone, u.role, u.is_active,
      l.city, l.state, l.pincode, u.created_at,
      COUNT(DISTINCT o.order_id) AS order_count,
      COALESCE(SUM(CASE WHEN o.order_status <> 'CANCELLED' THEN o.total_amount ELSE 0 END), 0) AS total_spent
    FROM users u
    LEFT JOIN locations l ON l.location_id = u.location_id
    LEFT JOIN orders o ON o.user_id = u.user_id
    GROUP BY u.user_id, u.username, u.full_name, u.email, u.phone, u.role, u.is_active,
             l.city, l.state, l.pincode, u.created_at
    ORDER BY u.role DESC, u.created_at DESC
  `);
  res.json({ ok: true, users });
});

export const listTransactionsAdmin = asyncHandler(async (_req, res) => {
  const [transactions] = await pool.query(`
    SELECT
      t.transaction_id, t.order_id, o.order_number, o.order_status,
      t.user_id, u.username, u.email,
      t.payment_method, t.payment_reference, t.payment_meta, t.amount, t.payment_status,
      t.created_at, t.updated_at
    FROM transactions t
    JOIN orders o ON o.order_id = t.order_id
    JOIN users u ON u.user_id = t.user_id
    ORDER BY t.created_at DESC
  `);
  res.json({ ok: true, transactions });
});

export const listReviewsAdmin = asyncHandler(async (_req, res) => {
  const [reviews] = await pool.query(`
    SELECT
      r.review_id, r.product_id, p.name AS product_name, p.sku,
      r.user_id, u.username, r.order_id, o.order_number,
      r.rating, r.title, r.comment, r.created_at
    FROM reviews r
    JOIN products p ON p.product_id = r.product_id
    JOIN users u ON u.user_id = r.user_id
    JOIN orders o ON o.order_id = r.order_id
    ORDER BY r.created_at DESC
  `);
  res.json({ ok: true, reviews });
});

export const deleteReviewAdmin = asyncHandler(async (req, res) => {
  const reviewId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(reviewId)) throw new AppError("Invalid review ID.", 400);

  const [del] = await pool.execute("DELETE FROM reviews WHERE review_id = ?", [reviewId]);
  if (del.affectedRows === 0) throw new AppError("Review not found.", 404);
  res.json({ ok: true, message: "Review deleted." });
});
