// src/modules/crop/crop.routes.ts
import { Router } from "express";
import { requireAuth } from "../../middlewares/requireAuth.js";
import { requireRole } from "../../middlewares/requireRole.js";
import { validate } from "../../middlewares/validate.js";
import { upload } from "../../middlewares/upload.js";
import {
  createCropSchema,
  updateCropSchema,
  cropQuerySchema,
  toggleStatusSchema,
} from "./crop.validation.js";
import {
  createCropHandler,
  listCropsHandler,
  getCropHandler,
  updateCropHandler,
  toggleCropStatusHandler,
  deleteCropHandler,
} from "./crop.controller.js";

const router = Router();

// Public reads — buyers/operators need this list (e.g. choosing a crop when posting a batch)
router.get("/", validate(cropQuerySchema, "query"), listCropsHandler);
router.get("/:id", getCropHandler);

// Admin-only writes
router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  upload.single("image"),
  validate(createCropSchema),
  createCropHandler,
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  upload.single("image"),
  validate(updateCropSchema),
  updateCropHandler,
);

router.patch(
  "/:id/status",
  requireAuth,
  requireRole("admin"),
  validate(toggleStatusSchema),
  toggleCropStatusHandler,
);

router.delete("/:id", requireAuth, requireRole("admin"), deleteCropHandler);

export default router;
