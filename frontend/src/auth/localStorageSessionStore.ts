import { createMemorySessionStore } from "./memorySessionStore";
import { isSession, type Session, type SessionStore } from "./sessionStore";

export const SESSION_STORAGE_KEY = "event-tickets.session";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function readStoredSession(storage: StorageLike): Session | null {
  const text = storage.getItem(SESSION_STORAGE_KEY);
  if (text === null) {
    return null;
  }
  const parsed: unknown = JSON.parse(text);
  return isSession(parsed) ? parsed : null;
}

// Storage can be missing, blocked (private mode, cookie settings) or full.
// None of that may crash the app: the worst outcome is being signed out.
function ignoringFailure(action: () => void): void {
  try {
    action();
  } catch {
    // intentionally ignored, see above
  }
}

// The in-memory copy is what the app reads, so a visit keeps working even
// when persisting fails. Storage only carries the session across reloads.
export function createLocalStorageSessionStore(
  getStorage: () => StorageLike = () => window.localStorage,
): SessionStore {
  const current = createMemorySessionStore();
  let hasLoaded = false;

  function loadOnce(): void {
    if (hasLoaded) {
      return;
    }
    hasLoaded = true;
    ignoringFailure(() => {
      const stored = readStoredSession(getStorage());
      if (stored) {
        current.save(stored);
      }
    });
  }

  return {
    load() {
      loadOnce();
      return current.load();
    },
    save(session) {
      hasLoaded = true;
      current.save(session);
      ignoringFailure(() => getStorage().setItem(SESSION_STORAGE_KEY, JSON.stringify(session)));
    },
    clear() {
      hasLoaded = true;
      current.clear();
      ignoringFailure(() => getStorage().removeItem(SESSION_STORAGE_KEY));
    },
  };
}