import { Booking } from "../../src/domain/booking";

export const NOW = new Date("2030-06-15T18:00:00.000Z");

export function fromNow(offsetMs: number): Date {
  return new Date(NOW.getTime() + offsetMs);
}

export function aBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "booking-1",
    userId: "user-1",
    eventId: "event-1",
    tickets: 2,
    totalPrice: 50,
    bookedAt: new Date("2030-06-01T10:00:00.000Z"),
    status: "confirmed",
    ...overrides,
  };
}