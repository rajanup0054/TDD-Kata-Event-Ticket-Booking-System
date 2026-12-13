export const EVENT_CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type UserRole = "user" | "admin";

export interface User {
  id: string;
  email: string;
  role: UserRole;
}

// Returned by both POST /api/auth/register and /api/auth/login.
export interface AuthResult {
  token: string;
  user: User;
}

// Mirrors the backend's event JSON; startsAt is an ISO-8601 string.
export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

// Body of POST /api/events. PUT /api/events/:id takes the same fields
// without seatsAvailable, which the backend ignores on update.
export type EventInput = Omit<EventItem, "id">;

// Query parameters of GET /api/events/search. Prices stay strings because
// they come from form controls and are sent as typed.
export type EventFilters = Partial<{
  name: string;
  venue: string;
  category: EventCategory;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}>;

export type BookingStatus = "confirmed" | "cancelled";

export type EventSummary = Pick<
  EventItem,
  "id" | "code" | "name" | "venue" | "category" | "startsAt" | "ticketPrice"
>;

// An item of GET /api/bookings/me. totalPrice is what was paid; event holds
// current event data. event is null once a cancelled booking's event was
// deleted. cancellable is computed by the server.
export interface Booking {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancellable: boolean;
  event: EventSummary | null;
}

// Returned by POST /api/events/:id/book and POST /api/bookings/:id/cancel.
export interface BookingReceipt {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}