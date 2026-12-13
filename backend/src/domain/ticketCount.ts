import { InsufficientSeatsError, InvalidTicketCountError } from "./errors";

function isWholeNumberAtLeastOne(value: unknown): value is number {
  // Number.isInteger is false for strings, null, booleans, arrays, NaN and
  // +/-Infinity, so no separate checks are needed for those.
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

export function validateTicketCount(tickets: unknown, seatsAvailable: number): number {
  if (!isWholeNumberAtLeastOne(tickets)) {
    throw new InvalidTicketCountError();
  }
  if (tickets > seatsAvailable) {
    throw new InsufficientSeatsError();
  }
  return tickets;
}