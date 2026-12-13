import { Booking, NewBooking } from "../../domain/booking";

export interface BookingRepository {
  create(newBooking: NewBooking): Promise<Booking>;
  /** Null when the id matches nothing, including malformed ids. */
  findById(id: string): Promise<Booking | null>;
  /** Newest first. */
  findByUser(userId: string): Promise<Booking[]>;
  /** Atomically flips confirmed to cancelled. Null when missing or not confirmed, so exactly one caller wins a race. */
  markCancelled(id: string): Promise<Booking | null>;
  hasConfirmedForEvent(eventId: string): Promise<boolean>;
}