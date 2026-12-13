import { Event, EventDetails, NewEvent } from "../domain/event";
import { EventNotFoundError } from "../domain/errors";
import { Clock } from "./ports/clock";
import { EventRepository, EventSearchCriteria } from "./ports/eventRepository";

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  create(newEvent: NewEvent): Promise<Event> {
    return this.events.create(newEvent);
  }

  async update(id: string, details: EventDetails): Promise<Event> {
    return this.orNotFound(await this.events.update(id, details));
  }

  async remove(id: string): Promise<void> {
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