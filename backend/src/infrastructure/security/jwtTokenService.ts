import { TokenClaims, TokenService } from "../../application/ports/tokenService";

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  issue(claims: TokenClaims): string {
    throw new Error("Not implemented");
  }
}