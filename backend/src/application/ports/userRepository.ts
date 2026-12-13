import { NewUser, User } from "../../domain/user";

export interface UserRepository {
  /** Throws EmailAlreadyRegisteredError when the email is taken. */
  create(newUser: NewUser): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
}