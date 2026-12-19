// src/modules/crop/crop.controller.ts
import type { Request, Response, NextFunction } from "express";
import * as cropService from "./crop.service.js";
import { sendSuccess } from "../../common/ApiResponse.js";

export async function createCropHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const crop = await cropService.createCrop(req.body, req.file);
    return sendSuccess(res, { crop }, "Crop created successfully", 201);
  } catch (err) {
    next(err);
  }
}

export async function listCropsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await cropService.listCrops(req.query as any);
    return sendSuccess(res, result, "Crops fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function getCropHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const crop = await cropService.getCropById(req.params.id);
    return sendSuccess(res, { crop }, "Crop fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function updateCropHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const crop = await cropService.updateCrop(
      req.params.id,
      req.body,
      req.file,
    );
    return sendSuccess(res, { crop }, "Crop updated successfully");
  } catch (err) {
    next(err);
  }
}

export async function toggleCropStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const crop = await cropService.toggleCropStatus(
      req.params.id,
      req.body.isActive,
    );
    return sendSuccess(res, { crop }, "Crop status updated successfully");
  } catch (err) {
    next(err);
  }
}

export async function deleteCropHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await cropService.deleteCrop(req.params.id);
    return sendSuccess(res, null, "Crop deleted successfully");
  } catch (err) {
    next(err);
  }
}
