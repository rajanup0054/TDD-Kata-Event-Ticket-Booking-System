import { Clock } from "../../src/application/ports/clock";

export type EventCategory = "concert" | "conference" | "sports" | "theatre";

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type CreatedEvent = EventInput & { id: string };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
let sequence = 0;

// Every call gets a fresh code, because event codes must be unique.
export function buildEventInput(clock: Clock, overrides: Partial<EventInput> = {}): EventInput {
  const n = ++sequence;
  return {
    code: `EVT-${n}`,
    name: `Event ${n}`,
    venue: "Main Hall",
    category: "concert",
    startsAt: new Date(clock.now().getTime() + WEEK_MS).toISOString(),
    ticketPrice: 25,
    seatsAvailable: 100,
    ...overrides,
  };
}