import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import cropRoutes from "../modules/crop/crop.routes.js";
import batchRoutes from "../modules/batch/batch.routes.js";
import paymentRoutes from "../modules/payment/payment.routes.js";
import orderRoutes from "../modules/order/order.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/crops", cropRoutes);
router.use("/batches", batchRoutes);
router.use("/payments", paymentRoutes);
router.use("/orders", orderRoutes);
// future: router.use("/crops", cropRoutes); router.use("/batches", batchRoutes); ...

export default router;
