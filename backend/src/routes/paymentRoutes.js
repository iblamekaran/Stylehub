import { Router } from "express";
import { simulatePayment } from "../controllers/paymentController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/simulate", requireAuth, simulatePayment);

export default router;
