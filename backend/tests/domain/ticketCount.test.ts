import { InsufficientSeatsError, InvalidTicketCountError } from "../../src/domain/errors";
import { validateTicketCount } from "../../src/domain/ticketCount";
import { expectDomainError } from "../helpers/expectDomainError";

describe("validateTicketCount", () => {
  it.each([
    [1, 10],
    [5, 10],
    [10, 10],
  ])("accepts %p tickets when %p seats are available", (tickets, seats) => {
    expect(validateTicketCount(tickets, seats)).toBe(tickets);
  });

  const invalidValues: Array<[string, unknown]> = [
    ["zero", 0],
    ["a negative number", -1],
    ["a fraction below one", 0.5],
    ["a fraction", 1.5],
    ["NaN", NaN],
    ["Infinity", Infinity],
    ["-Infinity", -Infinity],
    ["a numeric string", "2"],
    ["a non-numeric string", "abc"],
    ["an empty string", ""],
    ["null", null],
    ["undefined", undefined],
    ["a boolean", true],
    ["an array", [2]],
    ["an object", {}],
  ];

  it.each(invalidValues)("rejects %s as an invalid ticket count", (_label, tickets) => {
    expectDomainError(
      () => validateTicketCount(tickets, 10),
      InvalidTicketCountError,
      "INVALID_TICKET_COUNT",
    );
  });

  it.each([
    [11, 10],
    [2, 1],
    [1, 0],
  ])("rejects %p tickets when only %p seats are available", (tickets, seats) => {
    expectDomainError(
      () => validateTicketCount(tickets, seats),
      InsufficientSeatsError,
      "INSUFFICIENT_SEATS",
    );
  });

  it.each([
    [0, 0],
    [1.5, 1],
  ])("reports an invalid count before a seat shortage for %p tickets and %p seats", (tickets, seats) => {
    expectDomainError(
      () => validateTicketCount(tickets, seats),
      InvalidTicketCountError,
      "INVALID_TICKET_COUNT",
    );
  });
});