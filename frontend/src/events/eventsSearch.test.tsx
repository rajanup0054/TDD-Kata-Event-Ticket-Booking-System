import { screen, waitFor } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { anEvent } from "../test/factories";
import { EMPTY_MESSAGE, eventsApi, findCard, renderEventsPage, searchByName, searchForm } from "../test/eventsUi";

const ROCK = anEvent({ name: "Rock Night", venue: "Grand Arena" });
const JAZZ = anEvent({ name: "Jazz Evening", venue: "Blue Note Club" });

describe("events page: search", () => {
  it("sends the entered filters, in the API's form, and shows the results", async () => {
    const api = eventsApi([ROCK, JAZZ]);
    api.searchEvents.mockResolvedValue([ROCK]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");
    const form = searchForm();

    await user.type(form.getByLabelText(/^name$/i), "rock");
    await user.type(form.getByLabelText(/^venue$/i), "arena");
    await user.selectOptions(form.getByLabelText(/^category$/i), "concert");
    await user.type(form.getByLabelText(/^from$/i), "2030-06-15");
    await user.type(form.getByLabelText(/^to$/i), "2030-06-20");
    await user.type(form.getByLabelText(/^min price$/i), "10");
    await user.type(form.getByLabelText(/^max price$/i), "50");
    await user.click(form.getByRole("button", { name: /^search$/i }));

    await waitFor(() =>
      expect(api.searchEvents).toHaveBeenCalledWith({
        name: "rock",
        venue: "arena",
        category: "concert",
        from: new Date(2030, 5, 15, 0, 0, 0, 0).toISOString(),
        to: new Date(2030, 5, 20, 23, 59, 59, 999).toISOString(),
        minPrice: "10",
        maxPrice: "50",
      }),
    );
  });

  it("replaces the list with the results", async () => {
    const api = eventsApi([ROCK, JAZZ]);
    api.searchEvents.mockResolvedValue([JAZZ]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await searchByName(user, "jazz");

    await waitFor(() => expect(screen.queryByRole("article", { name: "Rock Night" })).not.toBeInTheDocument());
    expect(await findCard("Jazz Evening")).toBeDefined();
  });

  it("sends only the filters that were filled in", async () => {
    const api = eventsApi([ROCK]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await searchByName(user, "rock");

    await waitFor(() => expect(api.searchEvents).toHaveBeenCalledTimes(1));
    expect(api.searchEvents).toHaveBeenCalledWith({ name: "rock" });
  });

  it("trims whitespace around the text", async () => {
    const api = eventsApi([ROCK]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await searchByName(user, "  rock  ");

    await waitFor(() => expect(api.searchEvents).toHaveBeenCalledWith({ name: "rock" }));
  });

  it("searches when Enter is pressed in a field", async () => {
    const api = eventsApi([ROCK]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await user.type(searchForm().getByLabelText(/^venue$/i), "arena{Enter}");

    await waitFor(() => expect(api.searchEvents).toHaveBeenCalledWith({ venue: "arena" }));
  });

  it("shows the empty state when nothing matches", async () => {
    const api = eventsApi([ROCK]);
    api.searchEvents.mockResolvedValue([]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await searchByName(user, "zzz");

    expect(await screen.findByText(EMPTY_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("shows a failed search in an alert", async () => {
    const api = eventsApi([ROCK]);
    api.searchEvents.mockRejectedValue(new ApiError("Category: Invalid enum value.", 400, "VALIDATION_ERROR"));
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");

    await searchByName(user, "rock");

    expect(await screen.findByRole("alert")).toHaveTextContent("Category: Invalid enum value.");
  });

  it("clears every field and reloads the full list with Clear filters", async () => {
    const api = eventsApi([ROCK, JAZZ]);
    api.searchEvents.mockResolvedValue([ROCK]);
    const { user } = renderEventsPage(api);
    await findCard("Rock Night");
    await user.selectOptions(searchForm().getByLabelText(/^category$/i), "concert");
    await searchByName(user, "rock");
    await waitFor(() => expect(screen.queryByRole("article", { name: "Jazz Evening" })).not.toBeInTheDocument());

    await user.click(searchForm().getByRole("button", { name: /^clear filters$/i }));

    expect(await findCard("Jazz Evening")).toBeDefined();
    expect(searchForm().getByLabelText(/^name$/i)).toHaveValue("");
    expect(searchForm().getByLabelText(/^category$/i)).toHaveValue("");
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });
});