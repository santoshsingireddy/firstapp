# SravsOS — Personal Wellness & Life Companion

## Overview
SravsOS is a beautiful, minimal, single-user personal companion focused on wellness, journaling, reading, and productivity. Built as an Expo mobile app that also renders as a responsive web app via react-native-web.

## Tech Stack
- Expo 54 / React Native 0.81 (renders on web via react-native-web)
- Expo Router (file-based routing)
- TypeScript
- AsyncStorage for local persistence (no backend / no auth)
- react-native-draggable-flatlist for task drag & drop
- react-native-reanimated + gesture-handler
- Custom pure-RN chart primitives (bar, progress)
- Fraunces (display serif) + Nunito (body sans) fonts via expo-font

## Design System
- Soft pastel palette (sage, lavender, blush pink, cream)
- Light & Dark themes with system preference support
- Rounded cards, generous spacing, calm scrapbook feel
- Reusable components: Card, Button, Chip, ChipRow, Input, ProgressBar, BarChart, LikertSlider, BottomModal, Toast, ScreenHeader

## Feature Modules
1. **Dashboard** — greeting, daily quote, wellness/water/sleep KPIs, mood check-in, today's tasks, currently reading, habits carousel, quick actions.
2. **Journal** — daily / gratitude / reflection entries with tags, mood-before/after, create/edit/delete.
3. **Wellness** — daily log (mood, stress, energy, sleep, water, self-care activities, notes) + trend charts (7-day mood, energy vs stress, sleep, water).
4. **Reading Corner** — books in Want/Reading/Finished, page progress, mark-as-finished, saved quotes, per-book notes, yearly reading goal & streak.
5. **Task Manager** — Today / Upcoming / Completed views, priority, due date, notes, edit, delete, long-press-to-reorder drag & drop.
6. **Habits** — custom habits (name/icon/color), 6 default habits seed, one-tap toggle, streak counter, 30-day grid heatmap, monthly completion %.
7. **Goals** — life goals with description, target date, milestones checklist, auto progress from milestones, celebration state at 100%.
8. **Self-Care Corner** — rotating affirmations, animated 4-2-4 breathing exercise, relaxation checklist, comfort playlist notes, happy-memories gallery.
9. **Wellness Support (Migraine log)** — date, severity 1-10, duration, triggers, medication, recovery, notes + severity chart & top-triggers pattern chart.
10. **Analytics** — wellness score, productivity score, habit completion %, reading goal card, mood/sleep/water trend charts, per-habit streak list.
11. **Global Search** — across journal, tasks, books, goals, reading notes, quotes.
12. **Settings** — profile (name, water goal, reading goal), theme (light/dark/system), font size scaling (90%–130%), 5 reminder toggles, JSON data export (browser download), clear-all wipe.

## Data (all local, AsyncStorage)
Keys: `sravsos:tasks`, `sravsos:journal`, `sravsos:mood`, `sravsos:habits`, `sravsos:habit-logs`, `sravsos:books`, `sravsos:book-quotes`, `sravsos:book-notes`, `sravsos:migraines`, `sravsos:goals`, `sravsos:memories`, `sravsos:settings`, `sravsos:relax-check`, `sravsos:playlists`, `sravsos:settings:theme`, `sravsos:settings:fontScale`.

## No Auth
Single-user local app. No backend for feature data. Backend template remains as `/api/status` health endpoints only.

## Navigation
Bottom tabs: Home · Journal · Wellness · Reading · More.
Sub-routes: `/tasks`, `/habits`, `/goals`, `/self-care`, `/wellness-support`, `/analytics`, `/search`, `/settings`.

## Testing Status
Frontend end-to-end tested by testing agent — all flows PASS. Persistence verified across reloads. Dark theme applies globally.
