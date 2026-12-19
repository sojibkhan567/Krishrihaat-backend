// src/middlewares/requireRole.ts
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "./requireAuth.js";

export type Role = "buyer" | "operator" | "admin";

export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = req.user as
      | (AuthedRequest["user"] & { role?: Role; isVerified?: boolean })
      | undefined;

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "Not authenticated" });
    }

    if (!user.role || !roles.includes(user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Forbidden: insufficient role" });
    }

    // Extra gate: an operator must also be admin-verified before
    // touching any operator-only route (posting/managing batches, etc.)
    if (user.role === "operator" && !user.isVerified) {
      return res
        .status(403)
        .json({ success: false, message: "Operator account not verified yet" });
    }

    next();
  };
}
