// src/middlewares/requireAuth.ts
import type { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { auth } from "../lib/auth.js";
import { env } from "../config/env.js";

const JWKS = createRemoteJWKSet(new URL(`${env.authUrl}/api/auth/jwks`));

export interface AuthedRequest extends Request {
  user?: typeof auth.$Infer.Session.user;
  session?: typeof auth.$Infer.Session.session;
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  // 1) Try the cookie-based session first (covers server actions, SSR, same-origin calls)
  const sessionResult = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (sessionResult?.user) {
    req.user = sessionResult.user;
    req.session = sessionResult.session;
    return next();
  }

  // 2) Fall back to the short-lived JWT sent by api-client.ts
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const { payload } = await jwtVerify(authHeader.slice(7), JWKS, {
        issuer: env.authUrl,
        audience: env.frontendUrl,
      });
      req.user = payload as any; // carries id, email, role, isVerified (from definePayload)
      return next();
    } catch {
      // fall through to 401 below
    }
  }

  return res.status(401).json({ success: false, message: "Not authenticated" });
}
