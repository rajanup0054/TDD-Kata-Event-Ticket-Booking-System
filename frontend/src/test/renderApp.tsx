import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {type ApiHooks, AppRoot, type CreateApi } from "../AppRoot";
import type { Session } from "../auth/sessionStore";
import { createFakeApi, type FakeApi } from "./fakeApi";
import { createMemorySessionStore } from "./memorySessionStore";

export interface RenderAppOptions {
  route?: string;
  api?: FakeApi;
  /** The session already stored when the app starts; null means signed out. */
  session?: Session | null;
}

// The events page loads its data as soon as a signed-in user lands on it. Auth
// tests do not care which call it makes, so both read methods return nothing.
export function createFakeApiWithEmptyCatalog(): FakeApi {
  const api = createFakeApi();
  api.listEvents.mockResolvedValue([]);
  api.searchEvents.mockResolvedValue([]);
  return api;
}

export function renderApp({ route = "/", api = createFakeApi(), session = null }: RenderAppOptions = {}) {
  const sessionStore = createMemorySessionStore(session);

  let hooks: ApiHooks | undefined;
  const createApi: CreateApi = (received) => {
    hooks = received;
    return api;
  };
  const apiHooks = (): ApiHooks => {
    if (!hooks) {
      throw new Error("AppRoot never called createApi, so there are no API hooks to use.");
    }
    return hooks;
  };

  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[route]}>
      <AppRoot sessionStore={sessionStore} createApi={createApi} />
    </MemoryRouter>,
  );

  return {
    user,
    api,
    sessionStore,
    /** What the API layer would send as the bearer token right now. */
    getToken: () => apiHooks().getToken(),
    /** Simulates the API layer reporting a 401 on a request that carried a token. */
    expireSession: () => act(() => apiHooks().onUnauthorized()),
  };
}