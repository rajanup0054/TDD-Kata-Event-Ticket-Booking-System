import { EMPTY_FILTER_VALUES, hasFilters, toApiFilters } from "./filters";
import type { FilterFormValues } from "./filters";

function values(overrides: Partial<FilterFormValues> = {}): FilterFormValues {
  return { ...EMPTY_FILTER_VALUES, ...overrides };
}

describe("toApiFilters", () => {
  it("returns an empty object when nothing is filled in", () => {
    expect(toApiFilters(EMPTY_FILTER_VALUES)).toEqual({});
  });

  it("passes text, category and prices through under the API's names", () => {
    const filters = toApiFilters(
      values({ name: "rock", venue: "arena", category: "concert", minPrice: "10", maxPrice: "50.5" }),
    );

    expect(filters).toEqual({
      name: "rock",
      venue: "arena",
      category: "concert",
      minPrice: "10",
      maxPrice: "50.5",
    });
  });

  it("trims whitespace around values", () => {
    const filters = toApiFilters(values({ name: "  rock  ", venue: "\tgrand arena\n", minPrice: " 10 " }));

    expect(filters).toEqual({ name: "rock", venue: "grand arena", minPrice: "10" });
  });

  it("drops values that are blank or only whitespace", () => {
    const filters = toApiFilters(
      values({ name: "   ", venue: "", fromDate: "  ", toDate: "", minPrice: " ", maxPrice: "" }),
    );

    expect(filters).toEqual({});
  });

  it("keeps a price of zero, which is a real filter", () => {
    expect(toApiFilters(values({ minPrice: "0" }))).toEqual({ minPrice: "0" });
  });

  it("turns a date range into whole-day bounds in local time", () => {
    const filters = toApiFilters(values({ fromDate: "2030-06-15", toDate: "2030-06-20" }));

    expect(filters).toEqual({
      from: new Date(2030, 5, 15, 0, 0, 0, 0).toISOString(),
      to: new Date(2030, 5, 20, 23, 59, 59, 999).toISOString(),
    });
  });

  it("sends only from when only the start date is set", () => {
    const filters = toApiFilters(values({ fromDate: "2030-06-15" }));

    expect(Object.keys(filters)).toEqual(["from"]);
  });

  it("sends only to when only the end date is set", () => {
    const filters = toApiFilters(values({ toDate: "2030-06-20" }));

    expect(Object.keys(filters)).toEqual(["to"]);
  });

  it("drops dates that cannot be parsed", () => {
    const filters = toApiFilters(values({ fromDate: "not-a-date", toDate: "2030-13-45" }));

    expect(filters).toEqual({});
  });
});

describe("hasFilters", () => {
  it("is false when nothing is filled in", () => {
    expect(hasFilters(EMPTY_FILTER_VALUES)).toBe(false);
  });

  it("is false when every field is only whitespace", () => {
    const blank = values({ name: " ", venue: "  ", fromDate: " ", toDate: " ", minPrice: " ", maxPrice: " " });

    expect(hasFilters(blank)).toBe(false);
  });

  it.each<[string, Partial<FilterFormValues>]>([
    ["name", { name: "rock" }],
    ["venue", { venue: "arena" }],
    ["category", { category: "sports" }],
    ["start date", { fromDate: "2030-06-15" }],
    ["end date", { toDate: "2030-06-20" }],
    ["minimum price", { minPrice: "0" }],
    ["maximum price", { maxPrice: "50" }],
  ])("is true when only the %s is set", (_label, overrides) => {
    expect(hasFilters(values(overrides))).toBe(true);
  });
});