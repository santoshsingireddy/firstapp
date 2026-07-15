// Browser Notification API-based reminders. Runs a lightweight polling
// scheduler while the app is open (web only). Fires each reminder at most
// once per day, keyed by localStorage.
import { useEffect } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KEYS, Settings, DEFAULT_SETTINGS } from "../store";

type ReminderKey = "notifyWater" | "notifySleep" | "notifyJournal" | "notifyRead" | "notifyHabits";

// Fixed daily times (24h clock). Water fires multiple times a day.
const SCHEDULE: { key: ReminderKey; label: string; body: string; hours: number[]; icon: string }[] = [
  { key: "notifyWater", label: "Sip some water ✿", body: "Take a moment for a glass. Your body will thank you.", hours: [10, 13, 16, 19], icon: "💧" },
  { key: "notifyHabits", label: "Habits check-in", body: "Little kindnesses, daily. Ready for today?", hours: [9], icon: "🌿" },
  { key: "notifyRead", label: "Reading corner", body: "A quiet 10 minutes with your book?", hours: [20], icon: "📖" },
  { key: "notifyJournal", label: "Journal time", body: "How was your day, Sravs? A soft place to land.", hours: [21], icon: "🕯️" },
  { key: "notifySleep", label: "Wind down", body: "Time to slow down. Sweet dreams soon.", hours: [22], icon: "🌙" },
];

const STORAGE_LAST = "sravsos:reminders-last"; // { key: "YYYY-MM-DD-HH" }

function isBrowser() {
  return Platform.OS === "web" && typeof window !== "undefined" && typeof (window as any).Notification !== "undefined";
}

function todayHourKey(hour: number) {
  const d = new Date();
  const iso = d.toISOString().slice(0, 10);
  return `${iso}-${hour}`;
}

async function readLast(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_LAST);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function writeLast(v: Record<string, string>) {
  await AsyncStorage.setItem(STORAGE_LAST, JSON.stringify(v));
}

async function readSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.settings);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function fireLocalNotification(title: string, body: string) {
  if (!isBrowser()) return;
  const N = (window as any).Notification;
  if (N.permission === "granted") {
    try {
      new N(title, { body, silent: false });
    } catch {}
  }
}

export async function requestNotificationPermission(): Promise<"granted" | "denied" | "default"> {
  if (!isBrowser()) return "denied";
  const N = (window as any).Notification;
  if (N.permission === "granted") return "granted";
  if (N.permission === "denied") return "denied";
  try {
    return await N.requestPermission();
  } catch {
    return "denied";
  }
}

export function useReminders() {
  useEffect(() => {
    if (!isBrowser()) return;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      const N = (window as any).Notification;
      if (N.permission !== "granted") return;

      const now = new Date();
      const hour = now.getHours();
      const minute = now.getMinutes();
      // Only fire in first 5 min of the scheduled hour to avoid duplicate windows
      if (minute > 5) return;

      const settings = await readSettings();
      const last = await readLast();
      let changed = false;

      for (const item of SCHEDULE) {
        if (!settings[item.key]) continue;
        if (!item.hours.includes(hour)) continue;
        const key = `${item.key}:${todayHourKey(hour)}`;
        if (last[key]) continue;
        fireLocalNotification(`${item.icon} ${item.label}`, item.body);
        last[key] = new Date().toISOString();
        changed = true;
      }
      if (changed) await writeLast(last);
    };

    // Run once shortly after mount, then every 60s
    const first = setTimeout(tick, 3000);
    const interval = setInterval(tick, 60_000);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);
}
