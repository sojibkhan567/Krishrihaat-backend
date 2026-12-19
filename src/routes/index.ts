import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import cropRoutes from "../modules/crop/crop.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/crops", cropRoutes);
// future: router.use("/crops", cropRoutes); router.use("/batches", batchRoutes); ...

export default router;
