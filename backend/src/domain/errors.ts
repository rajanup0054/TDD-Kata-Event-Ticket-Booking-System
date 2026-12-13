export abstract class DomainError extends Error {
  protected constructor(readonly code: string, message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidTicketCountError extends DomainError {
  constructor() {
    super("INVALID_TICKET_COUNT", "Tickets must be a whole number of at least 1.");
  }
}

export class InsufficientSeatsError extends DomainError {
  constructor() {
    super("INSUFFICIENT_SEATS", "Not enough seats are available.");
  }
}

export class EventAlreadyStartedError extends DomainError {
  constructor() {
    super("EVENT_ALREADY_STARTED", "The event has already started.");
  }
}

export class NotBookingOwnerError extends DomainError {
  constructor() {
    super("NOT_BOOKING_OWNER", "Only the owner of a booking can cancel it.");
  }
}

export class BookingAlreadyCancelledError extends DomainError {
  constructor() {
    super("BOOKING_ALREADY_CANCELLED", "The booking is already cancelled.");
  }
}

export class CancellationWindowClosedError extends DomainError {
  constructor() {
    super("CANCELLATION_WINDOW_CLOSED", "A booking cannot be cancelled once the event has started.");
  }
}