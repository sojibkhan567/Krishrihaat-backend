// src/modules/batch/batch.controller.ts
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import * as batchService from "./batch.service.js";
//import { getBatchOrders } from "../order/order.service.js";

export async function createBatchHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const batch = await batchService.createBatch(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        farmName: user.farmName,
      },
      req.body,
      req.file,
    );
    return sendSuccess(res, { batch }, "Batch created successfully", 201);
  } catch (err) {
    next(err);
  }
}

export async function listBatchesHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const result = await batchService.listBatches(req.query as any, user?.id);
    return sendSuccess(res, result, "Batches fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function getBatchHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const batch = await batchService.getBatchById(req.params.id);
    return sendSuccess(res, { batch }, "Batch fetched successfully");
  } catch (err) {
    next(err);
  }
}

export async function updateBatchHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const batch = await batchService.updateBatch(
      req.params.id,
      user.id,
      req.body,
      req.file,
    );
    return sendSuccess(res, { batch }, "Batch updated successfully");
  } catch (err) {
    next(err);
  }
}

export async function deleteBatchHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    await batchService.deleteBatch(req.params.id, user.id);
    return sendSuccess(res, null, "Batch deleted successfully");
  } catch (err) {
    next(err);
  }
}

export async function markDispatchedHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const batch = await batchService.markDispatched(req.params.id, user.id);
    return sendSuccess(res, { batch }, "Batch marked as dispatched");
  } catch (err) {
    next(err);
  }
}

export async function markDeliveredHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const batch = await batchService.markDelivered(req.params.id, user.id);
    return sendSuccess(res, { batch }, "Batch marked as delivered");
  } catch (err) {
    next(err);
  }
}

export async function cancelBatchHandler(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user as any;
    const batch = await batchService.cancelBatch(req.params.id, user.id);
    return sendSuccess(res, { batch }, "Batch cancelled");
  } catch (err) {
    next(err);
  }
}

// export async function getBatchOrdersHandler(
//   req: AuthedRequest,
//   res: Response,
//   next: NextFunction,
// ) {
//   try {
//     const user = req.user as any;
//     const summary = await batchService.getBatchOrdersSummary(
//       req.params.id,
//       user.id,
//     );
//     const items = await getBatchOrders(req.params.id, user.id);
//     return sendSuccess(
//       res,
//       { summary, items },
//       "Batch orders fetched successfully",
//     );
//   } catch (err) {
//     next(err);
//   }
// }
