import { Router } from "express";
import {
  deleteReviewAdmin,
  getDashboardStats,
  getInventory,
  listAllOrders,
  listReviewsAdmin,
  listTransactionsAdmin,
  listUsersAdmin,
  updateOrderStatus,
  updateVariantStock,
} from "../controllers/adminController.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "../controllers/categoryController.js";
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from "../controllers/productController.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();

// Every admin route requires valid JWT AND role === 'admin'
router.use(requireAuth, requireAdmin);

router.get("/dashboard", getDashboardStats);
router.get("/orders", listAllOrders);
router.patch("/orders/:id/status", updateOrderStatus);
router.get("/inventory", getInventory);
router.patch("/inventory/:variantId", updateVariantStock);
router.get("/users", listUsersAdmin);
router.get("/transactions", listTransactionsAdmin);
router.get("/reviews", listReviewsAdmin);
router.delete("/reviews/:id", deleteReviewAdmin);

router.get("/categories", listCategories);
router.post("/categories", createCategory);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);

router.post("/products", createProduct);
router.put("/products/:id", updateProduct);
router.delete("/products/:id", deleteProduct);

export default router;
