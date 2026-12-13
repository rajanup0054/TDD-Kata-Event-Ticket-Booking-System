import { act, renderHook, waitFor } from "@testing-library/react";
import { ApiError } from "../api/apiError";
import { GENERIC_MESSAGE } from "../api/errorResponse";
import { useAsyncData } from "./useAsyncData";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("useAsyncData", () => {
  it("starts loading without data, then provides the result", async () => {
    const { result } = renderHook(() => useAsyncData(() => Promise.resolve(["a"]), []));

    expect(result.current).toMatchObject({ loading: true, data: undefined, error: null });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual(["a"]);
  });

  it("reports an ApiError's message", async () => {
    const load = () => Promise.reject(new ApiError("Nope.", 409, "CONFLICT"));
    const { result } = renderHook(() => useAsyncData(load, []));

    await waitFor(() => expect(result.current.error).toBe("Nope."));
    expect(result.current.loading).toBe(false);
  });

  it("hides an unexpected error behind the generic or the given fallback message", async () => {
    const load = () => Promise.reject(new Error("connect ECONNREFUSED"));
    const generic = renderHook(() => useAsyncData(load, []));
    const custom = renderHook(() => useAsyncData(load, [], "Could not load."));

    await waitFor(() => expect(generic.result.current.error).toBe(GENERIC_MESSAGE));
    await waitFor(() => expect(custom.result.current.error).toBe("Could not load."));
  });

  it("keeps the old data while it reloads, then replaces it", async () => {
    const second = deferred<string>();
    const load = vi.fn().mockResolvedValueOnce("first").mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useAsyncData<string>(load, []));
    await waitFor(() => expect(result.current.data).toBe("first"));

    act(() => result.current.reload());

    expect(result.current).toMatchObject({ loading: true, data: "first" });
    await act(async () => second.resolve("second"));
    expect(result.current).toMatchObject({ loading: false, data: "second" });
  });

  it("clears an error when it reloads", async () => {
    const load = vi.fn().mockRejectedValueOnce(new ApiError("Down.", 503, "X")).mockResolvedValueOnce("ok");
    const { result } = renderHook(() => useAsyncData<string>(load, []));
    await waitFor(() => expect(result.current.error).toBe("Down."));

    act(() => result.current.reload());

    await waitFor(() => expect(result.current.data).toBe("ok"));
    expect(result.current.error).toBeNull();
  });

  it("loads again when the dependencies change, and ignores the stale result", async () => {
    const slow = deferred<string>();
    const fast = deferred<string>();
    const { result, rerender } = renderHook(
      ({ term }) => useAsyncData(() => (term === "slow" ? slow.promise : fast.promise), [term]),
      { initialProps: { term: "slow" } },
    );

    rerender({ term: "fast" });
    await act(async () => fast.resolve("fast result"));
    await act(async () => slow.resolve("slow result"));

    expect(result.current.data).toBe("fast result");
  });
});