import { useState } from "react";
import { getErrorMessage } from "../api/getErrorMessage";

export interface Submission {
  error: string | null;
  busy: boolean;
  /** For messages from checks that run before anything is sent. */
  setError(message: string | null): void;
  /** Runs the action; a rejection becomes `error` instead of propagating. */
  submit(action: () => Promise<void>): Promise<void>;
}

export function useSubmission(): Submission {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(action: () => Promise<void>): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, setError, submit };
}