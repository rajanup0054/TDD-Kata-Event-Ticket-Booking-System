import { notifySessionExpired, onSessionExpired } from "./sessionExpiry";

describe("session expiry signal", () => {
  it("tells every subscriber", () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = onSessionExpired(first);
    const stopSecond = onSessionExpired(second);

    notifySessionExpired();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    stopSecond();
  });

  it("stops telling a subscriber that unsubscribed", () => {
    const listener = vi.fn();
    const stop = onSessionExpired(listener);

    stop();
    notifySessionExpired();

    expect(listener).not.toHaveBeenCalled();
  });

  it("does nothing when nobody is listening", () => {
    expect(() => notifySessionExpired()).not.toThrow();
  });
});