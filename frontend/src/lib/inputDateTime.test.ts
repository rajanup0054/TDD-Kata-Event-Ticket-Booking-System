import { fromInputDateTime, toInputDateTime } from "./inputDateTime";

// Dates are built with the local-time Date constructor, so these tests give
// the same result in any time zone.
describe("toInputDateTime", () => {
  it("returns local time as YYYY-MM-DDTHH:mm", () => {
    expect(toInputDateTime(new Date(2030, 5, 15, 18, 30).toISOString())).toBe("2030-06-15T18:30");
  });

  it("pads single-digit months, days, hours and minutes", () => {
    expect(toInputDateTime(new Date(2030, 0, 5, 7, 5).toISOString())).toBe("2030-01-05T07:05");
  });

  it("drops seconds and milliseconds", () => {
    expect(toInputDateTime(new Date(2030, 5, 15, 18, 30, 45, 123).toISOString())).toBe(
      "2030-06-15T18:30",
    );
  });

  it.each(["", "not-a-date"])("returns an empty string for %p", (value) => {
    expect(toInputDateTime(value)).toBe("");
  });
});

describe("fromInputDateTime", () => {
  it("reads the value as local time and returns a UTC ISO string", () => {
    expect(fromInputDateTime("2030-06-15T18:30")).toBe(new Date(2030, 5, 15, 18, 30).toISOString());
  });

  it.each(["", "garbage"])("returns an empty string for %p", (value) => {
    expect(fromInputDateTime(value)).toBe("");
  });
});

describe("round trip", () => {
  it.each<[string, Date]>([
    ["an evening", new Date(2030, 5, 15, 18, 30)],
    ["the last minute of the year", new Date(2030, 11, 31, 23, 59)],
  ])("turns %s into an input value and back to the same instant", (_label, date) => {
    const iso = date.toISOString();

    expect(fromInputDateTime(toInputDateTime(iso))).toBe(iso);
  });

  it.each(["2030-06-15T18:30", "2030-01-05T07:05"])(
    "turns the input value %p into an instant and back unchanged",
    (inputValue) => {
      expect(toInputDateTime(fromInputDateTime(inputValue))).toBe(inputValue);
    },
  );
});