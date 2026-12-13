import type { EventDetails } from "../api/apiClient";
import { fromInputDateTime, toInputDateTime } from "../lib/inputDateTime";
import { parseWholeNumber } from "../lib/parseWholeNumber";
import type { EventCategory, EventItem } from "../types";

// Every field is the raw text of a form control.
export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** The value of <input type="datetime-local">. */
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: string;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const ok = <T>(value: T): Parsed<T> => ({ ok: true, value });
const fail = (message: string): Parsed<never> => ({ ok: false, message });

export const EMPTY_EVENT_FORM: EventFormValues = {
  code: "",
  name: "",
  venue: "",
  category: "concert",
  startsAt: "",
  ticketPrice: "",
  seatsAvailable: "",
};

// The edit form has no seat count, because seats change only through
// Add seats and bookings.
export function toFormValues(event: EventItem): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toInputDateTime(event.startsAt),
    ticketPrice: String(event.ticketPrice),
    seatsAvailable: "",
  };
}

function parsePrice(text: string): Parsed<number> {
  const trimmed = text.trim();
  const price = trimmed === "" ? NaN : Number(trimmed);
  return Number.isFinite(price) && price >= 0
    ? ok(price)
    : fail("Enter the ticket price as a number, 0 or more.");
}

export function parseSeats(text: string): Parsed<number> {
  const seats = parseWholeNumber(text, 0);
  return seats === null ? fail("Enter the seats as a whole number, 0 or more.") : ok(seats);
}

// Only what cannot be sent at all (a number that is not one, a date that does
// not exist) is checked here. Text rules stay with the server, whose message
// is shown in the form.
export function parseEventDetails(values: EventFormValues): Parsed<EventDetails> {
  const price = parsePrice(values.ticketPrice);
  if (!price.ok) return price;
  const startsAt = fromInputDateTime(values.startsAt);
  if (startsAt === "") return fail("Choose a date and time for the event.");

  return ok({
    code: values.code.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category,
    startsAt,
    ticketPrice: price.value,
  });
}