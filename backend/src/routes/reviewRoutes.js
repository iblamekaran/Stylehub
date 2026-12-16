import { Router } from "express";
import { createReview, listProductReviews } from "../controllers/reviewController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/product/:productId", listProductReviews);
router.post("/", requireAuth, createReview);

export default router;
