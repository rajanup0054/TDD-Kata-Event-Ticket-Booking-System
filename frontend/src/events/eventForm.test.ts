import { toInputDateTime } from "../lib/inputDateTime";
import { anEvent } from "../test/factories";
import { EMPTY_EVENT_FORM, type EventFormValues, parseEventDetails, parseSeats, toFormValues } from "./eventForm";

const VALID: EventFormValues = {
  code: " AUT-1 ",
  name: " Autumn Fest ",
  venue: " City Park ",
  category: "sports",
  startsAt: "2030-10-05T19:30",
  ticketPrice: "19.99",
  seatsAvailable: "",
};

describe("toFormValues", () => {
  it("shows an event as form text, with the date in local input form and no seat count", () => {
    const event = anEvent({ code: "X-1", name: "Gig", ticketPrice: 25, startsAt: "2030-06-20T18:00:00.000Z" });

    expect(toFormValues(event)).toEqual({
      code: "X-1",
      name: "Gig",
      venue: event.venue,
      category: event.category,
      startsAt: toInputDateTime(event.startsAt),
      ticketPrice: "25",
      seatsAvailable: "",
    });
  });
});

describe("parseEventDetails", () => {
  it("trims text, types the price and converts the date to an ISO instant", () => {
    expect(parseEventDetails(VALID)).toEqual({
      ok: true,
      value: {
        code: "AUT-1",
        name: "Autumn Fest",
        venue: "City Park",
        category: "sports",
        startsAt: new Date(2030, 9, 5, 19, 30).toISOString(),
        ticketPrice: 19.99,
      },
    });
  });

  it("accepts a free event", () => {
    expect(parseEventDetails({ ...VALID, ticketPrice: "0" })).toMatchObject({ ok: true });
  });

  it.each(["", "  ", "abc", "-1", "Infinity"])("rejects the price %p", (ticketPrice) => {
    expect(parseEventDetails({ ...VALID, ticketPrice })).toEqual({ ok: false, message: expect.stringContaining("price") });
  });

  it.each(["", "garbage"])("rejects the date %p", (startsAt) => {
    expect(parseEventDetails({ ...VALID, startsAt })).toEqual({ ok: false, message: expect.stringContaining("date") });
  });

  it("starts from an empty form that has a valid default category", () => {
    expect(EMPTY_EVENT_FORM.category).toBe("concert");
  });
});

describe("parseSeats", () => {
  it.each<[string, number]>([
    ["0", 0],
    ["250", 250],
  ])("accepts %p", (text, expected) => {
    expect(parseSeats(text)).toEqual({ ok: true, value: expected });
  });

  it.each(["", "-1", "1.5", "abc"])("rejects %p", (text) => {
    expect(parseSeats(text)).toEqual({ ok: false, message: expect.stringContaining("whole number") });
  });
});