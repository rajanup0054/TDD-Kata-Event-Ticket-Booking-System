import { screen, within } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { NETWORK_MESSAGE } from "../api/errorResponse";
import { formatDateTime } from "../lib/formatDateTime";
import { EVENTS_HEADING, findPageHeading } from "../test/authUi";
import {
  BOOKINGS_HEADING,
  bookingFor,
  bookingsApi,
  findBookingCard,
  NO_BOOKINGS_MESSAGE,
  renderBookingsPage,
} from "../test/bookingsUi";
import { aSession } from "../test/factories";
import { renderApp } from "../test/renderApp";
import type { Booking } from "../types";

const STARTS_AT = "2030-06-20T18:00:00.000Z";

describe("My bookings: listing", () => {
  it("loads the caller's bookings under a My bookings heading", async () => {
    const api = bookingsApi([bookingFor("Summer Gig")]);
    renderBookingsPage(api);

    expect(await findPageHeading(BOOKINGS_HEADING)).toBeInTheDocument();
    await findBookingCard("Summer Gig");
    expect(api.myBookings).toHaveBeenCalledTimes(1);
  });

  it("shows the event, venue, date, ticket count, total and status of a booking", async () => {
    const booking = bookingFor(
      "Summer Gig",
      { tickets: 3, totalPrice: 75, status: "confirmed" },
      { venue: "Main Hall", startsAt: STARTS_AT, ticketPrice: 25 },
    );
    renderBookingsPage(bookingsApi([booking]));

    const card = await findBookingCard("Summer Gig");

    expect(card.getByRole("heading", { level: 2, name: "Summer Gig" })).toBeInTheDocument();
    expect(card.getByText("Main Hall")).toBeInTheDocument();
    expect(card.getByText(formatDateTime(STARTS_AT))).toBeInTheDocument();
    expect(card.getByText("3 tickets")).toBeInTheDocument();
    expect(card.getByText("Total: $75.00")).toBeInTheDocument();
    expect(card.getByText("Confirmed")).toBeInTheDocument();
  });

  it("says '1 ticket' in the singular", async () => {
    renderBookingsPage(bookingsApi([bookingFor("Solo Show", { tickets: 1, totalPrice: 25 })]));

    const card = await findBookingCard("Solo Show");

    expect(card.getByText("1 ticket")).toBeInTheDocument();
  });

  it("shows the price that was paid, not the event's current price", async () => {
    const booking = bookingFor("Summer Gig", { tickets: 3, totalPrice: 59.97 }, { ticketPrice: 99 });
    renderBookingsPage(bookingsApi([booking]));

    const card = await findBookingCard("Summer Gig");

    expect(card.getByText("Total: $59.97")).toBeInTheDocument();
  });

  it("keeps the order the server returned", async () => {
    renderBookingsPage(
      bookingsApi([bookingFor("Newest"), bookingFor("Middle"), bookingFor("Oldest")]),
    );
    await findBookingCard("Newest");

    const names = screen.getAllByRole("article").map((card) => card.querySelector("h2")?.textContent);

    expect(names).toEqual(["Newest", "Middle", "Oldest"]);
  });

  it.each<[Booking["status"], string]>([
    ["confirmed", "Confirmed"],
    ["cancelled", "Cancelled"],
  ])("labels a %s booking %p", async (status, label) => {
    renderBookingsPage(bookingsApi([bookingFor("Summer Gig", { status, cancellable: false })]));

    const card = await findBookingCard("Summer Gig");

    expect(card.getByText(label)).toBeInTheDocument();
  });

  it("names a booking whose event was deleted, and offers no Cancel", async () => {
    const booking = aBookingWithoutEvent();
    renderBookingsPage(bookingsApi([booking]));

    const card = await findBookingCard("Event no longer available");

    expect(card.getByText("Cancelled")).toBeInTheDocument();
    expect(card.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("announces that bookings are loading, under the page heading", async () => {
    const api = bookingsApi([]);
    api.myBookings.mockReturnValue(new Promise<Booking[]>(() => undefined));
    renderBookingsPage(api);

    expect(await findPageHeading(BOOKINGS_HEADING)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading bookings…");
  });

  describe("when there are no bookings", () => {
    it("shows the empty state with a Browse events link", async () => {
      renderBookingsPage(bookingsApi([]));

      expect(await findPageHeading(BOOKINGS_HEADING)).toBeInTheDocument();
      expect(await screen.findByText(NO_BOOKINGS_MESSAGE)).toBeInTheDocument();
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
      const link = within(screen.getByRole("main")).getByRole("link", { name: /^browse events$/i });
      expect(link).toHaveAttribute("href", "/");
    });

    it("takes the user to Upcoming events with Browse events", async () => {
      const { user } = renderBookingsPage(bookingsApi([]));
      await screen.findByText(NO_BOOKINGS_MESSAGE);

      await user.click(within(screen.getByRole("main")).getByRole("link", { name: /^browse events$/i }));

      expect(await findPageHeading(EVENTS_HEADING)).toBeInTheDocument();
    });
  });

  it("shows a load error in an alert, and Try again reloads the list", async () => {
    const api = bookingsApi([]);
    api.myBookings
      .mockRejectedValueOnce(new ApiError(NETWORK_MESSAGE, 0, "NETWORK_ERROR"))
      .mockResolvedValueOnce([bookingFor("Summer Gig")]);
    const { user } = renderBookingsPage(api);
    await findPageHeading(BOOKINGS_HEADING);

    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
    expect(screen.queryByText(NO_BOOKINGS_MESSAGE)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^try again$/i }));

    await findBookingCard("Summer Gig");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.myBookings).toHaveBeenCalledTimes(2);
  });

  describe("the Cancel button", () => {
    it.each<[string, Partial<Booking>, boolean]>([
      ["a confirmed booking flagged cancellable", { status: "confirmed", cancellable: true }, true],
      [
        "a confirmed booking the server does not flag cancellable (the event has started)",
        { status: "confirmed", cancellable: false },
        false,
      ],
      ["a cancelled booking", { status: "cancelled", cancellable: false }, false],
    ])("for %s is present: %p", async (_label, overrides, expected) => {
      renderBookingsPage(bookingsApi([bookingFor("Summer Gig", overrides)]));

      const card = await findBookingCard("Summer Gig");

      expect(card.queryByRole("button", { name: "Cancel" }) !== null).toBe(expected);
    });

    it("appears only on the bookings flagged cancellable", async () => {
      renderBookingsPage(
        bookingsApi([
          bookingFor("Open One", { cancellable: true }),
          bookingFor("Closed One", { cancellable: false }),
        ]),
      );

      const open = await findBookingCard("Open One");
      const closed = await findBookingCard("Closed One");

      expect(open.getByRole("button", { name: "Cancel" })).toBeEnabled();
      expect(closed.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    });
  });

  it("is reachable from the navbar", async () => {
    const { user } = renderApp({
      api: bookingsApi([bookingFor("Summer Gig")]),
      session: aSession(),
    });
    await findPageHeading(EVENTS_HEADING);

    await user.click(within(screen.getByRole("banner")).getByRole("link", { name: /^my bookings$/i }));

    expect(await findPageHeading(BOOKINGS_HEADING)).toBeInTheDocument();
    await findBookingCard("Summer Gig");
  });
});

function aBookingWithoutEvent(): Booking {
  return { ...bookingFor("unused"), event: null, status: "cancelled", cancellable: false };
}