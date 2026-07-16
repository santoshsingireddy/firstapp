// Auth context — JWT token + user, backed by AsyncStorage.
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API = process.env.EXPO_PUBLIC_BACKEND_URL || "";
export const AUTH_TOKEN_KEY = "sravsos:auth-token";
export const AUTH_USER_KEY = "sravsos:auth-user";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  created_at: string;
};

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  isLoading: boolean;
};

type AuthContextValue = AuthState & {
  register: (email: string, password: string, name?: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function saveSession(token: string, user: AuthUser) {
  await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

async function clearSession() {
  await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
  await AsyncStorage.removeItem(AUTH_USER_KEY);
}

// Clear all user data (used on logout / register per user's "start fresh" preference).
// Keeps only the theme/font-size prefs since those are UI, not personal data.
export async function wipeUserData() {
  const keys = await AsyncStorage.getAllKeys();
  const keep = new Set([
    "sravsos:settings:theme",
    "sravsos:settings:fontScale",
    AUTH_TOKEN_KEY,
    AUTH_USER_KEY,
  ]);
  const toRemove = keys.filter((k) => k.startsWith("sravsos:") && !keep.has(k));
  if (toRemove.length) await AsyncStorage.multiRemove(toRemove);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ token: null, user: null, isLoading: true });

  const bootstrap = useCallback(async () => {
    try {
      const [token, userRaw] = await Promise.all([
        AsyncStorage.getItem(AUTH_TOKEN_KEY),
        AsyncStorage.getItem(AUTH_USER_KEY),
      ]);
      let user: AuthUser | null = null;
      if (userRaw) {
        try { user = JSON.parse(userRaw); } catch {}
      }
      if (token) {
        // Validate against backend
        try {
          const res = await fetch(`${API}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            user = await res.json();
            if (user) await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
            setState({ token, user, isLoading: false });
            return;
          }
          // Token invalid → clear
          await clearSession();
        } catch {
          // Network error — keep cached session for offline-friendly UX
          setState({ token, user, isLoading: false });
          return;
        }
      }
      setState({ token: null, user: null, isLoading: false });
    } catch {
      setState({ token: null, user: null, isLoading: false });
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    try {
      const res = await fetch(`${API}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        return { ok: false, error: body.detail || `HTTP ${res.status}` };
      }
      const data = await res.json();
      // User chose "start fresh and discard" on account creation — wipe any pre-account local data.
      await wipeUserData();
      await saveSession(data.access_token, data.user);
      setState({ token: data.access_token, user: data.user, isLoading: false });
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || "network error" };
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        return { ok: false, error: body.detail || `HTTP ${res.status}` };
      }
      const data = await res.json();
      // Wipe any previous account's local data before signing in a new user.
      await wipeUserData();
      await saveSession(data.access_token, data.user);
      setState({ token: data.access_token, user: data.user, isLoading: false });
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || "network error" };
    }
  }, []);

  const logout = useCallback(async () => {
    await wipeUserData();
    await clearSession();
    setState({ token: null, user: null, isLoading: false });
  }, []);

  const refreshMe = useCallback(async () => {
    if (!state.token) return;
    try {
      const res = await fetch(`${API}/api/auth/me`, {
        headers: { Authorization: `Bearer ${state.token}` },
      });
      if (res.ok) {
        const user = await res.json();
        await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
        setState((s) => ({ ...s, user }));
      }
    } catch {}
  }, [state.token]);

  return (
    <AuthContext.Provider value={{ ...state, register, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

// Fetch helper that attaches Bearer token from AsyncStorage.
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
