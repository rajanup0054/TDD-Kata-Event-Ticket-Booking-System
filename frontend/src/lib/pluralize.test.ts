import { pluralize } from "./pluralize";

describe("pluralize", () => {
  it.each<[number, string]>([
    [0, "0 seats"],
    [1, "1 seat"],
    [2, "2 seats"],
  ])("writes %p as %p", (count, expected) => {
    expect(pluralize(count, "seat")).toBe(expected);
  });

  it("accepts an irregular plural", () => {
    expect(pluralize(2, "person", "people")).toBe("2 people");
  });
});