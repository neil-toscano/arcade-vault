"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { readUser, writeUser, type StoredUser } from "@/lib/storage";

type UserContextValue = {
  user: StoredUser | null;
  login: (user: StoredUser) => void;
  logout: () => void;
};

const UserContext = createContext<UserContextValue | null>(null);

// Store mínimo sobre localStorage: snapshot cacheado para que sea estable entre renders.
const listeners = new Set<() => void>();
let cached: StoredUser | null | undefined;

function getSnapshot(): StoredUser | null {
  if (cached === undefined) cached = readUser();
  return cached;
}

function getServerSnapshot(): StoredUser | null {
  return null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === "av_user") {
      cached = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function setUser(user: StoredUser | null) {
  writeUser(user);
  cached = user;
  listeners.forEach((l) => l());
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const login = useCallback((u: StoredUser) => setUser(u), []);
  const logout = useCallback(() => setUser(null), []);
  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser debe usarse dentro de <UserProvider>");
  return ctx;
}
