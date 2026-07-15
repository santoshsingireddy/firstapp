import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Global in-memory cache + subscribers so multiple screens stay in sync
const cache: Record<string, any> = {};
const subs: Record<string, Set<(v: any) => void>> = {};

function notify<T>(key: string, value: T) {
  cache[key] = value;
  const s = subs[key];
  if (s) s.forEach((fn) => fn(value));
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export function usePersistent<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => (cache[key] !== undefined ? cache[key] : initial));
  const initialRef = useRef(initial);

  useEffect(() => {
    if (!subs[key]) subs[key] = new Set();
    const listener = (v: T) => setValue(v);
    subs[key].add(listener);

    if (cache[key] === undefined) {
      AsyncStorage.getItem(key).then((raw) => {
        if (raw != null) {
          try {
            const parsed = JSON.parse(raw);
            cache[key] = parsed;
            setValue(parsed);
            subs[key]?.forEach((fn) => fn !== listener && fn(parsed));
          } catch {}
        } else {
          cache[key] = initialRef.current;
        }
      });
    }
    return () => {
      subs[key]?.delete(listener);
    };
  }, [key]);

  const update = useCallback(
    (v: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
        notify(key, next);
        return next;
      });
    },
    [key]
  );

  return [value, update];
}

// -------- Types --------
export type Task = {
  id: string;
  title: string;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string; // ISO
  status: 'todo' | 'done';
  notes?: string;
  createdAt: string;
};

export type JournalEntry = {
  id: string;
  date: string; // ISO date
  title?: string;
  body: string;
  type: 'daily' | 'gratitude' | 'reflection';
  moodBefore?: number; // 1-5
  moodAfter?: number;
  tags: string[];
  photo?: string; // base64
  createdAt: string;
};

export type MoodEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  mood: number; // 1-5
  stress: number; // 1-5
  energy: number; // 1-5
  sleep: number; // hours
  water: number; // glasses
  selfCare: string[]; // tags
  note?: string;
};

export type Habit = {
  id: string;
  name: string;
  icon: string;
  color: string;
  createdAt: string;
};

export type HabitLog = { habitId: string; date: string }; // YYYY-MM-DD

export type Book = {
  id: string;
  title: string;
  author?: string;
  cover?: string;
  status: 'want' | 'reading' | 'finished';
  totalPages?: number;
  pagesRead?: number;
  startedAt?: string;
  finishedAt?: string;
  rating?: number;
};

export type BookQuote = { id: string; bookId?: string; text: string; author?: string; createdAt: string };
export type BookNote = { id: string; bookId: string; text: string; page?: number; createdAt: string };

export type Migraine = {
  id: string;
  date: string;
  severity: number; // 1-10
  duration: number; // hours
  triggers: string[];
  medication?: string;
  recovery?: string;
  notes?: string;
};

export type Goal = {
  id: string;
  title: string;
  description?: string;
  progress: number; // 0-100
  milestones: { id: string; text: string; done: boolean }[];
  linkedTaskIds: string[];
  createdAt: string;
  targetDate?: string;
};

export type Memory = {
  id: string;
  title: string;
  note?: string;
  photo?: string;
  date: string;
};

export type Settings = {
  userName: string;
  notifyWater: boolean;
  notifySleep: boolean;
  notifyJournal: boolean;
  notifyRead: boolean;
  notifyHabits: boolean;
  waterGoal: number;
  readingGoalYear: number;
  fontScale: number;
};

export const DEFAULT_SETTINGS: Settings = {
  userName: 'friend',
  notifyWater: true,
  notifySleep: true,
  notifyJournal: true,
  notifyRead: true,
  notifyHabits: true,
  waterGoal: 8,
  readingGoalYear: 12,
  fontScale: 1,
};

export const KEYS = {
  tasks: 'sravsos:tasks',
  journal: 'sravsos:journal',
  mood: 'sravsos:mood',
  habits: 'sravsos:habits',
  habitLogs: 'sravsos:habit-logs',
  books: 'sravsos:books',
  bookQuotes: 'sravsos:book-quotes',
  bookNotes: 'sravsos:book-notes',
  migraines: 'sravsos:migraines',
  goals: 'sravsos:goals',
  memories: 'sravsos:memories',
  settings: 'sravsos:settings',
};

export const uid = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export const todayISO = () => new Date().toISOString().slice(0, 10);
