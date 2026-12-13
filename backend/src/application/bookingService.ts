import { Booking, BookingStatus, NewBooking } from "../domain/booking";
import { assertCancellable } from "../domain/cancellation";
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventNotFoundError,
  InsufficientSeatsError,
} from "../domain/errors";
import { Event } from "../domain/event";
import { assertEventNotStarted, hasEventStarted } from "../domain/eventTiming";
import { calculateTotalPrice } from "../domain/pricing";
import { validateTicketCount } from "../domain/ticketCount";
import { BookingRepository } from "./ports/bookingRepository";
import { Clock } from "./ports/clock";
import { EventRepository } from "./ports/eventRepository";

export interface BookingSummary {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancellable: boolean;
  /** Null when the event was deleted, which is only possible once the booking is cancelled. */
  event: Event | null;
}

function toSummary(booking: Booking, event: Event | null, now: Date): BookingSummary {
  const cancellable =
    event !== null && booking.status === "confirmed" && !hasEventStarted(event.startsAt, now);
  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancellable,
    event,
  };
}

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  async book(userId: string, eventId: string, requestedTickets: unknown): Promise<Booking> {
    const now = this.clock.now();
    const event = await this.requireEvent(eventId);
    assertEventNotStarted(event.startsAt, now);
    // This read can be stale; it only rejects obvious failures early. The
    // atomic reservation below is what actually prevents overselling.
    const tickets = validateTicketCount(requestedTickets, event.seatsAvailable);

    const reserved = await this.events.reserveSeats(eventId, tickets);
    if (!reserved) {
      throw new InsufficientSeatsError();
    }

    return this.saveOrReleaseSeats({
      userId,
      eventId,
      tickets,
      totalPrice: calculateTotalPrice(reserved.ticketPrice, tickets),
      bookedAt: now,
      status: "confirmed",
    });
  }

  async listForUser(userId: string): Promise<BookingSummary[]> {
    const bookings = await this.bookings.findByUser(userId);
    const eventIds = [...new Set(bookings.map((booking) => booking.eventId))];
    const events = await this.events.findByIds(eventIds);
    const eventsById = new Map(events.map((event) => [event.id, event]));
    const now = this.clock.now();

    return bookings.map((booking) => toSummary(booking, eventsById.get(booking.eventId) ?? null, now));
  }

  async cancel(requesterId: string, bookingId: string): Promise<Booking> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) {
      throw new BookingNotFoundError();
    }
    const event = await this.requireEvent(booking.eventId);
    assertCancellable({
      booking,
      requesterId,
      eventStart: event.startsAt,
      now: this.clock.now(),
    });

    // Only the request that actually flips the status returns the seats, so
    // two simultaneous cancellations cannot return them twice.
    const cancelled = await this.bookings.markCancelled(booking.id);
    if (!cancelled) {
      throw new BookingAlreadyCancelledError();
    }
    await this.events.releaseSeats(cancelled.eventId, cancelled.tickets);
    return cancelled;
  }

  private async saveOrReleaseSeats(newBooking: NewBooking): Promise<Booking> {
    try {
      return await this.bookings.create(newBooking);
    } catch (error) {
      await this.events.releaseSeats(newBooking.eventId, newBooking.tickets);
      throw error;
    }
  }

  private async requireEvent(eventId: string): Promise<Event> {
    const event = await this.events.findById(eventId);
    if (!event) {
      throw new EventNotFoundError();
    }
    return event;
  }
}