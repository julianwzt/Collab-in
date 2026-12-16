"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearStoredSession, getStoredToken, getStoredUser, setStoredSession } from "@/lib/api";
import type { User } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  unreadNotifications: number;
  refreshUser: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setSession: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: true,
  unreadNotifications: 0,
  refreshUser: async () => {},
  refreshUnreadCount: async () => {},
  setSession: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    const tk = getStoredToken();
    if (!tk) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await apiFetch<{ unreadCount: number }>("/api/v1/notifications/unread");
      setUnreadNotifications(data?.unreadCount || 0);
    } catch {
      // ignore silent polling errors
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const tk = getStoredToken();
    if (!tk) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }
    try {
      const current = await apiFetch<User>("/api/v1/users/current");
      setToken(tk);
      setUser(current);
      setStoredSession(tk, current);
      await refreshUnreadCount();
    } catch {
      clearStoredSession();
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    const cachedToken = getStoredToken();
    const cachedUser = getStoredUser<User>();
    if (cachedToken && cachedUser) {
      setToken(cachedToken);
      setUser(cachedUser);
    }
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!token) return;
    const id = setInterval(() => {
      refreshUnreadCount();
    }, 20000);
    return () => clearInterval(id);
  }, [token, refreshUnreadCount]);

  const setSession = useCallback(
    (newToken: string, newUser: User) => {
      setStoredSession(newToken, newUser);
      setToken(newToken);
      setUser(newUser);
      refreshUnreadCount();
    },
    [refreshUnreadCount]
  );

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadNotifications,
        refreshUser,
        refreshUnreadCount,
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
