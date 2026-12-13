import { Event, EventCategory, EventDetails, NewEvent } from "../../domain/event";

export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface EventRepository {
  /** Throws DuplicateEventCodeError when the code is taken. */
  create(newEvent: NewEvent): Promise<Event>;
  /** Throws DuplicateEventCodeError when another event has the code; null when the id matches nothing. */
  update(id: string, details: EventDetails): Promise<Event | null>;
  /** Resolves false when the id matches nothing. */
  delete(id: string): Promise<boolean>;
  /** Atomic increment; null when the id matches nothing. */
  addSeats(id: string, seats: number): Promise<Event | null>;
  /** Null when the id matches nothing, including malformed ids. */
  findById(id: string): Promise<Event | null>;
  findByIds(ids: string[]): Promise<Event[]>;
  /**
   * One atomic conditional decrement. Returns the event as it is after the
   * decrement, or null when it is missing or has fewer than `tickets` seats.
   */
  reserveSeats(id: string, tickets: number): Promise<Event | null>;
  /** Atomic increment; a missing event is ignored. */
  releaseSeats(id: string, tickets: number): Promise<void>;
  /** Events starting strictly after `now` that match the criteria, soonest first. */
  findUpcoming(criteria: EventSearchCriteria, now: Date): Promise<Event[]>;
}