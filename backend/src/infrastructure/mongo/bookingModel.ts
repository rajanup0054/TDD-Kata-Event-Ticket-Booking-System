import { model, Schema, Types } from "mongoose";
import { BookingStatus } from "../../domain/booking";

export interface BookingDocument {
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

const bookingSchema = new Schema<BookingDocument>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
  tickets: { type: Number, required: true, min: 1 },
  totalPrice: { type: Number, required: true, min: 0 },
  bookedAt: { type: Date, required: true },
  status: { type: String, enum: ["confirmed", "cancelled"], required: true },
});

// "My bookings" and the delete-event check are the two hot queries.
bookingSchema.index({ userId: 1, bookedAt: -1 });
bookingSchema.index({ eventId: 1, status: 1 });

export const BookingModel = model<BookingDocument>("Booking", bookingSchema);