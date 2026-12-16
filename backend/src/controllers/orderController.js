import { pool, withTransaction } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { resolveOrCreateLocation } from "../utils/locationHelper.js";
import { validatePhone } from "../utils/validators.js";

const VALID_PAYMENT_METHODS = new Set(["COD", "UPI", "CARD", "NETBANKING"]);

export async function fetchOrderWithDetails(connOrPool, orderId) {
  const [orderRows] = await connOrPool.execute(
    `SELECT o.*, l.pincode, l.city, l.state,
            t.transaction_id, t.payment_method, t.payment_reference,
            t.payment_meta, t.payment_status
     FROM orders o
     JOIN locations l ON l.location_id = o.location_id
     LEFT JOIN transactions t ON t.order_id = o.order_id
     WHERE o.order_id = ?`,
    [orderId]
  );
  if (!orderRows[0]) return null;

  const [itemRows] = await connOrPool.execute(
    `SELECT oi.*,
            COALESCE(
              pv.swatch_image_url,
              (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = oi.product_id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1)
            ) AS image_url
     FROM order_items oi
     LEFT JOIN product_variants pv ON pv.variant_id = oi.variant_id
     WHERE oi.order_id = ?
     ORDER BY oi.order_item_id ASC`,
    [orderId]
  );

  const row = orderRows[0];
  return {
    orderId: row.order_id,
    orderNumber: row.order_number,
    userId: row.user_id,
    recipientName: row.recipient_name,
    recipientPhone: row.recipient_phone,
    shippingAddress: row.shipping_address,
    pincode: row.pincode,
    city: row.city,
    state: row.state,
    deliveryNote: row.delivery_note,
    subtotal: Number(row.subtotal),
    discountAmount: Number(row.discount_amount),
    shippingFee: Number(row.shipping_fee),
    totalAmount: Number(row.total_amount),
    orderStatus: row.order_status,
    placedAt: row.placed_at,
    updatedAt: row.updated_at,
    transaction: {
      transactionId: row.transaction_id,
      paymentMethod: row.payment_method,
      paymentReference: row.payment_reference,
      paymentMeta: row.payment_meta,
      paymentStatus: row.payment_status,
    },
    items: itemRows.map((i) => ({
      orderItemId: i.order_item_id,
      variantId: i.variant_id,
      productId: i.product_id,
      productName: i.product_name,
      size: i.size,
      color: i.color,
      quantity: i.quantity,
      unitMrp: Number(i.unit_mrp),
      discountPercent: Number(i.discount_percent),
      unitPrice: Number(i.unit_price),
      lineTotal: Number(i.line_total),
      imageUrl: i.image_url || "/images/p1-1.jpg",
    })),
  };
}

export const createOrder = asyncHandler(async (req, res) => {
  const recipientName = String(req.body.recipientName || "").trim();
  const recipientPhone = String(req.body.recipientPhone || "").trim();
  const shippingAddress = String(req.body.shippingAddress || "").trim();
  const city = String(req.body.city || "").trim();
  const state = String(req.body.state || "").trim();
  const pincode = String(req.body.pincode || "").trim();
  const deliveryNote = String(req.body.deliveryNote || "").trim().slice(0, 255);
  const paymentMethod = String(req.body.paymentMethod || "COD").trim().toUpperCase();
  const paymentMeta = String(req.body.paymentMeta || "").trim().slice(0, 120);

  if (recipientName.length < 2 || recipientName.length > 80) {
    throw new AppError("Recipient full name must be between 2 and 80 characters.", 400);
  }
  const phoneErr = validatePhone(recipientPhone);
  if (phoneErr) throw new AppError(phoneErr, 400);
  if (shippingAddress.length < 6 || shippingAddress.length > 255) {
    throw new AppError("Shipping address must be between 6 and 255 characters.", 400);
  }
  if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
    throw new AppError("Payment method must be COD, UPI, CARD, or NETBANKING.", 400);
  }

  // Calls stored procedure place_order inside an explicit MySQL transaction.
  // Prices, discounts, shipping, and stock checks come strictly from MySQL.
  const order = await withTransaction(async (conn) => {
    const loc = await resolveOrCreateLocation(conn, { pincode, city, state });
    if (paymentMethod === "COD" && !loc.cod_available) {
      throw new AppError(`Cash on Delivery is unavailable for pincode ${loc.pincode}.`, 400);
    }

    await conn.query(
      `CALL place_order(?, ?, ?, ?, ?, ?, ?, ?, @out_order_id, @out_order_number, @out_total)`,
      [
        req.user.userId,
        recipientName,
        recipientPhone,
        shippingAddress,
        loc.location_id,
        deliveryNote,
        paymentMethod,
        paymentMeta || (paymentMethod === "COD" ? "Pay at doorstep" : "Awaiting payment simulation"),
      ]
    );

    const [outRows] = await conn.query(
      "SELECT @out_order_id AS orderId, @out_order_number AS orderNumber, @out_total AS totalAmount"
    );
    const createdId = outRows[0]?.orderId;
    if (!createdId) throw new AppError("Failed to create order.", 500);

    return fetchOrderWithDetails(conn, createdId);
  });

  res.status(201).json({ ok: true, order });
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT o.order_id FROM orders o WHERE o.user_id = ? ORDER BY o.placed_at DESC`,
    [req.user.userId]
  );

  const orders = [];
  for (const r of rows) {
    const detail = await fetchOrderWithDetails(pool, r.order_id);
    if (detail) orders.push(detail);
  }

  res.json({ ok: true, orders });
});

export const getOrderDetail = asyncHandler(async (req, res) => {
  const param = String(req.params.id || "").trim();
  const isNumeric = /^\d+$/.test(param);

  const [rows] = await pool.execute(
    `SELECT order_id, user_id FROM orders WHERE ${isNumeric ? "order_id = ?" : "order_number = ?"} LIMIT 1`,
    [isNumeric ? Number(param) : param]
  );
  if (!rows[0]) throw new AppError("Order not found.", 404);

  if (rows[0].user_id !== req.user.userId && req.user.role !== "admin") {
    throw new AppError("You do not have permission to view this order.", 403);
  }

  const order = await fetchOrderWithDetails(pool, rows[0].order_id);
  res.json({ ok: true, order });
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const orderId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(orderId)) throw new AppError("Invalid order ID.", 400);

  const order = await withTransaction(async (conn) => {
    await conn.query("CALL cancel_order(?, ?, ?)", [
      orderId,
      req.user.userId,
      req.user.role === "admin" ? 1 : 0,
    ]);
    return fetchOrderWithDetails(conn, orderId);
  });

  res.json({
    ok: true,
    message: "Order cancelled and inventory restored.",
    order,
  });
});
