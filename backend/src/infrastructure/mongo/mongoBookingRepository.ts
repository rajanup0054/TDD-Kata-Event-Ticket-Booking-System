import { HydratedDocument } from "mongoose";
import { BookingRepository } from "../../application/ports/bookingRepository";
import { Booking, NewBooking } from "../../domain/booking";
import { BookingDocument, BookingModel } from "./bookingModel";
import { isObjectId } from "./objectId";

function toBooking(document: HydratedDocument<BookingDocument>): Booking {
  return {
    id: document._id.toString(),
    userId: document.userId.toString(),
    eventId: document.eventId.toString(),
    tickets: document.tickets,
    totalPrice: document.totalPrice,
    bookedAt: document.bookedAt,
    status: document.status,
  };
}

export class MongoBookingRepository implements BookingRepository {
  async create(newBooking: NewBooking): Promise<Booking> {
    return toBooking(await BookingModel.create(newBooking));
  }

  async findById(id: string): Promise<Booking | null> {
    if (!isObjectId(id)) {
      return null;
    }
    const document = await BookingModel.findById(id).exec();
    return document ? toBooking(document) : null;
  }

  async findByUser(userId: string): Promise<Booking[]> {
    if (!isObjectId(userId)) {
      return [];
    }
    // _id breaks ties so bookings made in the same millisecond keep a stable order.
    const documents = await BookingModel.find({ userId })
      .sort({ bookedAt: -1, _id: -1 })
      .exec();
    return documents.map(toBooking);
  }

  async markCancelled(id: string): Promise<Booking | null> {
    if (!isObjectId(id)) {
      return null;
    }
    // The status in the filter is the atomic guard: only one concurrent
    // caller can match a document that is still confirmed.
    const document = await BookingModel.findOneAndUpdate(
      { _id: id, status: "confirmed" },
      { $set: { status: "cancelled" } },
      { new: true },
    ).exec();
    return document ? toBooking(document) : null;
  }

  async hasConfirmedForEvent(eventId: string): Promise<boolean> {
    if (!isObjectId(eventId)) {
      return false;
    }
    return (await BookingModel.exists({ eventId, status: "confirmed" })) !== null;
  }
}