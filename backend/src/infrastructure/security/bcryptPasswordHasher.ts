import { compare as bcryptCompare, hash as bcryptHash } from "bcryptjs";
import { PasswordHasher } from "../../application/ports/passwordHasher";

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly cost: number) {}

  hash(plainPassword: string): Promise<string> {
    return bcryptHash(plainPassword, this.cost);
  }

  verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    return bcryptCompare(plainPassword, passwordHash);
  }
}