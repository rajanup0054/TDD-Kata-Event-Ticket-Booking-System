import { fireEvent, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { EventCategory } from "../types";
import { anAdmin, aSession } from "./factories";
import type { FakeApi } from "./fakeApi";
import { findCard } from "./eventsUi";
import { renderApp } from "./renderApp";

type Scope = ReturnType<typeof within>;

export function renderAsAdmin(api: FakeApi) {
  return renderApp({ api, session: aSession({ user: anAdmin() }) });
}

export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** The value of <input type="datetime-local">, e.g. 2030-10-05T19:30 */
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: string;
}

async function replaceText(user: UserEvent, field: HTMLElement, text: string): Promise<void> {
  await user.clear(field);
  if (text !== "") {
    await user.type(field, text);
  }
}

// Fills only the fields that are given, so edit tests can change one value.
// The edit form has no "Seats available" field, so that value is skipped
// whenever it is not passed.
export async function fillEventForm(
  dialog: Scope,
  user: UserEvent,
  values: Partial<EventFormValues>,
): Promise<void> {
  if (values.code !== undefined) await replaceText(user, dialog.getByLabelText(/^code$/i), values.code);
  if (values.name !== undefined) await replaceText(user, dialog.getByLabelText(/^name$/i), values.name);
  if (values.venue !== undefined) await replaceText(user, dialog.getByLabelText(/^venue$/i), values.venue);
  if (values.category !== undefined) {
    await user.selectOptions(dialog.getByLabelText(/^category$/i), values.category);
  }
  if (values.startsAt !== undefined) {
    // user.type does not drive datetime-local inputs reliably in jsdom.
    fireEvent.change(dialog.getByLabelText(/^date and time$/i), { target: { value: values.startsAt } });
  }
  if (values.ticketPrice !== undefined) {
    await replaceText(user, dialog.getByLabelText(/^ticket price$/i), values.ticketPrice);
  }
  if (values.seatsAvailable !== undefined) {
    await replaceText(user, dialog.getByLabelText(/^seats available$/i), values.seatsAvailable);
  }
}

export async function openAddEventForm(user: UserEvent): Promise<Scope> {
  await user.click(await screen.findByRole("button", { name: "Add event" }));
  return within(await screen.findByRole("dialog", { name: "Add event" }));
}

export async function openEditForm(user: UserEvent, eventName: string): Promise<Scope> {
  const card = await findCard(eventName);
  await user.click(card.getByRole("button", { name: "Edit" }));
  return within(await screen.findByRole("dialog", { name: "Edit event" }));
}

export async function openAddSeatsDialog(user: UserEvent, eventName: string): Promise<Scope> {
  const card = await findCard(eventName);
  await user.click(card.getByRole("button", { name: "Add seats" }));
  return within(await screen.findByRole("dialog", { name: `Add seats to ${eventName}` }));
}

export async function openDeleteDialog(user: UserEvent, eventName: string): Promise<Scope> {
  const card = await findCard(eventName);
  await user.click(card.getByRole("button", { name: "Delete" }));
  return within(await screen.findByRole("dialog", { name: "Delete this event?" }));
}

export async function setSeatsToAdd(dialog: Scope, user: UserEvent, count: string): Promise<void> {
  await replaceText(user, dialog.getByLabelText(/^seats to add$/i), count);
}