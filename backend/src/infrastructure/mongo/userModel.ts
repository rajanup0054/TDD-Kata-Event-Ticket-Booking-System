import { model, Schema } from "mongoose";
import { UserRole } from "../../domain/user";

export interface UserDocument {
  email: string;
  passwordHash: string;
  role: UserRole;
}

const userSchema = new Schema<UserDocument>({
  // The unique index is what makes registration race-safe.
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["user", "admin"], required: true },
});

export const UserModel = model<UserDocument>("User", userSchema);