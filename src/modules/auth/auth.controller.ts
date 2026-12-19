// src/modules/auth/auth.controller.ts
import type { Request, Response, NextFunction } from "express";
import type { AuthedRequest } from "../../middlewares/requireAuth.js";
import { sendSuccess } from "../../common/ApiResponse.js";
import { registerUser, loginUser } from "./auth.service.js";

function forwardCookies(res: Response, headers: Headers) {
  const setCookie = headers.getSetCookie();
  setCookie.forEach((cookie) => res.append("Set-Cookie", cookie));
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { headers, user } = await registerUser(req.body);
    forwardCookies(res, headers);
    return sendSuccess(res, { user }, "Registered successfully", 201);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { headers, user } = await loginUser(req.body);
    forwardCookies(res, headers);
    return sendSuccess(res, { user }, "Logged in successfully");
  } catch (err) {
    next(err);
  }
}

export function getMe(req: AuthedRequest, res: Response) {
  return sendSuccess(res, { user: req.user }, "Current session user");
}
