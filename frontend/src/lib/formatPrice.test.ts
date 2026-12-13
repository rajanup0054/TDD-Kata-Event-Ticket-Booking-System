import { formatPrice } from "./formatPrice";

describe("formatPrice", () => {
  it("shows a price of zero as Free", () => {
    expect(formatPrice(0)).toBe("Free");
  });

  it.each<[number, string]>([
    [25, "$25.00"],
    [19.99, "$19.99"],
    [0.1, "$0.10"],
    [100, "$100.00"],
    [1234.56, "$1,234.56"],
  ])("formats %p as %p", (amount, expected) => {
    expect(formatPrice(amount)).toBe(expected);
  });
});