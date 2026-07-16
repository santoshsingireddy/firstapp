// Cloud sync — per-account snapshot (last-write-wins). Requires auth.
import { useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KEYS } from "../store";
import { authFetch, AUTH_TOKEN_KEY } from "../ctx/auth";

const API = process.env.EXPO_PUBLIC_BACKEND_URL || "";

const SYNC_LAST_PUSH_HASH = "sravsos:sync-last-hash";
const SYNC_LAST_AT = "sravsos:sync-last-at";

export const ALL_KEYS = Object.values(KEYS).concat([
  "sravsos:relax-check",
  "sravsos:playlists",
  "sravsos:reminders-last",
]);

export async function getLastSyncAt(): Promise<string | null> {
  return AsyncStorage.getItem(SYNC_LAST_AT);
}

async function dumpAll(): Promise<Record<string, any>> {
  const out: Record<string, any> = {};
  for (const k of ALL_KEYS) {
    const raw = await AsyncStorage.getItem(k);
    if (raw != null) {
      try { out[k] = JSON.parse(raw); } catch { out[k] = raw; }
    }
  }
  return out;
}

async function restoreAll(data: Record<string, any>) {
  for (const k of ALL_KEYS) {
    if (k in data) {
      await AsyncStorage.setItem(k, JSON.stringify(data[k]));
    }
  }
}

function stableStringify(obj: any): string {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return "[" + obj.map(stableStringify).join(",") + "]";
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",") + "}";
}

async function shortHash(s: string): Promise<string> {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return String(h);
}

async function hasToken(): Promise<boolean> {
  return !!(await AsyncStorage.getItem(AUTH_TOKEN_KEY));
}

export async function pushNow(): Promise<{ ok: boolean; error?: string; updated_at?: string }> {
  if (!(await hasToken())) return { ok: false, error: "not signed in" };
  const data = await dumpAll();
  try {
    const res = await authFetch(`${API}/api/sync/push`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const body = await res.json();
    const hash = await shortHash(stableStringify(data));
    await AsyncStorage.setItem(SYNC_LAST_PUSH_HASH, hash);
    await AsyncStorage.setItem(SYNC_LAST_AT, body.updated_at || new Date().toISOString());
    return { ok: true, updated_at: body.updated_at };
  } catch (e: any) {
    return { ok: false, error: e?.message || "network error" };
  }
}

export async function pullNow(): Promise<{ ok: boolean; error?: string; restored?: boolean }> {
  if (!(await hasToken())) return { ok: false, error: "not signed in" };
  try {
    const res = await authFetch(`${API}/api/sync/pull`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const body = await res.json();
    if (!body.data) return { ok: true, restored: false };
    await restoreAll(body.data);
    await AsyncStorage.setItem(SYNC_LAST_AT, body.updated_at || new Date().toISOString());
    return { ok: true, restored: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "network error" };
  }
}

// Background auto-sync: pulls on first tick when signed in, then pushes on change every 30s.
export function useAutoSync() {
  const running = useRef(false);
  const didInitialPull = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      if (cancelled || running.current) return;
      if (!(await hasToken())) return;
      running.current = true;
      try {
        if (!didInitialPull.current) {
          didInitialPull.current = true;
          const r = await pullNow();
          if (r.ok) return;
        }
        const data = await dumpAll();
        const hash = await shortHash(stableStringify(data));
        const prev = await AsyncStorage.getItem(SYNC_LAST_PUSH_HASH);
        if (prev !== hash) {
          await pushNow();
        }
      } finally {
        running.current = false;
      }
    };

    const first = setTimeout(tick, 2500);
    const interval = setInterval(tick, 30_000);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);
}

// Called on logout to allow next login to re-pull cleanly.
export async function resetSyncState() {
  await AsyncStorage.multiRemove([SYNC_LAST_PUSH_HASH, SYNC_LAST_AT]);
}
