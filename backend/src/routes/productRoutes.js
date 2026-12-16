import { Router } from "express";
import {
  createProduct,
  deleteProduct,
  getFilterMetadata,
  getProductDetail,
  listProducts,
  updateProduct,
} from "../controllers/productController.js";
import { createReview, listProductReviews } from "../controllers/reviewController.js";
import { optionalAuth, requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/filters", getFilterMetadata);
router.get("/", optionalAuth, listProducts);
router.get("/:idOrSlug", optionalAuth, getProductDetail);
router.get("/:productId/reviews", listProductReviews);
router.post("/:productId/reviews", requireAuth, createReview);

router.post("/", requireAuth, requireAdmin, createProduct);
router.put("/:id", requireAuth, requireAdmin, updateProduct);
router.delete("/:id", requireAuth, requireAdmin, deleteProduct);

export default router;
