import { PasswordHasher } from "../../application/ports/passwordHasher";

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly cost: number) {}

  async hash(plainPassword: string): Promise<string> {
    throw new Error("Not implemented");
  }

  async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    throw new Error("Not implemented");
  }
}