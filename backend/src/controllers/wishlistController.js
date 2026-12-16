import { pool, withTransaction } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";

async function loadWishlist(userId) {
  const [rows] = await pool.execute(
    `SELECT
       wi.wishlist_item_id,
       wi.added_at,
       v.*
     FROM wishlists w
     JOIN wishlist_items wi ON wi.wishlist_id = w.wishlist_id
     JOIN vw_catalog_products v ON v.product_id = wi.product_id
     WHERE w.user_id = ? AND v.is_active = 1
     ORDER BY wi.added_at DESC`,
    [userId]
  );

  return rows.map((r) => ({
    wishlistItemId: r.wishlist_item_id,
    addedAt: r.added_at,
    productId: r.product_id,
    sku: r.sku,
    slug: r.slug,
    name: r.name,
    subtitle: r.subtitle || "",
    categoryName: r.category_name,
    fabricName: r.fabric_name,
    fitName: r.fit_name,
    gender: r.gender,
    mrpPrice: Number(r.mrp_price),
    discountPercent: Number(r.discount_percent),
    sellingPrice: Number(r.selling_price),
    badge: r.badge || null,
    avgRating: Number(r.avg_rating || 0),
    reviewCount: Number(r.review_count || 0),
    totalStock: Number(r.total_stock || 0),
    primaryImage: r.primary_image || "/images/p1-1.jpg",
  }));
}

export const getWishlist = asyncHandler(async (req, res) => {
  const items = await loadWishlist(req.user.userId);
  res.json({ ok: true, items });
});

export const addToWishlist = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.body.productId, 10);
  if (!Number.isInteger(productId)) throw new AppError("Valid productId is required.", 400);

  await withTransaction(async (conn) => {
    const [prod] = await conn.execute(
      "SELECT product_id FROM products WHERE product_id = ? AND is_active = 1",
      [productId]
    );
    if (!prod[0]) throw new AppError("Product not found.", 404);

    await conn.execute("INSERT IGNORE INTO wishlists (user_id) VALUES (?)", [req.user.userId]);
    const [wl] = await conn.execute("SELECT wishlist_id FROM wishlists WHERE user_id = ?", [
      req.user.userId,
    ]);
    await conn.execute(
      "INSERT IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)",
      [wl[0].wishlist_id, productId]
    );
  });

  const items = await loadWishlist(req.user.userId);
  res.status(201).json({ ok: true, items });
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.params.productId, 10);
  if (!Number.isInteger(productId)) throw new AppError("Invalid productId.", 400);

  await pool.execute(
    `DELETE wi FROM wishlist_items wi
     JOIN wishlists w ON w.wishlist_id = wi.wishlist_id
     WHERE w.user_id = ? AND wi.product_id = ?`,
    [req.user.userId, productId]
  );

  const items = await loadWishlist(req.user.userId);
  res.json({ ok: true, items });
});
