import { UserRepository } from "../../src/application/ports/userRepository";
import { EmailAlreadyRegisteredError } from "../../src/domain/errors";
import { NewUser, User } from "../../src/domain/user";

export class InMemoryUserRepository implements UserRepository {
  private readonly records: User[] = [];

  async create(newUser: NewUser): Promise<User> {
    if (this.records.some((user) => user.email === newUser.email)) {
      throw new EmailAlreadyRegisteredError();
    }
    const user: User = { id: `user-${this.records.length + 1}`, ...newUser };
    this.records.push(user);
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.records.find((user) => user.email === email) ?? null;
  }

  all(): readonly User[] {
    return this.records;
  }

  single(): User {
    const [only] = this.records;
    if (this.records.length !== 1 || !only) {
      throw new Error(`Expected exactly one user, found ${this.records.length}`);
    }
    return only;
  }
}