import type { Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import type { AuthedRequest } from "./requireAuth.js";

export async function attachUserIfPresent(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  try {
    const result = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (result?.user) {
      req.user = result.user;
      req.session = result.session;
    }
  } catch {
    // stay anonymous
  }
  next();
}
