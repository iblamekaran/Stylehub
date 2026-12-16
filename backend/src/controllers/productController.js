import { pool, withTransaction } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { slugify } from "../utils/validators.js";

function mapProductRow(row, images = [], variants = []) {
  return {
    productId: row.product_id,
    sku: row.sku,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle || "",
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    fabricId: row.fabric_id,
    fabricName: row.fabric_name,
    fabricComposition: row.fabric_composition,
    careInstructions: row.care_instructions,
    fitId: row.fit_id,
    fitName: row.fit_name,
    gender: row.gender,
    mrpPrice: Number(row.mrp_price),
    discountPercent: Number(row.discount_percent),
    sellingPrice: Number(row.selling_price),
    badge: row.badge || null,
    isNewArrival: Boolean(row.is_new_arrival),
    isTrending: Boolean(row.is_trending),
    isBestseller: Boolean(row.is_bestseller),
    isActive: Boolean(row.is_active),
    avgRating: Number(row.avg_rating || 0),
    reviewCount: Number(row.review_count || 0),
    totalStock: Number(row.total_stock || 0),
    primaryImage: row.primary_image || images[0]?.image_url || "/images/p1-1.jpg",
    images,
    variants,
    createdAt: row.created_at,
  };
}

async function attachImagesAndVariants(productRows) {
  if (productRows.length === 0) return [];
  const ids = productRows.map((p) => p.product_id);
  const placeholders = ids.map(() => "?").join(",");

  const [imageRows] = await pool.execute(
    `SELECT image_id, product_id, image_url, alt_text, is_primary, sort_order
     FROM product_images
     WHERE product_id IN (${placeholders})
     ORDER BY is_primary DESC, sort_order ASC`,
    ids
  );

  const [variantRows] = await pool.execute(
    `SELECT variant_id, product_id, variant_sku, size, color, color_hex, swatch_image_url, stock_qty
     FROM product_variants
     WHERE product_id IN (${placeholders})
     ORDER BY FIELD(size, 'XS', 'S', 'M', 'L', 'XL', 'XXL'), color ASC`,
    ids
  );

  const imgMap = new Map();
  for (const img of imageRows) {
    if (!imgMap.has(img.product_id)) imgMap.set(img.product_id, []);
    imgMap.get(img.product_id).push(img);
  }

  const varMap = new Map();
  for (const v of variantRows) {
    if (!varMap.has(v.product_id)) varMap.set(v.product_id, []);
    varMap.get(v.product_id).push(v);
  }

  return productRows.map((row) =>
    mapProductRow(row, imgMap.get(row.product_id) || [], varMap.get(row.product_id) || [])
  );
}

export const getFilterMetadata = asyncHandler(async (_req, res) => {
  const [categories] = await pool.execute(
    "SELECT category_id, name, slug, image_url FROM categories ORDER BY display_order ASC"
  );
  const [fabrics] = await pool.execute(
    "SELECT fabric_id, fabric_name, composition FROM product_fabric ORDER BY fabric_name ASC"
  );
  const [fits] = await pool.execute(
    "SELECT fit_id, fit_name, description FROM fit_style ORDER BY fit_name ASC"
  );
  const [bounds] = await pool.execute(
    `SELECT COALESCE(MIN(selling_price), 0) AS min_price,
            COALESCE(MAX(selling_price), 10000) AS max_price
     FROM vw_catalog_products
     WHERE is_active = 1`
  );

  res.json({
    ok: true,
    filters: {
      categories,
      fabrics,
      fits,
      genders: ["Men", "Women", "Unisex"],
      priceRange: bounds[0],
    },
  });
});

