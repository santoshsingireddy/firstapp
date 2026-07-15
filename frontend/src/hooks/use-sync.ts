// Cloud sync via a backend snapshot per sync_id (last-write-wins).
import { useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KEYS } from "../store";

const API = process.env.EXPO_PUBLIC_BACKEND_URL || "";

const SYNC_ID_KEY = "sravsos:sync-id";
const SYNC_ENABLED_KEY = "sravsos:sync-enabled";
const SYNC_LAST_PUSH_HASH = "sravsos:sync-last-hash";
const SYNC_LAST_AT = "sravsos:sync-last-at";

export const ALL_KEYS = Object.values(KEYS).concat([
  "sravsos:relax-check",
  "sravsos:playlists",
  "sravsos:reminders-last",
]);

function randSyncId(): string {
  // 12-char urlsafe
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export async function getSyncId(): Promise<string | null> {
  return await AsyncStorage.getItem(SYNC_ID_KEY);
}
export async function setSyncId(id: string) {
  await AsyncStorage.setItem(SYNC_ID_KEY, id);
}
export async function ensureSyncId(): Promise<string> {
  let id = await AsyncStorage.getItem(SYNC_ID_KEY);
  if (!id) {
    id = randSyncId();
    await AsyncStorage.setItem(SYNC_ID_KEY, id);
  }
  return id;
}
export async function isSyncEnabled(): Promise<boolean> {
  const v = await AsyncStorage.getItem(SYNC_ENABLED_KEY);
  return v === "1";
}
export async function setSyncEnabled(enabled: boolean) {
  await AsyncStorage.setItem(SYNC_ENABLED_KEY, enabled ? "1" : "0");
}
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
  // simple 32-bit hash — good enough for change detection
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return String(h);
}

export async function pushNow(): Promise<{ ok: boolean; error?: string; updated_at?: string }> {
  const id = await getSyncId();
  if (!id) return { ok: false, error: "no sync id" };
  const data = await dumpAll();
  try {
    const res = await fetch(`${API}/api/sync/push`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sync_id: id, data }),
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
  const id = await getSyncId();
  if (!id) return { ok: false, error: "no sync id" };
  try {
    const res = await fetch(`${API}/api/sync/pull?sync_id=${encodeURIComponent(id)}`);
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

// Background auto-sync: every 30s check for local changes and push.
export function useAutoSync() {
  const running = useRef(false);
  useEffect(() => {
    let cancelled = false;
    let didInitialPull = false;

    const tick = async () => {
      if (cancelled || running.current) return;
      const enabled = await isSyncEnabled();
      if (!enabled) return;
      running.current = true;
      try {
        if (!didInitialPull) {
          didInitialPull = true;
          const r = await pullNow();
          // Give the app a beat to render restored data; don't push right away.
          if (r.ok) return;
        }
        // Check hash for change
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

    const first = setTimeout(tick, 2000);
    const interval = setInterval(tick, 30_000);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);
}
