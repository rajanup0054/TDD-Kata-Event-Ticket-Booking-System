import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useApi } from "../api/ApiContext";
import type { Credentials } from "../api/apiClient";
import type { User } from "../types";
import { onSessionExpired } from "./sessionExpiry";
import type { Session, SessionStore } from "./sessionStore";

export interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  /** Rejects with the API's error, so the calling form can show it. */
  login(credentials: Credentials): Promise<void>;
  register(credentials: Credentials): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  sessionStore: SessionStore;
  children: ReactNode;
}

export function AuthProvider({ sessionStore, children }: AuthProviderProps) {
  const api = useApi();
  const [session, setSession] = useState<Session | null>(() => sessionStore.load());

  // The store is written first: the very next request must already carry the token.
  const startSession = useCallback(
    (next: Session) => {
      sessionStore.save(next);
      setSession(next);
    },
    [sessionStore],
  );

  const endSession = useCallback(() => {
    sessionStore.clear();
    setSession(null);
  }, [sessionStore]);

  useEffect(() => onSessionExpired(endSession), [endSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.role === "admin",
      login: async (credentials) => startSession(await api.login(credentials)),
      register: async (credentials) => startSession(await api.register(credentials)),
      logout: endSession,
    }),
    [session, api, startSession, endSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside an <AuthProvider>.");
  }
  return value;
}