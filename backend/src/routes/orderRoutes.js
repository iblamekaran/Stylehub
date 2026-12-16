import { Router } from "express";
import {
  cancelMyOrder,
  createOrder,
  getOrderDetail,
  listMyOrders,
} from "../controllers/orderController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

router.post("/", createOrder);
router.get("/", listMyOrders);
router.get("/:id", getOrderDetail);
router.post("/:id/cancel", cancelMyOrder);
router.patch("/:id/cancel", cancelMyOrder);

export default router;
