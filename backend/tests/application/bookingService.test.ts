import { BookingService } from "../../src/application/bookingService";
import { BookingRepository } from "../../src/application/ports/bookingRepository";
import { EventRepository } from "../../src/application/ports/eventRepository";
import { BookingAlreadyCancelledError, InsufficientSeatsError } from "../../src/domain/errors";
import { Event } from "../../src/domain/event";
import { aBooking, fromNow } from "../helpers/builders";
import { FakeClock } from "../helpers/fakeClock";
import { captureRejection } from "../helpers/expectDomainError";

const DAY_MS = 24 * 60 * 60 * 1000;

const anEvent: Event = {
  id: "event-1",
  code: "EVT-1",
  name: "Gig",
  venue: "Hall",
  category: "concert",
  startsAt: fromNow(DAY_MS),
  ticketPrice: 10,
  seatsAvailable: 5,
};

describe("BookingService seat handling", () => {
  let events: jest.Mocked<EventRepository>;
  let bookings: jest.Mocked<BookingRepository>;
  let service: BookingService;

  beforeEach(() => {
    events = {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      addSeats: jest.fn(),
      findById: jest.fn().mockResolvedValue(anEvent),
      findByIds: jest.fn(),
      reserveSeats: jest.fn(),
      releaseSeats: jest.fn().mockResolvedValue(undefined),
      findUpcoming: jest.fn(),
    };
    bookings = {
      create: jest.fn(),
      findById: jest.fn(),
      findByUser: jest.fn(),
      markCancelled: jest.fn(),
      hasConfirmedForEvent: jest.fn(),
    };
    service = new BookingService(bookings, events, new FakeClock());
  });

  it("gives the seats back and rethrows the original error when saving the booking fails", async () => {
    const failure = new Error("database unavailable");
    events.reserveSeats.mockResolvedValue(anEvent);
    bookings.create.mockRejectedValue(failure);

    const thrown = await captureRejection(() => service.book("user-1", anEvent.id, 2));

    expect(thrown).toBe(failure);
    expect(events.releaseSeats).toHaveBeenCalledWith(anEvent.id, 2);
  });

  it("neither saves nor releases anything when another request took the seats first", async () => {
    events.reserveSeats.mockResolvedValue(null);

    const thrown = await captureRejection(() => service.book("user-1", anEvent.id, 2));

    expect(thrown).toBeInstanceOf(InsufficientSeatsError);
    expect(bookings.create).not.toHaveBeenCalled();
    expect(events.releaseSeats).not.toHaveBeenCalled();
  });

  it("does not return seats when another request cancelled the booking first", async () => {
    bookings.findById.mockResolvedValue(aBooking({ userId: "user-1", eventId: anEvent.id }));
    bookings.markCancelled.mockResolvedValue(null);

    const thrown = await captureRejection(() => service.cancel("user-1", "booking-1"));

    expect(thrown).toBeInstanceOf(BookingAlreadyCancelledError);
    expect(events.releaseSeats).not.toHaveBeenCalled();
  });
});