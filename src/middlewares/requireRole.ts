// src/middlewares/requireRole.ts
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "./requireAuth.js";

export type Role = "buyer" | "operator" | "admin";

function getUser(req: AuthedRequest) {
  return req.user as
    | (AuthedRequest["user"] & { role?: Role; isVerified?: boolean })
    | undefined;
}

/** Strict: blocks unverified operators from write/management routes. */
export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = getUser(req);
    if (!user)
      return res
        .status(401)
        .json({ success: false, message: "Not authenticated" });
    if (!user.role || !roles.includes(user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Forbidden: insufficient role" });
    }
    if (user.role === "operator" && !user.isVerified) {
      return res
        .status(403)
        .json({ success: false, message: "Operator account not verified yet" });
    }
    next();
  };
}

/** Lenient: role check only — used for routes an unverified operator must still reach (e.g. their own overview, to see the verification banner). */
export function requireAnyRole(...roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = getUser(req);
    if (!user)
      return res
        .status(401)
        .json({ success: false, message: "Not authenticated" });
    if (!user.role || !roles.includes(user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Forbidden: insufficient role" });
    }
    next();
  };
}
