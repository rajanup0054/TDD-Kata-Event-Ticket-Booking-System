import type { Session, SessionStore } from "../auth/sessionStore";

export function createMemorySessionStore(initial: Session | null = null): SessionStore {
  let current = initial;
  return {
    load: () => current,
    save(session) {
      current = session;
    },
    clear() {
      current = null;
    },
  };
}