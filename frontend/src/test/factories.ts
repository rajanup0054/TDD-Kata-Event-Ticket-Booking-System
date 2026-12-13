import type { AuthResult, Booking, BookingReceipt, EventItem, EventSummary, User } from "../types";

let sequence = 0;
const next = (): number => ++sequence;

export function aUser(overrides: Partial<User> = {}): User {
  const n = next();
  return { id: `user-${n}`, email: `user${n}@example.com`, role: "user", ...overrides };
}

export function anAdmin(overrides: Partial<User> = {}): User {
  return aUser({ role: "admin", ...overrides });
}

export function aSession(overrides: Partial<AuthResult> = {}): AuthResult {
  return { token: `token-${next()}`, user: aUser(), ...overrides };
}

export function anEvent(overrides: Partial<EventItem> = {}): EventItem {
  const n = next();
  return {
    id: `event-${n}`,
    code: `EVT-${n}`,
    name: `Event ${n}`,
    venue: "Main Hall",
    category: "concert",
    startsAt: "2030-06-20T18:00:00.000Z",
    ticketPrice: 25,
    seatsAvailable: 100,
    ...overrides,
  };
}

export function toEventSummary(event: EventItem): EventSummary {
  const { id, code, name, venue, category, startsAt, ticketPrice } = event;
  return { id, code, name, venue, category, startsAt, ticketPrice };
}

export function aBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: `booking-${next()}`,
    tickets: 2,
    totalPrice: 50,
    bookedAt: "2030-06-01T10:00:00.000Z",
    status: "confirmed",
    cancellable: true,
    event: toEventSummary(anEvent()),
    ...overrides,
  };
}

// What POST /events/:id/book returns.
export function aReceipt(overrides: Partial<BookingReceipt> = {}): BookingReceipt {
  return {
    id: `booking-${next()}`,
    userId: "user-1",
    eventId: "event-1",
    tickets: 2,
    totalPrice: 50,
    bookedAt: "2030-06-01T10:00:00.000Z",
    status: "confirmed",
    ...overrides,
  };
}