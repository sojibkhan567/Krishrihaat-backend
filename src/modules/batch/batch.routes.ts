// src/modules/batch/batch.routes.ts
import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { attachUserIfPresent } from "../../middlewares/attachUserIfPresent.js";
import { validate } from "../../middlewares/validate.js";
import { upload } from "../../middlewares/upload.js";
import {
  createBatchSchema,
  updateBatchSchema,
  batchQuerySchema,
} from "./batch.validation.js";
import {
  createBatchHandler,
  listBatchesHandler,
  getBatchHandler,
  updateBatchHandler,
  deleteBatchHandler,
  markDispatchedHandler,
  markDeliveredHandler,
  cancelBatchHandler,
} from "./batch.controller.js";

const router = Router();

router.get(
  "/",
  attachUserIfPresent,
  validate(batchQuerySchema, "query"),
  listBatchesHandler,
);
router.get("/:id", getBatchHandler);

router.post(
  "/",
  requireAuth,
  requireRole("operator"),
  upload.single("image"),
  validate(createBatchSchema),
  createBatchHandler,
);
router.patch(
  "/:id",
  requireAuth,
  requireRole("operator"),
  upload.single("image"),
  validate(updateBatchSchema),
  updateBatchHandler,
);
router.delete("/:id", requireAuth, requireRole("operator"), deleteBatchHandler);

router.patch(
  "/:id/dispatch",
  requireAuth,
  requireRole("operator"),
  markDispatchedHandler,
);
router.patch(
  "/:id/deliver",
  requireAuth,
  requireRole("operator"),
  markDeliveredHandler,
);
router.patch(
  "/:id/cancel",
  requireAuth,
  requireRole("operator"),
  cancelBatchHandler,
);

// router.get(
//   "/:id/orders",
//   requireAuth,
//   requireRole("operator"),
//   getBatchOrdersHandler,
// );

export default router;
