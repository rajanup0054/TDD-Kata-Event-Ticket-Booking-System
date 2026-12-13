import { pluralize } from "../lib/pluralize";

export type TicketCheck = { ok: true; tickets: number } | { ok: false; message: string };

// Null for anything that is not a whole number of at least 1.
export function parseTicketCount(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") {
    return null;
  }
  const value = Number(trimmed);
  return Number.isInteger(value) && value >= 1 ? value : null;
}

// Mirrors the backend's rules so mistakes get an instant message; the server
// stays the authority.
export function checkTicketCount(text: string, seatsAvailable: number): TicketCheck {
  const tickets = parseTicketCount(text);
  if (tickets === null) {
    return { ok: false, message: "Enter a whole number of tickets, at least 1." };
  }
  if (tickets > seatsAvailable) {
    return { ok: false, message: `Only ${pluralize(seatsAvailable, "seat")} left. Choose fewer tickets.` };
  }
  return { ok: true, tickets };
}