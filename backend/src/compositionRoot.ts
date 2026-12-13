import { AuthService } from "./application/authService";
import { Clock } from "./application/ports/clock";
import { PasswordHasher } from "./application/ports/passwordHasher";
import { UserRepository } from "./application/ports/userRepository";
import { MongoUserRepository } from "./infrastructure/mongo/mongoUserRepository";
import { BcryptPasswordHasher } from "./infrastructure/security/bcryptPasswordHasher";
import { JwtTokenService } from "./infrastructure/security/jwtTokenService";

export interface ContainerConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptCost: number;
  clock: Clock;
}

export interface Container {
  authService: AuthService;
  users: UserRepository;
  passwordHasher: PasswordHasher;
}

export function createContainer(config: ContainerConfig): Container {
  const users = new MongoUserRepository();
  const passwordHasher = new BcryptPasswordHasher(config.bcryptCost);
  const tokenService = new JwtTokenService(config.jwtSecret, config.jwtExpiresIn);
  const authService = new AuthService(users, passwordHasher, tokenService);

  return { authService, users, passwordHasher };
}