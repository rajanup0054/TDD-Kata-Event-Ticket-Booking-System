import { renderHook } from "@testing-library/react";
import { type ReactNode } from "react";
import { createFakeApi } from "../test/fakeApi";
import { ApiProvider, useApi } from "./ApiContext";

describe("ApiContext", () => {
  it("gives components the api passed to the provider", () => {
    const api = createFakeApi();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ApiProvider api={api}>{children}</ApiProvider>
    );

    const { result } = renderHook(() => useApi(), { wrapper });

    expect(result.current).toBe(api);
  });

  it("fails with a clear message outside a provider", () => {
    // React logs the error it re-throws, which would clutter the test output.
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(() => useApi())).toThrow(/ApiProvider/);

    log.mockRestore();
  });

  it("makes an unstubbed fake method fail loudly", async () => {
    await expect(createFakeApi().listEvents()).rejects.toThrow(/not stubbed/);
  });
});