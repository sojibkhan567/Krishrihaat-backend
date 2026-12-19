import type { Request, Response, NextFunction } from "express";
import { MulterError } from "multer";
import { ApiError } from "../common/ApiError.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    return res
      .status(err.statusCode)
      .json({ success: false, message: err.message, details: err.details });
  }

  if (err instanceof MulterError) {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err instanceof Error && err.message === "Only image files are allowed") {
    return res.status(400).json({ success: false, message: err.message });
  }

  console.error(err);
  return res
    .status(500)
    .json({ success: false, message: "Internal server error" });
}
