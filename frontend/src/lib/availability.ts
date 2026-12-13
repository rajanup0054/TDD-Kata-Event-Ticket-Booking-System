import type { EventItem } from "../types";

export type Availability = "available" | "sold-out" | "started";

export function getAvailability(
  event: Pick<EventItem, "startsAt" | "seatsAvailable">,
  now: Date,
): Availability {
  // The start instant itself counts as started, like the backend, and
  // started wins over sold out.
  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    return "started";
  }
  return event.seatsAvailable < 1 ? "sold-out" : "available";
}