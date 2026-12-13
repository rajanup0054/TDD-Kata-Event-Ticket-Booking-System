import { UserRole } from "../domain/user";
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

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register(credentials: Credentials): Promise<AuthResult> {
    throw new Error("Not implemented");
  }

  async login(credentials: Credentials): Promise<AuthResult> {
    throw new Error("Not implemented");
  }
}