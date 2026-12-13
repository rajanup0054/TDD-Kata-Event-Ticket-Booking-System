import { TokenClaims } from "./tokenService";

export interface TokenVerifier {
  /** Returns null for any token that is malformed, expired or not signed by us. */
  verify(token: string): TokenClaims | null;
}