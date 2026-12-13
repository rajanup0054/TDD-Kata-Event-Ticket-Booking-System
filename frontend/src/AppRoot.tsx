import type { ReactElement } from "react";
import type { Api } from "./api/apiClient";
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
export function AppRoot(_props: AppRootProps): ReactElement | null {
  return null;
}