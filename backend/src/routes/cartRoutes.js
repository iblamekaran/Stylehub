import { Router } from "express";
import {
  addToCart,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../controllers/cartController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

router.get("/", getCart);
router.post("/", addToCart);
router.post("/items", addToCart);
router.patch("/:cartItemId", updateCartItem);
router.put("/:cartItemId", updateCartItem);
router.delete("/:cartItemId", removeCartItem);
router.delete("/", clearCart);

export default router;
