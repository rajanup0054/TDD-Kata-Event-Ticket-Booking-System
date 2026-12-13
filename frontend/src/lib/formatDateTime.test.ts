import { formatDateTime } from "./formatDateTime";

// \s rather than a literal space: newer ICU versions put a narrow no-break
// space (U+202F) before AM/PM, and \s matches it.
describe("formatDateTime", () => {
  const evening = "2030-06-15T18:00:00.000Z";

  it("formats an ISO string as a medium date and short time", () => {
    expect(formatDateTime(evening, "UTC")).toMatch(/^Jun 15, 2030, 6:00\sPM$/);
  });

  it("shows the time in the requested time zone, including a change of day", () => {
    // 20:00 UTC is 01:30 the next day in India (UTC+5:30, no daylight saving).
    expect(formatDateTime("2030-06-15T20:00:00.000Z", "Asia/Kolkata")).toMatch(
      /^Jun 16, 2030, 1:30\sAM$/,
    );
  });
 it("separates the time from AM/PM with a plain space, whatever the ICU version", () => {
    expect(formatDateTime("2030-06-15T18:00:00.000Z", "UTC")).not.toMatch(/\u202f/);
  });
  it("accepts a Date as well as a string", () => {
    expect(formatDateTime(new Date(evening), "UTC")).toMatch(/^Jun 15, 2030, 6:00\sPM$/);
  });

  it("uses the browser's time zone when none is given", () => {
    const localEvening = new Date(2030, 5, 15, 18, 30).toISOString();

    expect(formatDateTime(localEvening)).toMatch(/^Jun 15, 2030, 6:30\sPM$/);
  });

  it("returns 'Invalid date' for a value that is not a date", () => {
    expect(formatDateTime("not-a-date", "UTC")).toBe("Invalid date");
  });
});