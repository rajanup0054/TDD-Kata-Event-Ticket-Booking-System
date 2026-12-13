import { type FormEvent, useState } from "react";
import type { Credentials } from "../api/apiClient";
import { getErrorMessage } from "../api/getErrorMessage";
import { ErrorAlert } from "../components/Feedback";
import { TextField } from "../components/TextField";

// Mirrors the backend's registration rule; the server stays the authority.
const MIN_PASSWORD_LENGTH = 8;

export interface CredentialsFormProps {
  submitLabel: string;
  /** True when the user is choosing a password rather than entering one. */
  newPassword?: boolean;
  onSubmit(credentials: Credentials): Promise<void>;
}

export function CredentialsForm({ submitLabel, newPassword = false, onSubmit }: CredentialsFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({ email, password });
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete={newPassword ? "new-password" : "current-password"}
        minLength={newPassword ? MIN_PASSWORD_LENGTH : undefined}
        hint={newPassword ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && <ErrorAlert message={error} />}
      <button type="submit" className="btn-primary w-full" disabled={submitting}>
        {submitLabel}
      </button>
    </form>
  );
}