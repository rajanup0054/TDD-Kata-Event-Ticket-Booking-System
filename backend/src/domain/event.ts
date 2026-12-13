export const EVENT_CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type NewEvent = Omit<Event, "id">;

// Seats are excluded: they change only through add-seats and bookings, so an
// edit can never overwrite seats that bookings took in the meantime.
export type EventDetails = Omit<NewEvent, "seatsAvailable">;