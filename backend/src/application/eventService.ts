import { EventHasBookingsError, EventNotFoundError } from "../domain/errors";
import { Event, EventDetails, NewEvent } from "../domain/event";
import { BookingRepository } from "./ports/bookingRepository";
import { Clock } from "./ports/clock";
import { EventRepository, EventSearchCriteria } from "./ports/eventRepository";

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  create(newEvent: NewEvent): Promise<Event> {
    return this.events.create(newEvent);
  }

  async update(id: string, details: EventDetails): Promise<Event> {
    return this.orNotFound(await this.events.update(id, details));
  }

  async remove(id: string): Promise<void> {
    // Looked up first so an unknown id is a 404 before the bookings rule applies.
    this.orNotFound(await this.events.findById(id));
    if (await this.bookings.hasConfirmedForEvent(id)) {
      throw new EventHasBookingsError();
    }
    if (!(await this.events.delete(id))) {
      throw new EventNotFoundError();
    }
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    return this.orNotFound(await this.events.addSeats(id, seats));
  }

  listUpcoming(criteria: EventSearchCriteria = {}): Promise<Event[]> {
    return this.events.findUpcoming(criteria, this.clock.now());
  }

  private orNotFound(event: Event | null): Event {
    if (!event) {
      throw new EventNotFoundError();
    }
    return event;
  }
}