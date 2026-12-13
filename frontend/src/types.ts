export const EVENT_CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

// Mirrors the backend's event JSON; startsAt is an ISO-8601 string.
export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}