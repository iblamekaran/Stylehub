import { pool } from "../config/db.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";
import { slugify } from "../utils/validators.js";

export const listCategories = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT c.category_id, c.name, c.slug, c.description, c.image_url, c.display_order,
            COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.category_id
     GROUP BY c.category_id, c.name, c.slug, c.description, c.image_url, c.display_order
     ORDER BY c.display_order ASC, c.name ASC`
  );

  res.json({ ok: true, categories: rows });
});

export const createCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const description = String(req.body.description || "").trim();
  const imageUrl = String(req.body.image_url || "/images/p1-1.jpg").trim();
  const displayOrder = Number.parseInt(req.body.display_order, 10) || 0;

  if (name.length < 2 || name.length > 60) {
    throw new AppError("Category name must be between 2 and 60 characters.", 400);
  }
  const slug = slugify(req.body.slug || name);
  if (!slug) throw new AppError("Invalid category slug.", 400);

  const [result] = await pool.execute(
    `INSERT INTO categories (name, slug, description, image_url, display_order)
     VALUES (?, ?, ?, ?, ?)`,
    [name, slug, description || null, imageUrl || null, displayOrder]
  );

  const [rows] = await pool.execute("SELECT * FROM categories WHERE category_id = ?", [result.insertId]);
  res.status(201).json({ ok: true, category: rows[0] });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const categoryId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(categoryId)) throw new AppError("Invalid category ID.", 400);

  const [existingRows] = await pool.execute("SELECT * FROM categories WHERE category_id = ?", [categoryId]);
  if (!existingRows[0]) throw new AppError("Category not found.", 404);
  const current = existingRows[0];

  const name = req.body.name !== undefined ? String(req.body.name).trim() : current.name;
  const slug = req.body.slug !== undefined ? slugify(req.body.slug) : slugify(name);
  const description =
    req.body.description !== undefined ? String(req.body.description).trim() : current.description;
  const imageUrl = req.body.image_url !== undefined ? String(req.body.image_url).trim() : current.image_url;
  const displayOrder =
    req.body.display_order !== undefined
      ? Number.parseInt(req.body.display_order, 10) || 0
      : current.display_order;

  if (name.length < 2 || name.length > 60) {
    throw new AppError("Category name must be between 2 and 60 characters.", 400);
  }

  await pool.execute(
    `UPDATE categories
     SET name = ?, slug = ?, description = ?, image_url = ?, display_order = ?
     WHERE category_id = ?`,
    [name, slug, description, imageUrl, displayOrder, categoryId]
  );

  const [rows] = await pool.execute("SELECT * FROM categories WHERE category_id = ?", [categoryId]);
  res.json({ ok: true, category: rows[0] });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const categoryId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(categoryId)) throw new AppError("Invalid category ID.", 400);

  const [resDel] = await pool.execute("DELETE FROM categories WHERE category_id = ?", [categoryId]);
  if (resDel.affectedRows === 0) throw new AppError("Category not found.", 404);
  res.json({ ok: true, message: "Category deleted." });
});
