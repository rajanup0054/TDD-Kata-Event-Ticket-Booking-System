import { EVENT_CATEGORIES } from "../../src/domain/event";
import { buildSampleEvents } from "../../src/seed/sampleEvents";
import { NOW } from "../helpers/builders";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("buildSampleEvents", () => {
  const events = buildSampleEvents(NOW);

  it("provides eight events", () => {
    expect(events).toHaveLength(8);
  });

  it("covers every category", () => {
    expect(new Set(events.map((event) => event.category))).toEqual(new Set(EVENT_CATEGORIES));
  });

  it("uses unique event codes", () => {
    expect(new Set(events.map((event) => event.code)).size).toBe(events.length);
  });

  it("schedules every event in the future", () => {
    expect(events.every((event) => event.startsAt.getTime() > NOW.getTime())).toBe(true);
  });

  it("uses prices with at most two decimals and at least one seat", () => {
    for (const { ticketPrice, seatsAvailable } of events) {
      expect(Math.round(ticketPrice * 100) / 100).toBe(ticketPrice);
      expect(seatsAvailable).toBeGreaterThanOrEqual(1);
    }
  });

  it("derives its dates from the day it is given", () => {
    const later = buildSampleEvents(new Date(NOW.getTime() + 30 * DAY_MS));

    later.forEach((event, index) => {
      expect(event.startsAt.getTime()).toBe((events[index]?.startsAt.getTime() ?? NaN) + 30 * DAY_MS);
    });
  });
});