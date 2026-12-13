import { FilterQuery, HydratedDocument } from "mongoose";
import { EventRepository, EventSearchCriteria } from "../../application/ports/eventRepository";
import { DuplicateEventCodeError } from "../../domain/errors";
import { Event, EventDetails, NewEvent } from "../../domain/event";
import { isDuplicateKeyError } from "./duplicateKey";
import { escapeRegExp } from "./escapeRegExp";
import { EventDocument, EventModel } from "./eventModel";
import { isObjectId } from "./objectId";

function toEvent(document: HydratedDocument<EventDocument>): Event {
  return {
    id: document._id.toString(),
    code: document.code,
    name: document.name,
    venue: document.venue,
    category: document.category,
    startsAt: document.startsAt,
    ticketPrice: document.ticketPrice,
    seatsAvailable: document.seatsAvailable,
  };
}

function rethrowDuplicateCode(error: unknown, code: string): never {
  if (isDuplicateKeyError(error)) {
    throw new DuplicateEventCodeError(code);
  }
  throw error;
}

function containsText(text: string) {
  return { $regex: escapeRegExp(text), $options: "i" };
}

// Upcoming means strictly after now, the mirror of hasEventStarted in the
// domain, where the start instant itself already counts as started.
function startsAtRange({ from, to }: EventSearchCriteria, now: Date) {
  return {
    $gt: now,
    ...(from !== undefined && { $gte: from }),
    ...(to !== undefined && { $lte: to }),
  };
}

function priceRange({ minPrice, maxPrice }: EventSearchCriteria) {
  if (minPrice === undefined && maxPrice === undefined) {
    return undefined;
  }
  return {
    ...(minPrice !== undefined && { $gte: minPrice }),
    ...(maxPrice !== undefined && { $lte: maxPrice }),
  };
}

function buildFilter(criteria: EventSearchCriteria, now: Date): FilterQuery<EventDocument> {
  const price = priceRange(criteria);
  return {
    startsAt: startsAtRange(criteria, now),
    ...(criteria.name !== undefined && { name: containsText(criteria.name) }),
    ...(criteria.venue !== undefined && { venue: containsText(criteria.venue) }),
    ...(criteria.category !== undefined && { category: criteria.category }),
    ...(price && { ticketPrice: price }),
  };
}

export class MongoEventRepository implements EventRepository {
  async create(newEvent: NewEvent): Promise<Event> {
    try {
      return toEvent(await EventModel.create(newEvent));
    } catch (error) {
      return rethrowDuplicateCode(error, newEvent.code);
    }
  }

  async update(id: string, details: EventDetails): Promise<Event | null> {
    if (!isObjectId(id)) {
      return null;
    }
    try {
      const document = await EventModel.findByIdAndUpdate(
        id,
        { $set: details },
        { new: true, runValidators: true },
      ).exec();
      return document ? toEvent(document) : null;
    } catch (error) {
      return rethrowDuplicateCode(error, details.code);
    }
  }

  async delete(id: string): Promise<boolean> {
    if (!isObjectId(id)) {
      return false;
    }
    return (await EventModel.findByIdAndDelete(id).exec()) !== null;
  }

  async addSeats(id: string, seats: number): Promise<Event | null> {
    if (!isObjectId(id)) {
      return null;
    }
    const document = await EventModel.findByIdAndUpdate(
      id,
      { $inc: { seatsAvailable: seats } },
      { new: true },
    ).exec();
    return document ? toEvent(document) : null;
  }

  async findById(id: string): Promise<Event | null> {
    if (!isObjectId(id)) {
      return null;
    }
    const document = await EventModel.findById(id).exec();
    return document ? toEvent(document) : null;
  }

  async findByIds(ids: string[]): Promise<Event[]> {
    const documents = await EventModel.find({ _id: { $in: ids.filter(isObjectId) } }).exec();
    return documents.map(toEvent);
  }

  async reserveSeats(id: string, tickets: number): Promise<Event | null> {
    if (!isObjectId(id)) {
      return null;
    }
    // The seat condition and the decrement are one atomic operation, so
    // concurrent requests can never drive seatsAvailable below zero.
    const document = await EventModel.findOneAndUpdate(
      { _id: id, seatsAvailable: { $gte: tickets } },
      { $inc: { seatsAvailable: -tickets } },
      { new: true },
    ).exec();
    return document ? toEvent(document) : null;
  }

  async releaseSeats(id: string, tickets: number): Promise<void> {
    await this.addSeats(id, tickets);
  }

  async findUpcoming(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    // _id breaks ties so events starting at the same instant keep a stable order.
    const documents = await EventModel.find(buildFilter(criteria, now))
      .sort({ startsAt: 1, _id: 1 })
      .exec();
    return documents.map(toEvent);
  }
}