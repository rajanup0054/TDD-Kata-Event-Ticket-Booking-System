import type { EventDto } from "../types";

export type Availability = "available" | "sold-out" | "started";

export function getAvailability(
  event: Pick<EventDto, "startsAt" | "seatsAvailable">,
  now: Date,
): Availability {
  throw new Error("Not implemented");
}