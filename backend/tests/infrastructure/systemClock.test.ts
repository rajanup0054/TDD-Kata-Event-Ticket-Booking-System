import { SystemClock } from "../../src/infrastructure/clock/systemClock";

describe("SystemClock", () => {
  const frozenInstant = new Date("2031-01-02T03:04:05.000Z");

  beforeEach(() => {
    jest.useFakeTimers({ now: frozenInstant });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the current system time", () => {
    expect(new SystemClock().now().getTime()).toBe(frozenInstant.getTime());
  });

  it("follows the system time as it moves forward", () => {
    const clock = new SystemClock();

    jest.advanceTimersByTime(5_000);

    expect(clock.now().getTime()).toBe(frozenInstant.getTime() + 5_000);
  });
});