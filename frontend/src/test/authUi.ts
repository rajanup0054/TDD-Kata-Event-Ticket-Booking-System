import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export const SIGN_IN_HEADING = /^sign in$/i;
export const REGISTER_HEADING = /^create account$/i;
export const EVENTS_HEADING = /^upcoming events$/i;

export const findPageHeading = (name: RegExp) => screen.findByRole("heading", { level: 1, name });

// Queries are scoped to <main>, so header navigation (which may also say
// "Sign in" or "Log out") can never make them ambiguous.
export async function submitCredentials(
  user: UserEvent,
  submitName: RegExp,
  { email, password }: { email: string; password: string },
): Promise<void> {
  const main = within(screen.getByRole("main"));
  await user.type(main.getByLabelText(/^email$/i), email);
  await user.type(main.getByLabelText(/^password$/i), password);
  await user.click(main.getByRole("button", { name: submitName }));
}