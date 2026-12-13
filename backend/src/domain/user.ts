export type UserRole = "user" | "admin";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export type NewUser = Omit<User, "id">;