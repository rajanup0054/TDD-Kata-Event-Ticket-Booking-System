import type { AuthResult } from "../types";

// What is persisted between visits: the token and the public user profile.
export type Session = AuthResult;

export interface SessionStore {
  load(): Session | null;
  save(session: Session): void;
  clear(): void;
}