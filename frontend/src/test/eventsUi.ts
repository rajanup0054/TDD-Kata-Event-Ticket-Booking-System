import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { EventItem } from "../types";
import { aSession } from "./factories";
import { createFakeApi, type FakeApi } from "./fakeApi";
import { renderApp } from "./renderApp";

export const EMPTY_MESSAGE = "No events match your search.";

// Both read methods return the same events, so a test only stubs what it varies.
export function eventsApi(events: EventItem[]): FakeApi {
  const api = createFakeApi();
  api.listEvents.mockResolvedValue(events);
  api.searchEvents.mockResolvedValue(events);
  return api;
}

export function renderEventsPage(api: FakeApi) {
  return renderApp({ api, session: aSession() });
}

export async function findCard(eventName: string) {
  return within(await screen.findByRole("article", { name: eventName }));
}

export async function openBookingDialog(user: UserEvent, eventName: string) {
  const card = await findCard(eventName);
  await user.click(card.getByRole("button", { name: /^book$/i }));
  return within(await screen.findByRole("dialog", { name: new RegExp(eventName, "i") }));
}

export const searchForm = () => within(screen.getByRole("search"));

export async function searchByName(user: UserEvent, name: string): Promise<void> {
  await user.type(searchForm().getByLabelText(/^name$/i), name);
  await user.click(searchForm().getByRole("button", { name: /^search$/i }));
}

export async function setTickets(
  dialog: ReturnType<typeof within>,
  user: UserEvent,
  count: string,
): Promise<void> {
  const field = dialog.getByLabelText(/^tickets$/i);
  await user.clear(field);
  if (count !== "") {
    await user.type(field, count);
  }
}