import { createContext, type ReactNode, useContext } from "react";
import type { Api } from "./apiClient";

const ApiContext = createContext<Api | null>(null);

export interface ApiProviderProps {
  api: Api;
  children: ReactNode;
}

export function ApiProvider({ api, children }: ApiProviderProps) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): Api {
  const api = useContext(ApiContext);
  if (!api) {
    throw new Error("useApi must be used inside an <ApiProvider>.");
  }
  return api;
}