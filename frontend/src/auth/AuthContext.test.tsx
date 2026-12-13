import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { ApiProvider } from "../api/ApiContext";
import { ApiError } from "../api/apiError";
import { aSession, anAdmin } from "../test/factories";
import { createFakeApi } from "../test/fakeApi";
import { createMemorySessionStore } from "../test/memorySessionStore";
import { AuthProvider, useAuth } from "./AuthContext";
import type { Session } from "./sessionStore";

const CREDENTIALS = { email: "alice@example.com", password: "s3cret-passw0rd" };

function renderAuth(session: Session | null = null) {
  const api = createFakeApi();
  const sessionStore = createMemorySessionStore(session);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider api={api}>
      <AuthProvider sessionStore={sessionStore}>{children}</AuthProvider>
    </ApiProvider>
  );
  return { api, sessionStore, ...renderHook(() => useAuth(), { wrapper }) };
}

describe("AuthProvider", () => {
  it("starts signed out when the store is empty", () => {
    const { result } = renderAuth();

    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);
  });

  it("starts signed in as a regular user from a stored session", () => {
    const session = aSession();

    const { result } = renderAuth(session);

    expect(result.current.user).toEqual(session.user);
    expect(result.current.isAdmin).toBe(false);
  });

  it("reports an admin", () => {
    const { result } = renderAuth(aSession({ user: anAdmin() }));

    expect(result.current.isAdmin).toBe(true);
  });

  it("stores the session and exposes the user after login", async () => {
    const session = aSession();
    const { result, api, sessionStore } = renderAuth();
    api.login.mockResolvedValue(session);

    await act(async () => {
      await result.current.login(CREDENTIALS);
    });

    expect(result.current.user).toEqual(session.user);
    expect(sessionStore.load()).toEqual(session);
  });

  it("passes a failed login on to the caller and stays signed out", async () => {
    const { result, api, sessionStore } = renderAuth();
    api.register.mockRejectedValue(new ApiError("Taken.", 409, "EMAIL_ALREADY_REGISTERED"));

    await act(async () => {
      await expect(result.current.register(CREDENTIALS)).rejects.toThrow("Taken.");
    });

    expect(result.current.user).toBeNull();
    expect(sessionStore.load()).toBeNull();
  });

  it("fails with a clear message outside a provider", () => {
    // React logs the error it re-throws, which would clutter the test output.
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);

    log.mockRestore();
  });
});