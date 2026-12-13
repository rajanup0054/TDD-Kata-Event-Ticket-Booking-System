import { ApiError } from "./apiError";
import { GENERIC_MESSAGE } from "./errorResponse";
import { getErrorMessage } from "./getErrorMessage";

describe("getErrorMessage", () => {
  it("returns the message of an ApiError", () => {
    expect(getErrorMessage(new ApiError("Not enough seats.", 409, "INSUFFICIENT_SEATS"))).toBe(
      "Not enough seats.",
    );
  });

  it.each<[string, unknown]>([
    ["a plain Error", new Error("connect ECONNREFUSED 10.0.0.5:27017")],
    ["a string", "boom"],
    ["null", null],
    ["undefined", undefined],
  ])("hides %s behind the generic message", (_label, error) => {
    expect(getErrorMessage(error)).toBe(GENERIC_MESSAGE);
  });

  it("uses a caller-supplied fallback", () => {
    expect(getErrorMessage(new Error("x"), "Could not load events.")).toBe("Could not load events.");
  });
});