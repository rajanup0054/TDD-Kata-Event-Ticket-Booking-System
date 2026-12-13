import { HydratedDocument } from "mongoose";
import { UserRepository } from "../../application/ports/userRepository";
import { EmailAlreadyRegisteredError } from "../../domain/errors";
import { NewUser, User } from "../../domain/user";
import { isDuplicateKeyError } from "./duplicateKey";
import { UserDocument, UserModel } from "./userModel";

function toUser(document: HydratedDocument<UserDocument>): User {
  return {
    id: document._id.toString(),
    email: document.email,
    passwordHash: document.passwordHash,
    role: document.role,
  };
}

export class MongoUserRepository implements UserRepository {
  async create(newUser: NewUser): Promise<User> {
    try {
      return toUser(await UserModel.create(newUser));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    const document = await UserModel.findOne({ email }).exec();
    return document ? toUser(document) : null;
  }
}