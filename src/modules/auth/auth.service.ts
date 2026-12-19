// src/modules/auth/auth.service.ts
import { isAPIError } from "better-auth/api";
import { auth } from "../../lib/auth.js";
import { ApiError } from "../../common/ApiError.js";
import type { RegisterInput, LoginInput } from "./auth.validation.js";

export async function registerUser(input: RegisterInput) {
  try {
    const { headers, response } = await auth.api.signUpEmail({
      returnHeaders: true,
      body: {
        name: input.name,
        email: input.email,
        password: input.password,
        role: input.role,
        phone: input.phone,
        farmName: input.farmName,
        district: input.district,
      },
    });
    return { headers, user: response.user };
  } catch (err) {
    if (isAPIError(err)) {
      throw new ApiError(err.statusCode ?? 400, err.message);
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput) {
  try {
    const { headers, response } = await auth.api.signInEmail({
      returnHeaders: true,
      body: { email: input.email, password: input.password },
    });
    return { headers, user: response.user };
  } catch (err) {
    if (isAPIError(err)) {
      throw new ApiError(err.statusCode ?? 401, err.message);
    }
    throw err;
  }
}
