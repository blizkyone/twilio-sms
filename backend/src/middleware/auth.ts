import { Request, ResponseToolkit } from "@hapi/hapi";
import * as jose from "jose";

const CLERK_ISSUER = Deno.env.get("CLERK_ISSUER");

export async function verifyClerkToken(token: string): Promise<boolean> {
  if (!CLERK_ISSUER) {
    // Auth disabled - allow all requests
    return true;
  }

  try {
    const JWKS = jose.createRemoteJWKSet(
      new URL(`${CLERK_ISSUER}/.well-known/jwks.json`),
    );

    await jose.jwtVerify(token, JWKS, {
      issuer: CLERK_ISSUER,
    });

    return true;
  } catch (error) {
    console.error("Token verification failed:", error);
    return false;
  }
}

export const authMiddleware = async (request: Request, h: ResponseToolkit) => {
  // Only protect API routes
  if (!request.path.startsWith("/api")) {
    return h.continue;
  }

  // Skip auth if Clerk is not configured
  if (!CLERK_ISSUER) {
    console.log("⚠️ Auth disabled - CLERK_ISSUER not set");
    return h.continue;
  }

  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return h
      .response({ error: "Unauthorized - No token provided" })
      .code(401)
      .takeover();
  }

  const token = authHeader.substring(7);
  const isValid = await verifyClerkToken(token);

  if (!isValid) {
    return h
      .response({ error: "Unauthorized - Invalid token" })
      .code(401)
      .takeover();
  }

  return h.continue;
};
