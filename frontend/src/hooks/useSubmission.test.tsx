import { act, renderHook } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { GENERIC_MESSAGE } from "../api/errorResponse";
import { useSubmission } from "./useSubmission";

describe("useSubmission", () => {
  it("starts idle", () => {
    const { result } = renderHook(() => useSubmission());

    expect(result.current).toMatchObject({ busy: false, error: null });
  });

  it("is busy while the action runs and idle afterwards", async () => {
    let finish!: () => void;
    const { result } = renderHook(() => useSubmission());

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.submit(() => new Promise<void>((resolve) => (finish = resolve)));
    });
    expect(result.current.busy).toBe(true);

    await act(async () => {
      finish();
      await pending;
    });

    expect(result.current).toMatchObject({ busy: false, error: null });
  });

  it("turns an ApiError into its message instead of rejecting", async () => {
    const { result } = renderHook(() => useSubmission());

    await act(() => result.current.submit(() => Promise.reject(new ApiError("Taken.", 409, "CONFLICT"))));

    expect(result.current).toMatchObject({ busy: false, error: "Taken." });
  });

  it("hides an unexpected error behind the generic message", async () => {
    const { result } = renderHook(() => useSubmission());

    await act(() => result.current.submit(() => Promise.reject(new Error("connect ECONNREFUSED"))));

    expect(result.current.error).toBe(GENERIC_MESSAGE);
  });

  it("clears the previous error when it starts again", async () => {
    const { result } = renderHook(() => useSubmission());
    await act(() => result.current.submit(() => Promise.reject(new ApiError("Taken.", 409, "CONFLICT"))));

    await act(() => result.current.submit(() => Promise.resolve()));

    expect(result.current.error).toBeNull();
  });

  it("lets the caller set a message from its own checks", () => {
    const { result } = renderHook(() => useSubmission());

    act(() => result.current.setError("Enter a number."));

    expect(result.current.error).toBe("Enter a number.");
  });
});