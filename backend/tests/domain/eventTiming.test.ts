import { assertEventNotStarted } from "../../src/domain/eventTiming";
import { EventAlreadyStartedError } from "../../src/domain/errors";
import { expectDomainError } from "../helpers/expectDomainError";
import { NOW, fromNow } from "../helpers/builders";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("assertEventNotStarted", () => {
  it("accepts an event starting one millisecond from now", () => {
    expect(() => assertEventNotStarted(fromNow(1), NOW)).not.toThrow();
  });

  it("accepts an event starting days from now", () => {
    expect(() => assertEventNotStarted(fromNow(3 * DAY_MS), NOW)).not.toThrow();
  });

  it("rejects an event starting exactly now, comparing by time rather than reference", () => {
    const sameInstant = new Date(NOW.getTime());
    expectDomainError(
      () => assertEventNotStarted(sameInstant, NOW),
      EventAlreadyStartedError,
      "EVENT_ALREADY_STARTED",
    );
  });

  it("rejects an event that started one millisecond ago", () => {
    expectDomainError(
      () => assertEventNotStarted(fromNow(-1), NOW),
      EventAlreadyStartedError,
      "EVENT_ALREADY_STARTED",
    );
  });

  it("rejects an event that started long ago", () => {
    expectDomainError(
      () => assertEventNotStarted(fromNow(-30 * DAY_MS), NOW),
      EventAlreadyStartedError,
      "EVENT_ALREADY_STARTED",
    );
  });
});