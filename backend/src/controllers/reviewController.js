import { pool } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";

export const listProductReviews = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.params.productId || req.params.id, 10);
  if (!Number.isInteger(productId)) throw new AppError("Invalid product ID.", 400);

  const [reviews] = await pool.execute(
    `SELECT r.review_id, r.product_id, r.user_id, u.username, u.full_name,
            r.rating, r.title, r.comment, r.created_at
     FROM reviews r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.product_id = ?
     ORDER BY r.created_at DESC`,
    [productId]
  );

  res.json({ ok: true, reviews });
});

export const createReview = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.params.productId || req.params.id || req.body.productId, 10);
  const rating = Number.parseInt(req.body.rating, 10);
  const title = String(req.body.title || "").trim().slice(0, 100);
  const comment = String(req.body.comment || "").trim();

  if (!Number.isInteger(productId)) throw new AppError("Valid productId is required.", 400);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError("Rating must be an integer between 1 and 5.", 400);
  }
  if (comment.length < 4 || comment.length > 600) {
    throw new AppError("Review comment must be between 4 and 600 characters.", 400);
  }

  const [prodRows] = await pool.execute("SELECT product_id FROM products WHERE product_id = ?", [
    productId,
  ]);
  if (!prodRows[0]) throw new AppError("Product not found.", 404);

  const [existing] = await pool.execute(
    "SELECT review_id FROM reviews WHERE user_id = ? AND product_id = ?",
    [req.user.userId, productId]
  );
  if (existing[0]) {
    throw new AppError("You have already reviewed this product.", 409);
  }

  // Must have a DELIVERED order containing this product
  const [deliveredRows] = await pool.execute(
    `SELECT o.order_id
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.order_id
     WHERE o.user_id = ?
       AND o.order_status = 'DELIVERED'
       AND oi.product_id = ?
     ORDER BY o.placed_at DESC
     LIMIT 1`,
    [req.user.userId, productId]
  );

  if (!deliveredRows[0]) {
    throw new AppError(
      "Only customers with a DELIVERED order containing this product can submit a review.",
      403
    );
  }

  const [insertRes] = await pool.execute(
    `INSERT INTO reviews (user_id, product_id, order_id, rating, title, comment)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [req.user.userId, productId, deliveredRows[0].order_id, rating, title || null, comment]
  );

  const [rows] = await pool.execute(
    `SELECT r.review_id, r.product_id, r.user_id, u.username, u.full_name,
            r.rating, r.title, r.comment, r.created_at
     FROM reviews r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.review_id = ?`,
    [insertRes.insertId]
  );

  res.status(201).json({ ok: true, review: rows[0] });
});
