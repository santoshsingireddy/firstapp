// Web Push subscription helper. Registers a service worker at /sw.js and
// subscribes to push using the backend VAPID public key.
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KEYS, Settings, DEFAULT_SETTINGS } from "../store";

const API = process.env.EXPO_PUBLIC_BACKEND_URL || "";
const PUSH_ENDPOINT_KEY = "sravsos:push-endpoint";

function isBrowser() {
  return (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isBrowser()) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    return reg;
  } catch (e) {
    console.warn("SW registration failed", e);
    return null;
  }
}

export async function isPushSubscribed(): Promise<boolean> {
  if (!isBrowser()) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return !!sub;
  } catch {
    return false;
  }
}

async function fetchPublicKey(): Promise<string | null> {
  try {
    const res = await fetch(`${API}/api/push/public-key`);
    if (!res.ok) return null;
    const body = await res.json();
    return body.public_key || null;
  } catch {
    return null;
  }
}

async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.settings);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

async function loadSyncId(): Promise<string | null> {
  return await AsyncStorage.getItem("sravsos:sync-id");
}

function subscriptionToJSON(sub: any) {
  const j = sub.toJSON();
  return {
    endpoint: j.endpoint as string,
    keys: {
      p256dh: j.keys.p256dh as string,
      auth: j.keys.auth as string,
    },
  };
}

/**
 * Full flow: request permission, register SW, subscribe, POST subscription
 * to backend with the current reminder toggles and timezone offset.
 */
export async function enableBackgroundPush(): Promise<{ ok: boolean; error?: string }> {
  if (!isBrowser()) return { ok: false, error: "not supported on this device" };

  // Permission
  const permission = await (window as any).Notification.requestPermission();
  if (permission !== "granted") return { ok: false, error: "permission " + permission };

  const publicKey = await fetchPublicKey();
  if (!publicKey) return { ok: false, error: "could not fetch VAPID key" };

  const reg = await registerServiceWorker();
  if (!reg) return { ok: false, error: "service worker unavailable" };

  let sub: PushSubscription | null = await reg.pushManager.getSubscription();
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as any,
      });
    } catch (e: any) {
      return { ok: false, error: e?.message || "subscribe failed" };
    }
  }

  const json = subscriptionToJSON(sub);
  const settings = await loadSettings();
  const syncId = await loadSyncId();
  const body = {
    endpoint: json.endpoint,
    keys: json.keys,
    reminders: {
      notifyWater: !!settings.notifyWater,
      notifySleep: !!settings.notifySleep,
      notifyJournal: !!settings.notifyJournal,
      notifyRead: !!settings.notifyRead,
      notifyHabits: !!settings.notifyHabits,
    },
    timezone_offset_minutes: new Date().getTimezoneOffset(),
    user_name: settings.userName || "Sravs",
    sync_id: syncId,
  };
  try {
    const res = await fetch(`${API}/api/push/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    await AsyncStorage.setItem(PUSH_ENDPOINT_KEY, json.endpoint);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "network error" };
  }
}

export async function disableBackgroundPush(): Promise<{ ok: boolean }> {
  if (!isBrowser()) return { ok: false };
  const endpoint = await AsyncStorage.getItem(PUSH_ENDPOINT_KEY);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch {}
  if (endpoint) {
    try {
      await fetch(`${API}/api/push/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
    } catch {}
  }
  await AsyncStorage.removeItem(PUSH_ENDPOINT_KEY);
  return { ok: true };
}

export async function sendServerTest(): Promise<{ ok: boolean; error?: string }> {
  const endpoint = await AsyncStorage.getItem(PUSH_ENDPOINT_KEY);
  if (!endpoint) return { ok: false, error: "not subscribed" };
  try {
    const res = await fetch(`${API}/api/push/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint, title: "✿ Sravs", body: "Background delivery works." }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "network error" };
  }
}

/**
 * Re-push the current settings to the backend so scheduled reminders reflect
 * the latest toggles. Safe to call whenever settings change.
 */
export async function syncPushPreferences(): Promise<void> {
  if (!isBrowser()) return;
  const endpoint = await AsyncStorage.getItem(PUSH_ENDPOINT_KEY);
  if (!endpoint) return;
  const settings = await loadSettings();
  const syncId = await loadSyncId();
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    const json = subscriptionToJSON(sub);
    await fetch(`${API}/api/push/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        reminders: {
          notifyWater: !!settings.notifyWater,
          notifySleep: !!settings.notifySleep,
          notifyJournal: !!settings.notifyJournal,
          notifyRead: !!settings.notifyRead,
          notifyHabits: !!settings.notifyHabits,
        },
        timezone_offset_minutes: new Date().getTimezoneOffset(),
        user_name: settings.userName || "Sravs",
        sync_id: syncId,
      }),
    });
  } catch {}
}
