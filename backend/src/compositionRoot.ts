import { AuthService } from "./application/authService";
import { EventService } from "./application/eventService";
import { Clock } from "./application/ports/clock";
import { PasswordHasher } from "./application/ports/passwordHasher";
import { TokenVerifier } from "./application/ports/tokenVerifier";
import { UserRepository } from "./application/ports/userRepository";
import { MongoEventRepository } from "./infrastructure/mongo/mongoEventRepository";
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
  eventService: EventService;
  tokenVerifier: TokenVerifier;
  users: UserRepository;
  passwordHasher: PasswordHasher;
}

export function createContainer(config: ContainerConfig): Container {
  const users = new MongoUserRepository();
  const events = new MongoEventRepository();
  const passwordHasher = new BcryptPasswordHasher(config.bcryptCost);
  const jwt = new JwtTokenService(config.jwtSecret, config.jwtExpiresIn);

  return {
    authService: new AuthService(users, passwordHasher, jwt),
    eventService: new EventService(events, config.clock),
    tokenVerifier: jwt,
    users,
    passwordHasher,
  };
}