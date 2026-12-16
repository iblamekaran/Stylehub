import { pool } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";

async function loadUserCartPayload(userId) {
  const [items] = await pool.execute(
    `SELECT
       ci.cart_item_id,
       ci.variant_id,
       ci.quantity,
       pv.product_id,
       pv.variant_sku,
       pv.size,
       pv.color,
       pv.color_hex,
       pv.stock_qty,
       p.name AS product_name,
       p.slug AS product_slug,
       p.price AS mrp_price,
       p.discount_percent,
       fn_discounted_price(p.price, p.discount_percent) AS unit_price,
       ROUND(fn_discounted_price(p.price, p.discount_percent) * ci.quantity, 2) AS line_total,
       COALESCE(
         pv.swatch_image_url,
         (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.product_id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1)
       ) AS image_url
     FROM cart_items ci
     JOIN product_variants pv ON pv.variant_id = ci.variant_id
     JOIN products p ON p.product_id = pv.product_id
     WHERE ci.user_id = ?
     ORDER BY ci.added_at ASC`,
    [userId]
  );

  let mrpSubtotal = 0;
  let itemsSubtotal = 0;
  let itemCount = 0;

  for (const item of items) {
    mrpSubtotal += Number(item.mrp_price) * Number(item.quantity);
    itemsSubtotal += Number(item.line_total);
    itemCount += Number(item.quantity);
  }

  const discountAmount = Number((mrpSubtotal - itemsSubtotal).toFixed(2));
  const shippingFee = itemsSubtotal === 0 || itemsSubtotal >= 2500 ? 0 : 99;
  const totalAmount = Number((itemsSubtotal + shippingFee).toFixed(2));

  return {
    items,
    summary: {
      itemCount,
      mrpSubtotal: Number(mrpSubtotal.toFixed(2)),
      discountAmount,
      subtotal: Number(itemsSubtotal.toFixed(2)),
      shippingFee,
      totalAmount,
      freeShippingThreshold: 2500,
    },
  };
}

export const getCart = asyncHandler(async (req, res) => {
  const cart = await loadUserCartPayload(req.user.userId);
  res.json({ ok: true, ...cart });
});

export const addToCart = asyncHandler(async (req, res) => {
  const variantId = Number.parseInt(req.body.variantId, 10);
  const quantity = Number.parseInt(req.body.quantity ?? 1, 10);

  if (!Number.isInteger(variantId)) throw new AppError("Valid variantId is required.", 400);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new AppError("Quantity must be between 1 and 99.", 400);
  }

  const [variantRows] = await pool.execute(
    `SELECT pv.variant_id, pv.stock_qty, p.is_active, p.name
     FROM product_variants pv
     JOIN products p ON p.product_id = pv.product_id
     WHERE pv.variant_id = ?`,
    [variantId]
  );

  const variant = variantRows[0];
  if (!variant || !variant.is_active) throw new AppError("Selected product variant not found.", 404);
  if (variant.stock_qty <= 0) throw new AppError(`${variant.name} is currently out of stock.`, 400);

  const [existingRows] = await pool.execute(
    "SELECT cart_item_id, quantity FROM cart_items WHERE user_id = ? AND variant_id = ?",
    [req.user.userId, variantId]
  );
  const currentQty = existingRows[0]?.quantity || 0;
  const nextQty = currentQty + quantity;

  if (nextQty > variant.stock_qty) {
    throw new AppError(
      `Only ${variant.stock_qty} unit(s) available in stock for this variant.`,
      400
    );
  }

  await pool.execute(
    `INSERT INTO cart_items (user_id, variant_id, quantity)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE quantity = ?`,
    [req.user.userId, variantId, quantity, Math.min(99, nextQty)]
  );

  const cart = await loadUserCartPayload(req.user.userId);
  res.status(201).json({ ok: true, ...cart });
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const cartItemId = Number.parseInt(req.params.cartItemId, 10);
  const quantity = Number.parseInt(req.body.quantity, 10);

  if (!Number.isInteger(cartItemId)) throw new AppError("Invalid cartItemId.", 400);
  if (!Number.isInteger(quantity)) throw new AppError("Quantity must be an integer.", 400);

  const [rows] = await pool.execute(
    `SELECT ci.cart_item_id, pv.stock_qty
     FROM cart_items ci
     JOIN product_variants pv ON pv.variant_id = ci.variant_id
     WHERE ci.cart_item_id = ? AND ci.user_id = ?`,
    [cartItemId, req.user.userId]
  );
  if (!rows[0]) throw new AppError("Cart item not found.", 404);

  if (quantity <= 0) {
    await pool.execute("DELETE FROM cart_items WHERE cart_item_id = ? AND user_id = ?", [
      cartItemId,
      req.user.userId,
    ]);
  } else {
    if (quantity > 99) throw new AppError("Maximum 99 units per line item.", 400);
    if (quantity > rows[0].stock_qty) {
      throw new AppError(`Only ${rows[0].stock_qty} unit(s) available in stock.`, 400);
    }
    await pool.execute("UPDATE cart_items SET quantity = ? WHERE cart_item_id = ? AND user_id = ?", [
      quantity,
      cartItemId,
      req.user.userId,
    ]);
  }

  const cart = await loadUserCartPayload(req.user.userId);
  res.json({ ok: true, ...cart });
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const cartItemId = Number.parseInt(req.params.cartItemId, 10);
  if (!Number.isInteger(cartItemId)) throw new AppError("Invalid cartItemId.", 400);

  const [delRes] = await pool.execute(
    "DELETE FROM cart_items WHERE cart_item_id = ? AND user_id = ?",
    [cartItemId, req.user.userId]
  );
  if (delRes.affectedRows === 0) throw new AppError("Cart item not found.", 404);

  const cart = await loadUserCartPayload(req.user.userId);
  res.json({ ok: true, ...cart });
});

export const clearCart = asyncHandler(async (req, res) => {
  await pool.execute("DELETE FROM cart_items WHERE user_id = ?", [req.user.userId]);
  const cart = await loadUserCartPayload(req.user.userId);
  res.json({ ok: true, ...cart });
});
