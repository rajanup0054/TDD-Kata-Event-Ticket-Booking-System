import { sign, SignOptions } from "jsonwebtoken";
import { TokenClaims, TokenService } from "../../application/ports/tokenService";

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  issue({ userId, role }: TokenClaims): string {
    return sign({ role }, this.secret, {
      algorithm: "HS256",
      subject: userId,
      // Newer typings narrow expiresIn to a template-literal type; the value
      // comes from configuration, so a cast is the honest boundary.
      expiresIn: this.expiresIn as SignOptions["expiresIn"],
    });
  }
}