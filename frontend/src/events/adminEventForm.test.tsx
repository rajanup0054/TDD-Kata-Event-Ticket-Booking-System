import { screen, waitFor } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { fillEventForm, openAddEventForm, openEditForm, renderAsAdmin } from "../test/adminUi";
import { anEvent } from "../test/factories";
import { eventsApi, findCard } from "../test/eventsUi";
import { toInputDateTime } from "../lib/inputDateTime";

const STARTS_AT = "2030-06-20T18:00:00.000Z";
const SUMMER = anEvent({
  id: "event-summer",
  code: "SUMMER-1",
  name: "Summer Gig",
  venue: "Main Hall",
  category: "concert",
  startsAt: STARTS_AT,
  ticketPrice: 25,
  seatsAvailable: 100,
});
const WINTER = anEvent({ id: "event-winter", code: "WINTER-1", name: "Winter Gig" });

const NEW_EVENT = {
  code: "AUT-1",
  name: "Autumn Fest",
  venue: "City Park",
  category: "sports" as const,
  startsAt: "2030-10-05T19:30",
  ticketPrice: "19.99",
  seatsAvailable: "250",
};
const CREATE = /^create event$/i;
const SAVE = /^save changes$/i;
const DUPLICATE = 'An event with code "AUT-1" already exists.';

