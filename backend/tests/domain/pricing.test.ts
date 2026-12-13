import { calculateTotalPrice } from "../../src/domain/pricing";

describe("calculateTotalPrice", () => {
  // The first four rows drift under naive `unitPrice * tickets`
  // (e.g. 0.1 * 3 === 0.30000000000000004).
  it.each<[number, number, number]>([
    [0.1, 3, 0.3],
    [1.1, 3, 3.3],
    [0.07, 100, 7],
    [4.35, 3, 13.05],
    [19.99, 3, 59.97],
    [10, 2, 20],
    [0, 4, 0],
    [1234.56, 1, 1234.56],
  ])("prices %p x %p tickets as exactly %p", (unitPrice, tickets, expected) => {
    expect(calculateTotalPrice(unitPrice, tickets)).toBe(expected);
  });
});