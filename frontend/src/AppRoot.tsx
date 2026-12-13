import { type ReactElement, useState } from "react";
import type { Api } from "./api/apiClient";
import { ApiProvider } from "./api/ApiContext";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { notifySessionExpired } from "./auth/sessionExpiry";
import type { SessionStore } from "./auth/sessionStore";

export interface ApiHooks {
  getToken: () => string | null;
  /** Called when the API rejects a request that carried a token with 401. */
  onUnauthorized: () => void;
}

export type CreateApi = (hooks: ApiHooks) => Api;

export interface AppRootProps {
  sessionStore: SessionStore;
  createApi: CreateApi;
}

// Must be rendered inside a router.
export function AppRoot({ sessionStore, createApi }: AppRootProps): ReactElement {
  // Created once: the API object must stay the same for the app's lifetime.
  const [api] = useState(() =>
    createApi({
      getToken: () => sessionStore.load()?.token ?? null,
      onUnauthorized: notifySessionExpired,
    }),
  );

  return (
    <ApiProvider api={api}>
      <AuthProvider sessionStore={sessionStore}>
        <App />
      </AuthProvider>
    </ApiProvider>
  );
}