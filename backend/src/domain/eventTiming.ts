import { EventAlreadyStartedError } from "./errors";

export function hasEventStarted(eventStart: Date, now: Date): boolean {
  // The start instant itself counts as started, so booking and cancelling
  // close at exactly the same moment.
  return eventStart.getTime() <= now.getTime();
}

export function assertEventNotStarted(eventStart: Date, now: Date): void {
  if (hasEventStarted(eventStart, now)) {
    throw new EventAlreadyStartedError();
  }
}