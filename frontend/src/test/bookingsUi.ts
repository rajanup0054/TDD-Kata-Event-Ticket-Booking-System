import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { Booking, EventItem } from "../types";
import { aBooking, aSession, anEvent, toEventSummary } from "./factories";
import { createFakeApi, type FakeApi } from "./fakeApi";
import { renderApp } from "./renderApp";

export const BOOKINGS_HEADING = /^my bookings$/i;
export const NO_BOOKINGS_MESSAGE = "You have no bookings yet.";
export const CANCEL_DIALOG_NAME = "Cancel this booking?";

// A booking for an event with the given name. The first overrides apply to the
// booking, the second to its event.
export function bookingFor(
  eventName: string,
  overrides: Partial<Booking> = {},
  eventOverrides: Partial<EventItem> = {},
): Booking {
  return aBooking({
    event: toEventSummary(anEvent({ name: eventName, ...eventOverrides })),
    ...overrides,
  });
}

// The events page is reachable from the navbar and from "Browse events", so
// its two read methods resolve to nothing instead of failing loudly.
export function bookingsApi(bookings: Booking[]): FakeApi {
  const api = createFakeApi();
  api.myBookings.mockResolvedValue(bookings);
  api.listEvents.mockResolvedValue([]);
  api.searchEvents.mockResolvedValue([]);
  return api;
}

export function renderBookingsPage(api: FakeApi) {
  return renderApp({ route: "/bookings", api, session: aSession() });
}

export async function findBookingCard(eventName: string) {
  return within(await screen.findByRole("article", { name: eventName }));
}

export async function openCancelDialog(user: UserEvent, eventName: string): Promise<HTMLElement> {
  const card = await findBookingCard(eventName);
  await user.click(card.getByRole("button", { name: "Cancel" }));
  return screen.findByRole("dialog", { name: CANCEL_DIALOG_NAME });
}