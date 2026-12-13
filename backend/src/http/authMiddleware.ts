import { Request, RequestHandler } from "express";
import { TokenClaims } from "../application/ports/tokenService";
import { TokenVerifier } from "../application/ports/tokenVerifier";
import { ForbiddenError, UnauthorizedError } from "../domain/errors";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: TokenClaims;
    }
  }
}

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  const match = authorizationHeader?.match(BEARER_PATTERN);
  return match?.[1] ?? null;
}

export function createAuthenticate(verifier: TokenVerifier): RequestHandler {
  return (req, _res, next) => {
    const token = extractBearerToken(req.header("authorization"));
    const claims = token === null ? null : verifier.verify(token);
    if (!claims) {
      throw new UnauthorizedError();
    }
    req.auth = claims;
    next();
  };
}

// Must run after authenticate. The role comes from the signed token, so
// there is no database lookup per request.
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    throw new UnauthorizedError();
  }
  if (req.auth.role !== "admin") {
    throw new ForbiddenError();
  }
  next();
};

// Handlers behind authenticate use this instead of a non-null assertion.
export function authenticatedClaims(req: Request): TokenClaims {
  if (!req.auth) {
    throw new UnauthorizedError();
  }
  return req.auth;
}