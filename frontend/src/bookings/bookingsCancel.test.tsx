import { screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import {
  bookingFor,
  bookingsApi,
  CANCEL_DIALOG_NAME,
  findBookingCard,
  openCancelDialog,
  renderBookingsPage,
} from "../test/bookingsUi";
import { aReceipt } from "../test/factories";
import type { Booking } from "../types";

const SUMMER = bookingFor("Summer Gig", { id: "booking-summer", tickets: 2, totalPrice: 50 });
const NOTICE = "Cancelled your booking for Summer Gig.";
const YES = "Yes, cancel booking";
const KEEP = "Keep booking";

function cancelled(booking: Booking): Booking {
  return { ...booking, status: "cancelled", cancellable: false };
}

function setup(bookings: Booking[] = [SUMMER]) {
  const api = bookingsApi(bookings);
  api.cancelBooking.mockResolvedValue(
    aReceipt({ id: SUMMER.id, status: "cancelled" }),
  );

  return renderBookingsPage(api);
}

describe("My bookings: cancelling", () => {
  it("asks for confirmation, naming the event and tickets, without calling the API", async () => {
    const { api, user } = setup();

    const dialog = await openCancelDialog(user, "Summer Gig");

    expect(dialog).toHaveTextContent("Summer Gig");
    expect(dialog).toHaveTextContent("2 tickets");
    expect(within(dialog).getByRole("button", { name: YES })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: KEEP })).toBeEnabled();
    expect(api.cancelBooking).not.toHaveBeenCalled();
  });

  describe("confirming", () => {
    it("calls the API with the booking's id and closes the dialog", async () => {
      const { api, user } = setup();
      const dialog = await openCancelDialog(user, "Summer Gig");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      await waitFor(() => expect(api.cancelBooking).toHaveBeenCalledWith("booking-summer"));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("shows a notice", async () => {
      const { user } = setup();
      const dialog = await openCancelDialog(user, "Summer Gig");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    });

        it("refreshes the list, which then shows the booking as cancelled without a Cancel button", async () => {
      const { api, user } = setup();
      // The first load already ran during render; only the refresh is still to come.
      api.myBookings.mockResolvedValueOnce([cancelled(SUMMER)]);
      const dialog = await openCancelDialog(user, "Summer Gig");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      await screen.findByText(NOTICE);
      const card = await findBookingCard("Summer Gig");
      expect(await card.findByText("Cancelled")).toBeInTheDocument();
      expect(card.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
      expect(api.myBookings).toHaveBeenCalledTimes(2);
    });

    it("cancels the booking whose button was pressed, not another one", async () => {
      const winter = bookingFor("Winter Gig", { id: "booking-winter" });
      const { api, user } = setup([SUMMER, winter]);
      const dialog = await openCancelDialog(user, "Winter Gig");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      await waitFor(() => expect(api.cancelBooking).toHaveBeenCalledTimes(1));
      expect(api.cancelBooking).toHaveBeenCalledWith("booking-winter");
    });
  });

  describe("keeping the booking", () => {
    it("closes with Keep booking without calling the API", async () => {
      const { api, user } = setup();
      const dialog = await openCancelDialog(user, "Summer Gig");

      await user.click(within(dialog).getByRole("button", { name: KEEP }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.cancelBooking).not.toHaveBeenCalled();
      expect(api.myBookings).toHaveBeenCalledTimes(1);
      const card = await findBookingCard("Summer Gig");
      expect(card.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    });

    it("closes with the Escape key without calling the API", async () => {
      const { api, user } = setup();
      await openCancelDialog(user, "Summer Gig");

      await user.keyboard("{Escape}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(api.cancelBooking).not.toHaveBeenCalled();
    });
  });

  describe("when the API refuses", () => {
    const REFUSAL = "A booking cannot be cancelled once the event has started.";
    const refusal = () => new ApiError(REFUSAL, 409, "CANCELLATION_WINDOW_CLOSED");

    it("shows the server's message inside the dialog and keeps it open", async () => {
      const { api, user } = setup();
      api.cancelBooking.mockRejectedValue(refusal());
      const dialog = await openCancelDialog(user, "Summer Gig");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(REFUSAL);
      expect(screen.getByRole("dialog", { name: CANCEL_DIALOG_NAME })).toBeInTheDocument();
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
      expect(api.myBookings).toHaveBeenCalledTimes(1);
    });

    it("lets the user try again", async () => {
      const { api, user } = setup();
      api.cancelBooking.mockRejectedValueOnce(refusal()).mockResolvedValueOnce(
        aReceipt({ id: SUMMER.id, status: "cancelled" }),
      );
      const dialog = await openCancelDialog(user, "Summer Gig");
      await user.click(within(dialog).getByRole("button", { name: YES }));
      await within(dialog).findByRole("alert");

      await user.click(within(dialog).getByRole("button", { name: YES }));

      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(api.cancelBooking).toHaveBeenCalledTimes(2);
    });

    it("shows no stale error when the dialog is opened again", async () => {
      const { api, user } = setup();
      api.cancelBooking.mockRejectedValue(refusal());
      const first = await openCancelDialog(user, "Summer Gig");
      await user.click(within(first).getByRole("button", { name: YES }));
      await within(first).findByRole("alert");
      await user.click(within(first).getByRole("button", { name: KEEP }));

      const second = await openCancelDialog(user, "Summer Gig");

      expect(within(second).queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});