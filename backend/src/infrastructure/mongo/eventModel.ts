import { model, Schema } from "mongoose";
import { EVENT_CATEGORIES, EventCategory } from "../../domain/event";

export interface EventDocument {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

const eventSchema = new Schema<EventDocument>({
  // The unique index is what makes code uniqueness race-safe.
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  venue: { type: String, required: true },
  category: { type: String, enum: [...EVENT_CATEGORIES], required: true },
  startsAt: { type: Date, required: true },
  ticketPrice: { type: Number, required: true, min: 0 },
  seatsAvailable: { type: Number, required: true, min: 0 },
});

// Listing and search always filter and sort by start time.
eventSchema.index({ startsAt: 1 });

export const EventModel = model<EventDocument>("Event", eventSchema);