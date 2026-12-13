import { assertCancellable, CancellationRequest } from "../../src/domain/cancellation";
import {
  BookingAlreadyCancelledError,
  CancellationWindowClosedError,
  NotBookingOwnerError,
} from "../../src/domain/errors";
import { expectDomainError } from "../helpers/expectDomainError";
import { NOW, aBooking, fromNow } from "../helpers/builders";

const HOUR_MS = 60 * 60 * 1000;
const OWNER_ID = "user-1";
const STRANGER_ID = "user-2";

function aCancellation(overrides: Partial<CancellationRequest> = {}): CancellationRequest {
  return {
    booking: aBooking({ userId: OWNER_ID, status: "confirmed" }),
    requesterId: OWNER_ID,
    eventStart: fromNow(HOUR_MS),
    now: NOW,
    ...overrides,
  };
}

describe("assertCancellable", () => {
  it("allows the owner to cancel a confirmed booking before the event starts", () => {
    expect(() => assertCancellable(aCancellation())).not.toThrow();
  });

  it("allows cancelling one millisecond before the event starts", () => {
    expect(() => assertCancellable(aCancellation({ eventStart: fromNow(1) }))).not.toThrow();
  });

  it("rejects a requester who does not own the booking", () => {
    expectDomainError(
      () => assertCancellable(aCancellation({ requesterId: STRANGER_ID })),
      NotBookingOwnerError,
      "NOT_BOOKING_OWNER",
    );
  });

  it("rejects a booking that is already cancelled", () => {
    const booking = aBooking({ userId: OWNER_ID, status: "cancelled" });
    expectDomainError(
      () => assertCancellable(aCancellation({ booking })),
      BookingAlreadyCancelledError,
      "BOOKING_ALREADY_CANCELLED",
    );
  });

  it("rejects cancelling exactly when the event starts", () => {
    expectDomainError(
      () => assertCancellable(aCancellation({ eventStart: new Date(NOW.getTime()) })),
      CancellationWindowClosedError,
      "CANCELLATION_WINDOW_CLOSED",
    );
  });

  it("rejects cancelling after the event has started", () => {
    expectDomainError(
      () => assertCancellable(aCancellation({ eventStart: fromNow(-HOUR_MS) })),
      CancellationWindowClosedError,
      "CANCELLATION_WINDOW_CLOSED",
    );
  });

  describe("when several rules are broken at once", () => {
    // Ownership is checked first so that a stranger learns nothing about
    // someone else's booking.
    it("reports a non-owner before a cancelled booking", () => {
      const booking = aBooking({ userId: OWNER_ID, status: "cancelled" });
      expectDomainError(
        () => assertCancellable(aCancellation({ booking, requesterId: STRANGER_ID })),
        NotBookingOwnerError,
        "NOT_BOOKING_OWNER",
      );
    });

    it("reports a non-owner before a started event", () => {
      expectDomainError(
        () =>
          assertCancellable(
            aCancellation({ requesterId: STRANGER_ID, eventStart: fromNow(-HOUR_MS) }),
          ),
        NotBookingOwnerError,
        "NOT_BOOKING_OWNER",
      );
    });

    it("reports a cancelled booking before a started event", () => {
      const booking = aBooking({ userId: OWNER_ID, status: "cancelled" });
      expectDomainError(
        () => assertCancellable(aCancellation({ booking, eventStart: fromNow(-HOUR_MS) })),
        BookingAlreadyCancelledError,
        "BOOKING_ALREADY_CANCELLED",
      );
    });
  });
});