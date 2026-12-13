import { parseWholeNumber } from "./parseWholeNumber";

describe("parseWholeNumber", () => {
  it.each<[string, number, number]>([
    ["0", 0, 0],
    ["1", 1, 1],
    [" 7 ", 1, 7],
    ["2.0", 1, 2],
  ])("reads %p (minimum %p) as %p", (text, min, expected) => {
    expect(parseWholeNumber(text, min)).toBe(expected);
  });

  it.each<[string, number]>([
    ["", 0],
    ["  ", 0],
    ["-1", 0],
    ["0", 1],
    ["1.5", 0],
    ["abc", 0],
    ["Infinity", 0],
    ["NaN", 0],
  ])("rejects %p with minimum %p", (text, min) => {
    expect(parseWholeNumber(text, min)).toBeNull();
  });
});