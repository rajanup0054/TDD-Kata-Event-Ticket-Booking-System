import { screen } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { NETWORK_MESSAGE } from "../api/errorResponse";
import { formatDateTime } from "../lib/formatDateTime";
import { EVENTS_HEADING, findPageHeading } from "../test/authUi";
import { anEvent } from "../test/factories";
import { EMPTY_MESSAGE, eventsApi, findCard, renderEventsPage } from "../test/eventsUi";
import type { EventItem } from "../types";

const SUMMER = anEvent({
  name: "Summer Gig",
  venue: "Main Hall",
  category: "concert",
  startsAt: "2030-06-20T18:00:00.000Z",
  ticketPrice: 25,
  seatsAvailable: 100,
});
// The backend only lists upcoming events, but a page left open past a start
// time shows stale data, so the UI must cope with a started event.
const LONG_AGO = "2020-01-01T10:00:00.000Z";

describe("events page: listing", () => {
  it("shows each event's name, venue, date, price, seats left and category", async () => {
    renderEventsPage(eventsApi([SUMMER]));

    const card = await findCard("Summer Gig");

    expect(card.getByRole("heading", { level: 2, name: "Summer Gig" })).toBeInTheDocument();
    expect(card.getByText("Main Hall")).toBeInTheDocument();
    expect(card.getByText(formatDateTime(SUMMER.startsAt))).toBeInTheDocument();
    expect(card.getByText("$25.00")).toBeInTheDocument();
    expect(card.getByText("100 seats left")).toBeInTheDocument();
    expect(card.getByText("concert")).toBeInTheDocument();
  });

  it("says '1 seat left' in the singular", async () => {
    renderEventsPage(eventsApi([anEvent({ name: "Last Chance", seatsAvailable: 1 })]));

    const card = await findCard("Last Chance");

    expect(card.getByText("1 seat left")).toBeInTheDocument();
  });

  it("keeps the order the server returned", async () => {
    renderEventsPage(eventsApi([anEvent({ name: "First" }), anEvent({ name: "Second" }), anEvent({ name: "Third" })]));
    await findCard("First");

    const names = screen.getAllByRole("article").map((card) => card.querySelector("h2")?.textContent);

    expect(names).toEqual(["First", "Second", "Third"]);
  });

  it("loads with listEvents and does not search until asked", async () => {
    const api = eventsApi([SUMMER]);
    renderEventsPage(api);
    await findCard("Summer Gig");

    expect(await findPageHeading(EVENTS_HEADING)).toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(1);
    expect(api.searchEvents).not.toHaveBeenCalled();
  });

  it("announces that events are loading", async () => {
    const api = eventsApi([]);
    api.listEvents.mockReturnValue(new Promise<EventItem[]>(() => undefined));
    renderEventsPage(api);

    expect(await screen.findByRole("status")).toHaveTextContent("Loading events…");
  });

  it("shows the empty state when there are no events", async () => {
    renderEventsPage(eventsApi([]));

    expect(await screen.findByText(EMPTY_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("shows a load error in an alert, and Try again reloads the list", async () => {
    const api = eventsApi([]);
    api.listEvents
      .mockRejectedValueOnce(new ApiError(NETWORK_MESSAGE, 0, "NETWORK_ERROR"))
      .mockResolvedValueOnce([SUMMER]);
    const { user } = renderEventsPage(api);

    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
    expect(screen.queryByText(EMPTY_MESSAGE)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^try again$/i }));

    await findCard("Summer Gig");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  describe("the Book button", () => {
    it("is enabled and labelled Book when seats remain", async () => {
      renderEventsPage(eventsApi([SUMMER]));

      const card = await findCard("Summer Gig");

      expect(card.getByRole("button", { name: "Book" })).toBeEnabled();
    });

    it("is disabled and labelled Sold out when no seats remain", async () => {
      renderEventsPage(eventsApi([anEvent({ name: "Full House", seatsAvailable: 0 })]));

      const card = await findCard("Full House");

      expect(card.getByRole("button", { name: "Sold out" })).toBeDisabled();
      expect(card.queryByRole("button", { name: "Book" })).not.toBeInTheDocument();
    });

    it("is disabled and labelled Started when the event has begun", async () => {
      renderEventsPage(eventsApi([anEvent({ name: "Underway", startsAt: LONG_AGO })]));

      const card = await findCard("Underway");

      expect(card.getByRole("button", { name: "Started" })).toBeDisabled();
      expect(card.queryByRole("button", { name: "Book" })).not.toBeInTheDocument();
    });

    it("says Started, not Sold out, for a started event without seats", async () => {
      renderEventsPage(eventsApi([anEvent({ name: "Over", startsAt: LONG_AGO, seatsAvailable: 0 })]));

      const card = await findCard("Over");

      expect(card.getByRole("button", { name: "Started" })).toBeDisabled();
      expect(card.queryByRole("button", { name: "Sold out" })).not.toBeInTheDocument();
    });
  });

  it("shows regular users no admin controls", async () => {
    renderEventsPage(eventsApi([SUMMER]));
    await findCard("Summer Gig");

    const adminControl = /add event|new event|edit|delete|add seats/i;

    expect(screen.queryByRole("button", { name: adminControl })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: adminControl })).not.toBeInTheDocument();
  });
});