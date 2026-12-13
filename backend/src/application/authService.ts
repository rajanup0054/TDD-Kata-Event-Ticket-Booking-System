import { normalizeEmail } from "../domain/email";
import { InvalidCredentialsError } from "../domain/errors";
import { User, UserRole } from "../domain/user";
import { PasswordHasher } from "./ports/passwordHasher";
import { TokenService } from "./ports/tokenService";
import { UserRepository } from "./ports/userRepository";

export interface Credentials {
  email: string;
  password: string;
}

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function toPublicUser({ id, email, role }: User): PublicUser {
  return { id, email, role };
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  // Only email and password are read, so a client-supplied role can never
  // reach the repository. Every self-registered account is a plain user.
  async register({ email, password }: Credentials): Promise<AuthResult> {
    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.users.create({
      email: normalizeEmail(email),
      passwordHash,
      role: "user",
    });
    return this.startSession(user);
  }

  async login({ email, password }: Credentials): Promise<AuthResult> {
    const user = await this.users.findByEmail(normalizeEmail(email));
    const passwordMatches = user && (await this.passwordHasher.verify(password, user.passwordHash));
    if (!user || !passwordMatches) {
      // One error for both cases, so the API does not reveal which emails exist.
      throw new InvalidCredentialsError();
    }
    return this.startSession(user);
  }

  private startSession(user: User): AuthResult {
    return {
      token: this.tokens.issue({ userId: user.id, role: user.role }),
      user: toPublicUser(user),
    };
  }
}