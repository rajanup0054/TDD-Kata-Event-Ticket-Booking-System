type Listener = () => void;

const listeners = new Set<Listener>();

// The API layer reports an expired session through this signal instead of
// importing React state, so the client stays free of UI code.
export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifySessionExpired(): void {
  // A copy, so a listener that unsubscribes while being notified is safe.
  [...listeners].forEach((listener) => listener());
}