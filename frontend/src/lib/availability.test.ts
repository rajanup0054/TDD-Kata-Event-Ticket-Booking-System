import { getAvailability } from "./availability";

const NOW = new Date("2030-06-15T18:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function eventStarting(offsetMs: number, seatsAvailable: number) {
  return { startsAt: new Date(NOW.getTime() + offsetMs).toISOString(), seatsAvailable };
}

describe("getAvailability", () => {
  it.each<[string, number]>([
    ["one millisecond from now", 1],
    ["days from now", 3 * DAY_MS],
  ])("is available when seats remain and the event starts %s", (_label, offsetMs) => {
    expect(getAvailability(eventStarting(offsetMs, 5), NOW)).toBe("available");
  });

  it("is sold out when no seats remain and the event has not started", () => {
    expect(getAvailability(eventStarting(DAY_MS, 0), NOW)).toBe("sold-out");
  });

  describe.each<[string, number]>([
    ["exactly now", 0],
    ["one millisecond ago", -1],
    ["long ago", -30 * DAY_MS],
  ])("when the event started %s", (_label, offsetMs) => {
    it("is started while seats remain", () => {
      expect(getAvailability(eventStarting(offsetMs, 10), NOW)).toBe("started");
    });

    it("is started, not sold out, when no seats remain", () => {
      expect(getAvailability(eventStarting(offsetMs, 0), NOW)).toBe("started");
    });
  });
});