import { TokenClaims, TokenService } from "../../src/application/ports/tokenService";

export class FakeTokenService implements TokenService {
  issue({ userId, role }: TokenClaims): string {
    return `token:${userId}:${role}`;
  }
}