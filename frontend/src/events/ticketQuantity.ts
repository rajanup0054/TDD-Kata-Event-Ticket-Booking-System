import { parseWholeNumber } from "../lib/parseWholeNumber";
import { pluralize } from "../lib/pluralize";

export type TicketCheck = { ok: true; tickets: number } | { ok: false; message: string };

export function parseTicketCount(text: string): number | null {
  return parseWholeNumber(text, 1);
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