describe("admin: controls", () => {
  it("shows Add event, and Edit, Add seats and Delete on every card", async () => {
    renderAsAdmin(eventsApi([SUMMER, WINTER]));

    expect(await screen.findByRole("button", { name: "Add event" })).toBeEnabled();
    for (const name of ["Summer Gig", "Winter Gig"]) {
      const card = await findCard(name);
      expect(card.getByRole("button", { name: "Edit" })).toBeEnabled();
      expect(card.getByRole("button", { name: "Add seats" })).toBeEnabled();
      expect(card.getByRole("button", { name: "Delete" })).toBeEnabled();
    }
  });

  it("still offers Add seats, Edit and Delete on a sold-out event", async () => {
    renderAsAdmin(eventsApi([anEvent({ name: "Full House", seatsAvailable: 0 })]));

    const card = await findCard("Full House");

    expect(card.getByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(card.getByRole("button", { name: "Add seats" })).toBeEnabled();
    expect(card.getByRole("button", { name: "Edit" })).toBeEnabled();
    expect(card.getByRole("button", { name: "Delete" })).toBeEnabled();
  });
});

describe("admin: creating an event", () => {
  it("opens an empty form with every field, including the seat count", async () => {
    const { user } = renderAsAdmin(eventsApi([]));

    const dialog = await openAddEventForm(user);

    expect(dialog.getByLabelText(/^code$/i)).toHaveValue("");
    expect(dialog.getByLabelText(/^name$/i)).toHaveValue("");
    expect(dialog.getByLabelText(/^venue$/i)).toHaveValue("");
    expect(dialog.getByLabelText(/^category$/i)).toBeInTheDocument();
    expect(dialog.getByLabelText(/^date and time$/i)).toHaveAttribute("type", "datetime-local");
    expect(dialog.getByLabelText(/^ticket price$/i)).toBeInTheDocument();
    expect(dialog.getByLabelText(/^seats available$/i)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: CREATE })).toBeEnabled();
  });

  it("creates the event with typed values, closes, shows a notice and refreshes the list", async () => {
    const created = anEvent({ name: "Autumn Fest", code: "AUT-1" });
    const api = eventsApi([SUMMER]);
    api.createEvent.mockResolvedValue(created);
    api.listEvents.mockResolvedValueOnce([SUMMER]).mockResolvedValueOnce([SUMMER, created]);
    const { user } = renderAsAdmin(api);
    const dialog = await openAddEventForm(user);

    await fillEventForm(dialog, user, NEW_EVENT);
    await user.click(dialog.getByRole("button", { name: CREATE }));

    await waitFor(() =>
      expect(api.createEvent).toHaveBeenCalledWith({
        code: "AUT-1",
        name: "Autumn Fest",
        venue: "City Park",
        category: "sports",
        startsAt: new Date(2030, 9, 5, 19, 30).toISOString(),
        ticketPrice: 19.99,
        seatsAvailable: 250,
      }),
    );
    expect(await screen.findByText("Created event Autumn Fest.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await findCard("Autumn Fest")).toBeDefined();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("trims whitespace around the text fields", async () => {
    const api = eventsApi([]);
    api.createEvent.mockResolvedValue(anEvent({ name: "Autumn Fest" }));
    const { user } = renderAsAdmin(api);
    const dialog = await openAddEventForm(user);

    await fillEventForm(dialog, user, {
      ...NEW_EVENT,
      code: "  AUT-1  ",
      name: "  Autumn Fest ",
      venue: " City Park  ",
    });
    await user.click(dialog.getByRole("button", { name: CREATE }));

    await waitFor(() =>
      expect(api.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ code: "AUT-1", name: "Autumn Fest", venue: "City Park" }),
      ),
    );
  });

  it("shows a duplicate-code error inside the form and keeps it open with the typed values", async () => {
    const api = eventsApi([SUMMER]);
    api.createEvent.mockRejectedValue(new ApiError(DUPLICATE, 409, "DUPLICATE_EVENT_CODE"));
    const { user } = renderAsAdmin(api);
    const dialog = await openAddEventForm(user);
    await fillEventForm(dialog, user, NEW_EVENT);

    await user.click(dialog.getByRole("button", { name: CREATE }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(DUPLICATE);
    expect(screen.getByRole("dialog", { name: "Add event" })).toBeInTheDocument();
    expect(dialog.getByLabelText(/^code$/i)).toHaveValue("AUT-1");
    expect(dialog.getByLabelText(/^ticket price$/i)).toHaveValue(19.99);
    expect(screen.queryByText(/^created event/i)).not.toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(1);
  });

  it("closes with Cancel without calling the API", async () => {
    const api = eventsApi([]);
    const { user } = renderAsAdmin(api);
    const dialog = await openAddEventForm(user);

    await user.click(dialog.getByRole("button", { name: /^cancel$/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.createEvent).not.toHaveBeenCalled();
  });

  it("closes with the Escape key without calling the API", async () => {
    const api = eventsApi([]);
    const { user } = renderAsAdmin(api);
    await openAddEventForm(user);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.createEvent).not.toHaveBeenCalled();
  });

  it("opens empty again, without a stale error, after being closed", async () => {
    const api = eventsApi([]);
    api.createEvent.mockRejectedValue(new ApiError(DUPLICATE, 409, "DUPLICATE_EVENT_CODE"));
    const { user } = renderAsAdmin(api);
    const first = await openAddEventForm(user);
    await fillEventForm(first, user, NEW_EVENT);
    await user.click(first.getByRole("button", { name: CREATE }));
    await first.findByRole("alert");
    await user.click(first.getByRole("button", { name: /^cancel$/i }));

    const second = await openAddEventForm(user);

    expect(second.getByLabelText(/^name$/i)).toHaveValue("");
    expect(second.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("admin: editing an event", () => {
  it("opens a form pre-filled with the event", async () => {
    const { user } = renderAsAdmin(eventsApi([SUMMER, WINTER]));

    const dialog = await openEditForm(user, "Summer Gig");

    expect(dialog.getByLabelText(/^code$/i)).toHaveValue("SUMMER-1");
    expect(dialog.getByLabelText(/^name$/i)).toHaveValue("Summer Gig");
    expect(dialog.getByLabelText(/^venue$/i)).toHaveValue("Main Hall");
    expect(dialog.getByLabelText(/^category$/i)).toHaveValue("concert");
    expect(dialog.getByLabelText(/^date and time$/i)).toHaveValue(toInputDateTime(STARTS_AT));
    expect(dialog.getByLabelText(/^ticket price$/i)).toHaveValue(25);
    expect(dialog.getByRole("button", { name: SAVE })).toBeEnabled();
  });

  it("has no seat count field, because seats change only through Add seats and bookings", async () => {
    const { user } = renderAsAdmin(eventsApi([SUMMER]));

    const dialog = await openEditForm(user, "Summer Gig");

    expect(dialog.queryByLabelText(/seats available/i)).not.toBeInTheDocument();
  });

  it("calls updateEvent with the editable fields, closes, shows a notice and refreshes", async () => {
    const updated = { ...SUMMER, name: "Summer Gig Deluxe", ticketPrice: 30 };
    const api = eventsApi([SUMMER]);
    api.updateEvent.mockResolvedValue(updated);
    api.listEvents.mockResolvedValueOnce([SUMMER]).mockResolvedValueOnce([updated]);
    const { user } = renderAsAdmin(api);
    const dialog = await openEditForm(user, "Summer Gig");

    await fillEventForm(dialog, user, { name: "Summer Gig Deluxe", ticketPrice: "30" });
    await user.click(dialog.getByRole("button", { name: SAVE }));

    await waitFor(() =>
      expect(api.updateEvent).toHaveBeenCalledWith("event-summer", {
        code: "SUMMER-1",
        name: "Summer Gig Deluxe",
        venue: "Main Hall",
        category: "concert",
        startsAt: STARTS_AT,
        ticketPrice: 30,
      }),
    );
    expect(await screen.findByText("Updated event Summer Gig Deluxe.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await findCard("Summer Gig Deluxe")).toBeDefined();
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });

  it("edits the event whose button was pressed, not another one", async () => {
    const api = eventsApi([SUMMER, WINTER]);
    api.updateEvent.mockResolvedValue(WINTER);
    const { user } = renderAsAdmin(api);
    const dialog = await openEditForm(user, "Winter Gig");

    await user.click(dialog.getByRole("button", { name: SAVE }));

    await waitFor(() => expect(api.updateEvent).toHaveBeenCalledTimes(1));
    expect(api.updateEvent).toHaveBeenCalledWith("event-winter", expect.objectContaining({ code: "WINTER-1" }));
  });

  it("shows a server error inside the form and keeps it open", async () => {
    const api = eventsApi([SUMMER]);
    api.updateEvent.mockRejectedValue(
      new ApiError('An event with code "WINTER-1" already exists.', 409, "DUPLICATE_EVENT_CODE"),
    );
    const { user } = renderAsAdmin(api);
    const dialog = await openEditForm(user, "Summer Gig");
    await fillEventForm(dialog, user, { code: "WINTER-1" });

    await user.click(dialog.getByRole("button", { name: SAVE }));

    expect(await dialog.findByRole("alert")).toHaveTextContent('An event with code "WINTER-1" already exists.');
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
    expect(dialog.getByLabelText(/^code$/i)).toHaveValue("WINTER-1");
    expect(screen.queryByText(/^updated event/i)).not.toBeInTheDocument();
    expect(api.listEvents).toHaveBeenCalledTimes(1);
  });
});