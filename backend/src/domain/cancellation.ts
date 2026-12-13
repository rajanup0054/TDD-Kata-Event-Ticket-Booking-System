import { Booking } from "./booking";
import {
  BookingAlreadyCancelledError,
  CancellationWindowClosedError,
  NotBookingOwnerError,
} from "./errors";
import { hasEventStarted } from "./eventTiming";

export interface CancellationRequest {
  booking: Pick<Booking, "userId" | "status">;
  requesterId: string;
  eventStart: Date;
  now: Date;
}

// Ownership is checked first so a stranger learns nothing about someone
// else's booking.
export function assertCancellable({
  booking,
  requesterId,
  eventStart,
  now,
}: CancellationRequest): void {
  if (booking.userId !== requesterId) {
    throw new NotBookingOwnerError();
  }
  if (booking.status === "cancelled") {
    throw new BookingAlreadyCancelledError();
  }
  if (hasEventStarted(eventStart, now)) {
    throw new CancellationWindowClosedError();
  }
}