import type { AuthResult } from "../types";

// What is persisted between visits: the token and the public user profile.
export type Session = AuthResult;

export interface SessionStore {
  load(): Session | null;
  save(session: Session): void;
  clear(): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Stored text is untrusted: another script or an older version of the app
// may have written anything under our key.
export function isSession(value: unknown): value is Session {
  if (!isRecord(value) || typeof value.token !== "string" || value.token === "" || !isRecord(value.user)) {
    return false;
  }
  const { id, email, role } = value.user;
  return typeof id === "string" && typeof email === "string" && (role === "user" || role === "admin");
}