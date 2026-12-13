import { checkTicketCount, parseTicketCount } from "./ticketQuantity";

describe("parseTicketCount", () => {
  it.each<[string, number]>([
    ["1", 1],
    [" 3 ", 3],
    ["10", 10],
    ["2.0", 2],
  ])("reads %p as %p", (text, expected) => {
    expect(parseTicketCount(text)).toBe(expected);
  });

  it.each(["", "  ", "0", "-1", "1.5", "abc", "Infinity", "NaN"])("rejects %p", (text) => {
    expect(parseTicketCount(text)).toBeNull();
  });
});

describe("checkTicketCount", () => {
  it("accepts a count up to the seats left", () => {
    expect(checkTicketCount("5", 5)).toEqual({ ok: true, tickets: 5 });
  });

  it("asks for a whole number when the text is not one", () => {
    expect(checkTicketCount("1.5", 5)).toEqual({ ok: false, message: expect.stringContaining("whole number") });
  });

  it("names the seats left when asked for too many", () => {
    expect(checkTicketCount("6", 5)).toEqual({ ok: false, message: expect.stringContaining("5 seats") });
  });

  it("uses the singular for one seat", () => {
    expect(checkTicketCount("2", 1)).toEqual({ ok: false, message: expect.stringContaining("1 seat left") });
  });
});