export const listProducts = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim();
  const category = String(req.query.category || "").trim();
  const gender = String(req.query.gender || "").trim();
  const fabric = String(req.query.fabric || "").trim();
  const fit = String(req.query.fit || "").trim();
  const section = String(req.query.section || "").trim().toLowerCase();
  const sort = String(req.query.sort || "featured").trim().toLowerCase();
  const includeInactive = req.query.includeInactive === "true" && req.user?.role === "admin";

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const offset = (page - 1) * limit;

  const whereClauses = [];
  const params = [];

  if (!includeInactive) {
    whereClauses.push("v.is_active = 1");
  }
  if (q) {
    const like = `%${q}%`;
    whereClauses.push(
      "(v.name LIKE ? OR v.subtitle LIKE ? OR v.description LIKE ? OR v.category_name LIKE ? OR v.fabric_name LIKE ?)"
    );
    params.push(like, like, like, like, like);
  }
  if (category && category.toLowerCase() !== "all") {
    if (/^\d+$/.test(category)) {
      whereClauses.push("v.category_id = ?");
      params.push(Number(category));
    } else {
      whereClauses.push("(v.category_slug = ? OR LOWER(v.category_name) = LOWER(?))");
      params.push(category, category);
    }
  }
  if (gender && ["Men", "Women", "Unisex"].includes(gender)) {
    whereClauses.push("v.gender = ?");
    params.push(gender);
  }
  if (fabric) {
    if (/^\d+$/.test(fabric)) {
      whereClauses.push("v.fabric_id = ?");
      params.push(Number(fabric));
    } else {
      whereClauses.push("LOWER(v.fabric_name) = LOWER(?)");
      params.push(fabric);
    }
  }
  if (fit) {
    if (/^\d+$/.test(fit)) {
      whereClauses.push("v.fit_id = ?");
      params.push(Number(fit));
    } else {
      whereClauses.push("LOWER(v.fit_name) = LOWER(?)");
      params.push(fit);
    }
  }
  if (req.query.minPrice !== undefined && req.query.minPrice !== "") {
    const minP = Number(req.query.minPrice);
    if (Number.isFinite(minP)) {
      whereClauses.push("v.selling_price >= ?");
      params.push(minP);
    }
  }
  if (req.query.maxPrice !== undefined && req.query.maxPrice !== "") {
    const maxP = Number(req.query.maxPrice);
    if (Number.isFinite(maxP)) {
      whereClauses.push("v.selling_price <= ?");
      params.push(maxP);
    }
  }
  if (section === "new") whereClauses.push("v.is_new_arrival = 1");
  else if (section === "trending") whereClauses.push("v.is_trending = 1");
  else if (section === "bestseller") whereClauses.push("v.is_bestseller = 1");

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";

  let orderSql = "ORDER BY v.is_bestseller DESC, v.is_new_arrival DESC, v.product_id ASC";
  if (sort === "price_asc") orderSql = "ORDER BY v.selling_price ASC, v.product_id ASC";
  else if (sort === "price_desc") orderSql = "ORDER BY v.selling_price DESC, v.product_id ASC";
  else if (sort === "newest") orderSql = "ORDER BY v.is_new_arrival DESC, v.created_at DESC, v.product_id DESC";
  else if (sort === "rating") orderSql = "ORDER BY v.avg_rating DESC, v.review_count DESC";

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM vw_catalog_products v ${whereSql}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT v.* FROM vw_catalog_products v ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const products = await attachImagesAndVariants(rows);

  res.json({
    ok: true,
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getProductDetail = asyncHandler(async (req, res) => {
  const param = String(req.params.idOrSlug || "").trim();
  const isNumeric = /^\d+$/.test(param);

  const [rows] = await pool.execute(
    `SELECT * FROM vw_catalog_products
     WHERE ${isNumeric ? "product_id = ?" : "(slug = ? OR sku = ?)"}
     LIMIT 1`,
    isNumeric ? [Number(param)] : [param, param]
  );

  if (!rows[0]) throw new AppError("Product not found.", 404);
  const [product] = await attachImagesAndVariants(rows);

  const [reviews] = await pool.execute(
    `SELECT r.review_id, r.product_id, r.user_id, u.username, u.full_name,
            r.rating, r.title, r.comment, r.created_at
     FROM reviews r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.product_id = ?
     ORDER BY r.created_at DESC`,
    [product.productId]
  );

  let canReview = false;
  if (req.user) {
    const [eligRows] = await pool.execute(
      "SELECT fn_can_user_review(?, ?) AS eligible",
      [req.user.userId, product.productId]
    );
    canReview = Boolean(eligRows[0]?.eligible);
  }

  const [relatedRows] = await pool.execute(
    `SELECT * FROM vw_catalog_products
     WHERE is_active = 1 AND product_id <> ?
       AND (category_id = ? OR gender = ?)
     ORDER BY (category_id = ?) DESC, is_bestseller DESC, product_id ASC
     LIMIT 4`,
    [product.productId, product.categoryId, product.gender, product.categoryId]
  );
  const relatedProducts = await attachImagesAndVariants(relatedRows);

  res.json({
    ok: true,
    product: {
      ...product,
      reviews,
      canReview,
    },
    relatedProducts,
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const {
    sku,
    name,
    subtitle = "",
    description,
    categoryId,
    fabricId,
    fitId,
    gender = "Unisex",
    price,
    discountPercent = 0,
    badge = null,
    isNewArrival = false,
    isTrending = false,
    isBestseller = false,
    images = [],
    variants = [],
  } = req.body;

  if (!name || String(name).trim().length < 2) {
    throw new AppError("Product name is required.", 400);
  }
  if (!description || String(description).trim().length < 10) {
    throw new AppError("Product description must be at least 10 characters.", 400);
  }
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice) || numPrice <= 0) {
    throw new AppError("Price must be greater than 0.", 400);
  }
  const numDiscount = Number(discountPercent || 0);
  if (!Number.isInteger(numDiscount) || numDiscount < 0 || numDiscount > 90) {
    throw new AppError("Discount percent must be an integer between 0 and 90.", 400);
  }
  if (!["Men", "Women", "Unisex"].includes(gender)) {
    throw new AppError("Invalid gender selection.", 400);
  }
  if (!Array.isArray(variants) || variants.length === 0) {
    throw new AppError("Provide at least one size/color variant with stock quantity.", 400);
  }

  const cleanName = String(name).trim();
  const cleanSku = String(sku || `SH-${Date.now().toString().slice(-5)}`).trim().toUpperCase();
  const cleanSlug = `${slugify(cleanName)}-${cleanSku.toLowerCase()}`;

  const createdProductId = await withTransaction(async (conn) => {
    const [resProd] = await conn.execute(
      `INSERT INTO products (
        sku, slug, name, subtitle, description,
        category_id, fabric_id, fit_id, gender,
        price, discount_percent, badge,
        is_new_arrival, is_trending, is_bestseller, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        cleanSku,
        cleanSlug,
        cleanName,
        String(subtitle).trim(),
        String(description).trim(),
        Number(categoryId),
        Number(fabricId),
        Number(fitId),
        gender,
        numPrice,
        numDiscount,
        badge || null,
        isNewArrival ? 1 : 0,
        isTrending ? 1 : 0,
        isBestseller ? 1 : 0,
      ]
    );
    const productId = resProd.insertId;

    const imgList = Array.isArray(images) && images.length > 0 ? images : ["/images/p1-1.jpg"];
    for (let i = 0; i < imgList.length; i += 1) {
      const url = typeof imgList[i] === "string" ? imgList[i] : imgList[i]?.image_url;
      if (!url) continue;
      await conn.execute(
        `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [productId, url.trim(), cleanName, i === 0 ? 1 : 0, i + 1]
      );
    }

    for (const v of variants) {
      const size = String(v.size || "M").toUpperCase();
      const color = String(v.color || "DEFAULT").toUpperCase();
      const stockQty = Number.parseInt(v.stock_qty ?? v.stockQty ?? 0, 10);
      if (!["XS", "S", "M", "L", "XL", "XXL"].includes(size)) {
        throw new AppError(`Invalid variant size: ${size}`, 400);
      }
      if (!Number.isInteger(stockQty) || stockQty < 0) {
        throw new AppError("Stock quantity must be >= 0.", 400);
      }
      const varSku = `${cleanSku}-${size}-${color.replace(/[^A-Z0-9]/g, "")}`;
      await conn.execute(
        `INSERT INTO product_variants (product_id, variant_sku, size, color, color_hex, swatch_image_url, stock_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          productId,
          varSku,
          size,
          color,
          v.color_hex || v.colorHex || "#22201b",
          v.swatch_image_url || imgList[0] || "/images/p1-1.jpg",
          stockQty,
        ]
      );
    }

    return productId;
  });

  const [rows] = await pool.execute("SELECT * FROM vw_catalog_products WHERE product_id = ?", [
    createdProductId,
  ]);
  const [product] = await attachImagesAndVariants(rows);
  res.status(201).json({ ok: true, product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(productId)) throw new AppError("Invalid product ID.", 400);

  const [existingRows] = await pool.execute("SELECT * FROM products WHERE product_id = ?", [productId]);
  if (!existingRows[0]) throw new AppError("Product not found.", 404);
  const curr = existingRows[0];

  const name = req.body.name !== undefined ? String(req.body.name).trim() : curr.name;
  const subtitle = req.body.subtitle !== undefined ? String(req.body.subtitle).trim() : curr.subtitle;
  const description =
    req.body.description !== undefined ? String(req.body.description).trim() : curr.description;
  const categoryId = req.body.categoryId !== undefined ? Number(req.body.categoryId) : curr.category_id;
  const fabricId = req.body.fabricId !== undefined ? Number(req.body.fabricId) : curr.fabric_id;
  const fitId = req.body.fitId !== undefined ? Number(req.body.fitId) : curr.fit_id;
  const gender = req.body.gender !== undefined ? req.body.gender : curr.gender;
  const price = req.body.price !== undefined ? Number(req.body.price) : Number(curr.price);
  const discountPercent =
    req.body.discountPercent !== undefined ? Number(req.body.discountPercent) : curr.discount_percent;
  const badge = req.body.badge !== undefined ? req.body.badge : curr.badge;
  const isNewArrival =
    req.body.isNewArrival !== undefined ? (req.body.isNewArrival ? 1 : 0) : curr.is_new_arrival;
  const isTrending =
    req.body.isTrending !== undefined ? (req.body.isTrending ? 1 : 0) : curr.is_trending;
  const isBestseller =
    req.body.isBestseller !== undefined ? (req.body.isBestseller ? 1 : 0) : curr.is_bestseller;
  const isActive =
    req.body.isActive !== undefined ? (req.body.isActive ? 1 : 0) : curr.is_active;

  if (!Number.isFinite(price) || price <= 0) throw new AppError("Price must be > 0.", 400);
  if (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 90) {
    throw new AppError("Discount percent must be between 0 and 90.", 400);
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE products
       SET name = ?, subtitle = ?, description = ?, category_id = ?, fabric_id = ?, fit_id = ?,
           gender = ?, price = ?, discount_percent = ?, badge = ?,
           is_new_arrival = ?, is_trending = ?, is_bestseller = ?, is_active = ?
       WHERE product_id = ?`,
      [
        name,
        subtitle,
        description,
        categoryId,
        fabricId,
        fitId,
        gender,
        price,
        discountPercent,
        badge || null,
        isNewArrival,
        isTrending,
        isBestseller,
        isActive,
        productId,
      ]
    );

    if (Array.isArray(req.body.images) && req.body.images.length > 0) {
      await conn.execute("DELETE FROM product_images WHERE product_id = ?", [productId]);
      for (let i = 0; i < req.body.images.length; i += 1) {
        const url =
          typeof req.body.images[i] === "string"
            ? req.body.images[i]
            : req.body.images[i]?.image_url;
        if (!url) continue;
        await conn.execute(
          `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [productId, url.trim(), name, i === 0 ? 1 : 0, i + 1]
        );
      }
    }

    if (Array.isArray(req.body.variants)) {
      for (const v of req.body.variants) {
        const size = String(v.size || "M").toUpperCase();
        const color = String(v.color || "DEFAULT").toUpperCase();
        const stockQty = Number.parseInt(v.stock_qty ?? v.stockQty ?? 0, 10);
        if (stockQty < 0) throw new AppError("Stock quantity must be >= 0.", 400);

        if (v.variant_id || v.variantId) {
          await conn.execute(
            `UPDATE product_variants SET stock_qty = ?, color_hex = ? WHERE variant_id = ? AND product_id = ?`,
            [stockQty, v.color_hex || "#22201b", v.variant_id || v.variantId, productId]
          );
        } else {
          const varSku = `${curr.sku}-${size}-${color.replace(/[^A-Z0-9]/g, "")}`;
          await conn.execute(
            `INSERT INTO product_variants (product_id, variant_sku, size, color, color_hex, swatch_image_url, stock_qty)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE stock_qty = VALUES(stock_qty)`,
            [
              productId,
              varSku,
              size,
              color,
              v.color_hex || "#22201b",
              v.swatch_image_url || "/images/p1-1.jpg",
              stockQty,
            ]
          );
        }
      }
    }
  });

  const [rows] = await pool.execute("SELECT * FROM vw_catalog_products WHERE product_id = ?", [productId]);
  const [product] = await attachImagesAndVariants(rows);
  res.json({ ok: true, product });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const productId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(productId)) throw new AppError("Invalid product ID.", 400);

  const [orderCheck] = await pool.execute(
    "SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1",
    [productId]
  );

  if (orderCheck.length > 0) {
    // Preserve historical order_items integrity by archiving (soft delete)
    await pool.execute("UPDATE products SET is_active = FALSE WHERE product_id = ?", [productId]);
    return res.json({
      ok: true,
      archived: true,
      message: "Product is linked to past orders, so it was archived (is_active = false) to protect order history.",
    });
  }

  const [delRes] = await pool.execute("DELETE FROM products WHERE product_id = ?", [productId]);
  if (delRes.affectedRows === 0) throw new AppError("Product not found.", 404);
  res.json({ ok: true, archived: false, message: "Product permanently deleted." });
});
