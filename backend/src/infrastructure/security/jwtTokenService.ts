import { JwtPayload, sign, SignOptions, verify } from "jsonwebtoken";
import { TokenClaims, TokenService } from "../../application/ports/tokenService";
import { TokenVerifier } from "../../application/ports/tokenVerifier";
import { isUserRole } from "../../domain/user";

const ALGORITHM = "HS256";

function toClaims(payload: string | JwtPayload): TokenClaims | null {
  if (typeof payload === "string") {
    return null;
  }
  const { sub, role } = payload;
  return typeof sub === "string" && isUserRole(role) ? { userId: sub, role } : null;
}

export class JwtTokenService implements TokenService, TokenVerifier {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  issue({ userId, role }: TokenClaims): string {
    return sign({ role }, this.secret, {
      algorithm: ALGORITHM,
      subject: userId,
      // Newer typings narrow expiresIn to a template-literal type; the value
      // comes from configuration, so a cast is the honest boundary.
      expiresIn: this.expiresIn as SignOptions["expiresIn"],
    });
  }

  verify(token: string): TokenClaims | null {
    try {
      // Pinning the algorithm rejects "alg: none" and algorithm-confusion tokens.
      return toClaims(verify(token, this.secret, { algorithms: [ALGORITHM] }));
    } catch {
      return null;
    }
  }
}