import { UserRepository } from "../../application/ports/userRepository";
import { NewUser, User } from "../../domain/user";

export class MongoUserRepository implements UserRepository {
  async create(newUser: NewUser): Promise<User> {
    throw new Error("Not implemented");
  }

  async findByEmail(email: string): Promise<User | null> {
    throw new Error("Not implemented");
  }
}