import { screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { anEvent, aReceipt } from "../test/factories";
import {
  eventsApi,
  findCard,
  openBookingDialog,
  renderEventsPage,
  searchByName,
  setTickets,
} from "../test/eventsUi";

const SUMMER = anEvent({ id: "event-summer", name: "Summer Gig", ticketPrice: 25, seatsAvailable: 5 });
const CHEAP = anEvent({ id: "event-cheap", name: "Cheap Gig", ticketPrice: 19.99, seatsAvailable: 10 });

describe("events page: booking dialog", () => {
  it("opens for the chosen event with one ticket and its total", async () => {
    const { user } = renderEventsPage(eventsApi([SUMMER, CHEAP]));

    const dialog = await openBookingDialog(user, "Cheap Gig");

    expect(dialog.getByLabelText(/^tickets$/i)).toHaveValue(1);
    expect(dialog.getByText("Total: $19.99")).toBeInTheDocument();
  });

  it("updates the total as the quantity changes, without floating point drift", async () => {
    const { user } = renderEventsPage(eventsApi([CHEAP]));
    const dialog = await openBookingDialog(user, "Cheap Gig");

    await setTickets(dialog, user, "3");

    expect(dialog.getByText("Total: $59.97")).toBeInTheDocument();
  });

  describe("booking", () => {
    it.each<[number, string]>([
      [1, "Booked 1 ticket for Summer Gig."],
      [2, "Booked 2 tickets for Summer Gig."],
    ])("books %p ticket(s), closes, confirms and refreshes the seat count", async (tickets, notice) => {
      const api = eventsApi([SUMMER]);
      api.listEvents
        .mockResolvedValueOnce([SUMMER])
        .mockResolvedValueOnce([{ ...SUMMER, seatsAvailable: 5 - tickets }]);
      api.bookTickets.mockResolvedValue(aReceipt({ eventId: SUMMER.id, tickets }));
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");
      if (tickets !== 1) {
        await setTickets(dialog, user, String(tickets));
      }

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      expect(await screen.findByText(notice)).toBeInTheDocument();
      expect(api.bookTickets).toHaveBeenCalledWith(SUMMER.id, tickets);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      const card = await findCard("Summer Gig");
      expect(await card.findByText(`${5 - tickets} seats left`.replace("1 seats", "1 seat"))).toBeInTheDocument();
      expect(api.listEvents).toHaveBeenCalledTimes(2);
    });

    it("accepts exactly the seats that are left", async () => {
      const api = eventsApi([SUMMER]);
      api.bookTickets.mockResolvedValue(aReceipt({ eventId: SUMMER.id, tickets: 5 }));
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");
      await setTickets(dialog, user, "5");

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      await screen.findByText("Booked 5 tickets for Summer Gig.");
      expect(api.bookTickets).toHaveBeenCalledWith(SUMMER.id, 5);
    });

    it("refreshes with the active search, not the full list", async () => {
      const api = eventsApi([CHEAP, SUMMER]);
      api.searchEvents.mockResolvedValue([SUMMER]);
      api.bookTickets.mockResolvedValue(aReceipt({ eventId: SUMMER.id, tickets: 1 }));
      const { user } = renderEventsPage(api);
      await findCard("Cheap Gig");
      await searchByName(user, "summer");
      await waitFor(() => expect(screen.queryByRole("article", { name: "Cheap Gig" })).not.toBeInTheDocument());
      const dialog = await openBookingDialog(user, "Summer Gig");

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      await waitFor(() => expect(api.searchEvents).toHaveBeenCalledTimes(2));
      expect(api.searchEvents).toHaveBeenLastCalledWith({ name: "summer" });
      expect(api.listEvents).toHaveBeenCalledTimes(1);
    });

    it("shows a server error inside the dialog and keeps it open", async () => {
      const api = eventsApi([SUMMER]);
      api.bookTickets.mockRejectedValue(
        new ApiError("Not enough seats are available.", 409, "INSUFFICIENT_SEATS"),
      );
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      expect(await dialog.findByRole("alert")).toHaveTextContent("Not enough seats are available.");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.queryByText(/^booked /i)).not.toBeInTheDocument();
      expect(api.listEvents).toHaveBeenCalledTimes(1);
    });
  });

  describe("client-side checks", () => {
    it.each<[string, string]>([
      ["zero", "0"],
      ["a negative number", "-1"],
      ["a fraction", "1.5"],
      ["an empty field", ""],
    ])("rejects %s without calling the API", async (_label, count) => {
      const api = eventsApi([SUMMER]);
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");
      await setTickets(dialog, user, count);

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      expect(await dialog.findByRole("alert")).toHaveTextContent(/whole number/i);
      expect(api.bookTickets).not.toHaveBeenCalled();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("rejects more tickets than the seats left, naming how many are left", async () => {
      const api = eventsApi([SUMMER]);
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");
      await setTickets(dialog, user, "6");

      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      expect(await dialog.findByRole("alert")).toHaveTextContent(/5 seats/i);
      expect(api.bookTickets).not.toHaveBeenCalled();
    });

    it("lets the user correct a bad quantity and book", async () => {
      const api = eventsApi([SUMMER]);
      api.bookTickets.mockResolvedValue(aReceipt({ eventId: SUMMER.id, tickets: 2 }));
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");
      await setTickets(dialog, user, "0");
      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));
      await dialog.findByRole("alert");

      await setTickets(dialog, user, "2");
      await user.click(dialog.getByRole("button", { name: /^confirm booking$/i }));

      await screen.findByText("Booked 2 tickets for Summer Gig.");
      expect(api.bookTickets).toHaveBeenCalledTimes(1);
      expect(api.bookTickets).toHaveBeenCalledWith(SUMMER.id, 2);
    });
  });

  describe("closing", () => {
    it("closes with Cancel without calling the API", async () => {
      const api = eventsApi([SUMMER]);
      const { user } = renderEventsPage(api);
      const dialog = await openBookingDialog(user, "Summer Gig");

      await user.click(dialog.getByRole("button", { name: /^cancel$/i }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.bookTickets).not.toHaveBeenCalled();
    });

    it("closes with the Escape key", async () => {
      const api = eventsApi([SUMMER]);
      const { user } = renderEventsPage(api);
      await openBookingDialog(user, "Summer Gig");

      await user.keyboard("{Escape}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.bookTickets).not.toHaveBeenCalled();
    });

    it("starts again at one ticket when reopened", async () => {
      const { user } = renderEventsPage(eventsApi([SUMMER]));
      const first = await openBookingDialog(user, "Summer Gig");
      await setTickets(first, user, "4");
      await user.click(first.getByRole("button", { name: /^cancel$/i }));

      const second = await openBookingDialog(user, "Summer Gig");

      expect(second.getByLabelText(/^tickets$/i)).toHaveValue(1);
      expect(within(screen.getByRole("dialog")).queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});