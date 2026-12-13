export type UserRole = "user" | "admin";

export function isUserRole(value: unknown): value is UserRole {
  return value === "user" || value === "admin";
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export type NewUser = Omit<User, "id">;