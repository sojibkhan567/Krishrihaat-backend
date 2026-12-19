// src/lib/auth.ts
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins"; // bearer removed
import { db, mongoClient } from "../config/db.js";
import { env } from "../config/env.js";

export const auth = betterAuth({
  secret: env.authSecret,
  baseURL: env.authUrl,
  trustedOrigins: [env.frontendUrl],

  database: mongodbAdapter(db, { client: mongoClient }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "buyer",
        input: true,
      },
      phone: { type: "string", required: false, input: true },
      isVerified: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      farmName: { type: "string", required: false, input: true },
      district: { type: "string", required: false, input: true },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },

  // Cross-origin cookie (Next.js :3000 -> Express :5000) needs these,
  // since we rely purely on the cookie now — no Authorization header fallback.
  advanced: {
    database: { joins: true },
    defaultCookieAttributes: {
      sameSite: env.nodeEnv === "production" ? "none" : "lax",
      secure: env.nodeEnv === "production",
    },
  },

  plugins: [
    jwt({
      jwt: {
        issuer: env.authUrl,
        audience: env.frontendUrl,
        expirationTime: "15m",
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: (user as any).role,
          isVerified: (user as any).isVerified,
        }),
      },
      jwks: {
        keyPairConfig: { alg: "EdDSA" },
      },
    }),
  ],
});

export type Auth = typeof auth;
