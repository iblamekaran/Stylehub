import { Router } from "express";
import {
  checkPincodeServiceability,
  subscribeNewsletter,
} from "../controllers/newsletterController.js";

const router = Router();

router.post("/newsletter/subscribe", subscribeNewsletter);
router.get("/locations/:pincode", checkPincodeServiceability);

export default router;
