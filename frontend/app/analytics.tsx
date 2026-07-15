import React, { useMemo } from "react";
import { View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, spacing } from "@/src/theme";
import { Text, Card, ScreenHeader, BarChart, ProgressBar, Screen } from "@/src/components/ui";
import { usePersistent, KEYS, MoodEntry, Task, HabitLog, Habit, Book, Settings, DEFAULT_SETTINGS } from "@/src/store";

export default function AnalyticsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [mood] = usePersistent<MoodEntry[]>(KEYS.mood, []);
  const [tasks] = usePersistent<Task[]>(KEYS.tasks, []);
  const [habits] = usePersistent<Habit[]>(KEYS.habits, []);
  const [logs] = usePersistent<HabitLog[]>(KEYS.habitLogs, []);
  const [books] = usePersistent<Book[]>(KEYS.books, []);
  const [settings] = usePersistent<Settings>(KEYS.settings, DEFAULT_SETTINGS);

  const week = useMemo(() => {
    const arr: { label: string; mood: number; energy: number; sleep: number; water: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const e = mood.find((x) => x.date === iso);
      arr.push({
        label: ["S", "M", "T", "W", "T", "F", "S"][d.getDay()],
        mood: e?.mood ?? 0,
        energy: e?.energy ?? 0,
        sleep: e?.sleep ?? 0,
        water: e?.water ?? 0,
      });
    }
    return arr;
  }, [mood]);

  const productivity = useMemo(() => {
    const doneThisWeek = tasks.filter((t) => t.status === "done").length;
    const total = tasks.length || 1;
    return Math.round((doneThisWeek / total) * 100);
  }, [tasks]);

  const wellnessScore = useMemo(() => {
    if (!mood.length) return 0;
    const recent = mood.slice(-7);
    const avg = recent.reduce((sum, e) => sum + (e.mood + e.energy + (6 - e.stress)) / 3, 0) / recent.length;
    return Math.round((avg / 5) * 100);
  }, [mood]);

  const habitCompletion = useMemo(() => {
    if (!habits.length) return 0;
    let totalDays = 0;
    let doneDays = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      habits.forEach((h) => {
        totalDays++;
        if (logs.some((l) => l.habitId === h.id && l.date === iso)) doneDays++;
      });
    }
    return totalDays ? Math.round((doneDays / totalDays) * 100) : 0;
  }, [habits, logs]);

  const readingGoal = settings.readingGoalYear || 12;
  const finishedYear = books.filter((b) => b.status === "finished" && b.finishedAt?.startsWith(String(new Date().getFullYear()))).length;

  // Mood calendar heatmap: last 12 weeks (columns) x 7 days (rows).
  // Anchor to the most recent Sunday so the current week always sits on the far right.
  const heatmap = useMemo(() => {
    const cols: { date: string; value: number | null }[][] = [];
    const anchor = new Date();
    anchor.setHours(0, 0, 0, 0);
    // roll to Saturday of this week so heatmap column ends at week end
    const daysToSat = 6 - anchor.getDay();
    anchor.setDate(anchor.getDate() + daysToSat);
    const moodByDate = new Map(mood.map((m) => [m.date, m.mood] as const));
    for (let w = 11; w >= 0; w--) {
      const col: { date: string; value: number | null }[] = [];
      for (let d = 0; d < 7; d++) {
        const dt = new Date(anchor);
        dt.setDate(anchor.getDate() - w * 7 - (6 - d));
        const iso = dt.toISOString().slice(0, 10);
        col.push({ date: iso, value: moodByDate.get(iso) ?? null });
      }
      cols.push(col);
    }
    return cols;
  }, [mood]);

  const moodShade = (v: number | null) => {
    if (v == null) return colors.surfaceTertiary;
    if (v <= 1) return "#D49D9B";
    if (v === 2) return "#E3CDA4";
    if (v === 3) return "#D0CEE3";
    if (v === 4) return "#A8BFA9";
    return "#6D8C72";
  };

  // Monthly comparison: current month vs previous month averages
  const monthlyCompare = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const prev = new Date(curYear, curMonth - 1, 1);
    const prevMonth = prev.getMonth();
    const prevYear = prev.getFullYear();
    const inMonth = (iso: string, m: number, y: number) => {
      const d = new Date(iso);
      return d.getMonth() === m && d.getFullYear() === y;
    };
    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const curr = mood.filter((e) => inMonth(e.date, curMonth, curYear));
    const prevArr = mood.filter((e) => inMonth(e.date, prevMonth, prevYear));
    return {
      mood: { curr: avg(curr.map((e) => e.mood)), prev: avg(prevArr.map((e) => e.mood)), max: 5 },
      energy: { curr: avg(curr.map((e) => e.energy)), prev: avg(prevArr.map((e) => e.energy)), max: 5 },
      stress: { curr: avg(curr.map((e) => e.stress)), prev: avg(prevArr.map((e) => e.stress)), max: 5 },
      sleep: { curr: avg(curr.map((e) => e.sleep)), prev: avg(prevArr.map((e) => e.sleep)), max: 10 },
      water: { curr: avg(curr.map((e) => e.water)), prev: avg(prevArr.map((e) => e.water)), max: 10 },
    };
  }, [mood]);

  const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const nowD = new Date();
  const prevD = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1);
  const currLabel = monthNames[nowD.getMonth()];
  const prevLabel = monthNames[prevD.getMonth()];

  // Weekly insights — compare this week vs last week
  const insights = useMemo(() => {
    const daysAgo = (n: number) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - n);
      return d;
    };
    const inRange = (isoDate: string, start: Date, endExclusive: Date) => {
      const d = new Date(isoDate);
      return d >= start && d < endExclusive;
    };
    const thisWeekStart = daysAgo(6);
    const nextDay = daysAgo(-1);
    const lastWeekStart = daysAgo(13);
    const lastWeekEnd = daysAgo(6);

    const thisWeek = mood.filter((e) => inRange(e.date, thisWeekStart, nextDay));
    const lastWeek = mood.filter((e) => inRange(e.date, lastWeekStart, lastWeekEnd));
    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    const results: { icon: string; title: string; body: string; tone: "positive" | "neutral" | "gentle" }[] = [];

    if (thisWeek.length && lastWeek.length) {
      const dSleep = avg(thisWeek.map((e) => e.sleep)) - avg(lastWeek.map((e) => e.sleep));
      if (Math.abs(dSleep) > 0.3) {
        results.push({
          icon: "moon-outline",
          title: dSleep > 0 ? "You slept better this week" : "Sleep dipped this week",
          body: `${Math.abs(dSleep).toFixed(1)}h ${dSleep > 0 ? "more" : "less"} on average vs last week.`,
          tone: dSleep > 0 ? "positive" : "gentle",
        });
      }
      const dMood = avg(thisWeek.map((e) => e.mood)) - avg(lastWeek.map((e) => e.mood));
      if (Math.abs(dMood) > 0.2) {
        results.push({
          icon: "sparkles-outline",
          title: dMood > 0 ? "Your mood lifted" : "A softer week for your mood",
          body: dMood > 0 ? "Notice what worked and keep the small things going." : "Be extra tender with yourself.",
          tone: dMood > 0 ? "positive" : "gentle",
        });
      }
      const dWater = avg(thisWeek.map((e) => e.water)) - avg(lastWeek.map((e) => e.water));
      if (Math.abs(dWater) > 0.5) {
        results.push({
          icon: "water-outline",
          title: dWater > 0 ? "More water, well done" : "Hydration slipped a little",
          body: `${dWater > 0 ? "+" : ""}${dWater.toFixed(1)} glasses per day on average.`,
          tone: dWater > 0 ? "positive" : "gentle",
        });
      }
      const dStress = avg(thisWeek.map((e) => e.stress)) - avg(lastWeek.map((e) => e.stress));
      if (Math.abs(dStress) > 0.3) {
        results.push({
          icon: "leaf-outline",
          title: dStress < 0 ? "You felt lighter" : "Stress was heavier",
          body: dStress < 0 ? "Whatever you're doing — keep it." : "Give yourself a soft pause today.",
          tone: dStress < 0 ? "positive" : "gentle",
        });
      }
    }

    // Best day / hardest day this week
    if (thisWeek.length) {
      const sorted = [...thisWeek].sort((a, b) => b.mood - a.mood);
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      if (best.mood - worst.mood > 1) {
        const bestDay = new Date(best.date).toLocaleDateString(undefined, { weekday: "long" });
        results.push({
          icon: "heart-outline",
          title: `${bestDay} was your brightest day`,
          body: "Little rituals from that day might be worth keeping.",
          tone: "positive",
        });
      }
    }

    // Habit streak highlight
    if (habits.length) {
      let bestHabit: { name: string; streak: number } | null = null;
      for (const h of habits) {
        let s = 0;
        for (let i = 0; i < 60; i++) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const iso = d.toISOString().slice(0, 10);
          if (logs.some((l) => l.habitId === h.id && l.date === iso)) s++;
          else if (i === 0) continue;
          else break;
        }
        if (s >= 3 && (!bestHabit || s > bestHabit.streak)) bestHabit = { name: h.name, streak: s };
      }
      if (bestHabit) {
        results.push({
          icon: "flame-outline",
          title: `${bestHabit.streak}-day streak on ${bestHabit.name}`,
          body: "Consistency, done gently. Beautiful work.",
          tone: "positive",
        });
      }
    }

    // Books finished this month
    const finishedThisMonth = books.filter(
      (b) =>
        b.status === "finished" &&
        b.finishedAt &&
        new Date(b.finishedAt).getMonth() === nowD.getMonth() &&
        new Date(b.finishedAt).getFullYear() === nowD.getFullYear()
    ).length;
    if (finishedThisMonth > 0) {
      results.push({
        icon: "book-outline",
        title: `${finishedThisMonth} ${finishedThisMonth === 1 ? "book" : "books"} finished this month`,
        body: "Quiet momentum. A gift to yourself.",
        tone: "positive",
      });
    }

    if (!results.length) {
      results.push({
        icon: "flower-outline",
        title: "Keep logging softly",
        body: "A few more days of gentle tracking will unlock insights tailored to you.",
        tone: "neutral",
      });
    }

    return results;
  }, [mood, habits, logs, books]);

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Analytics" subtitle="Gentle reflections, no judgment." onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Card variant="brandSecondary" padding="lg" style={{ flex: 1, borderColor: "transparent" }}>
              <Text variant="caption" color={colors.onBrandSecondary} weight="semibold">WELLNESS</Text>
              <Text variant="display" color={colors.onBrandSecondary} weight="bold" style={{ marginTop: 4 }}>
                {wellnessScore}%
              </Text>
              <ProgressBar value={wellnessScore} color={colors.brandPrimary} />
            </Card>
            <Card variant="brandTertiary" padding="lg" style={{ flex: 1, borderColor: "transparent" }}>
              <Text variant="caption" color={colors.onBrandTertiary} weight="semibold">PRODUCTIVITY</Text>
              <Text variant="display" color={colors.onBrandTertiary} weight="bold" style={{ marginTop: 4 }}>
                {productivity}%
              </Text>
              <ProgressBar value={productivity} color={colors.brandPrimary} />
            </Card>
          </View>

          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Card padding="lg" style={{ flex: 1 }}>
              <Text variant="caption" color={colors.muted}>HABIT COMPLETION</Text>
              <Text variant="title" weight="bold" style={{ marginTop: 4 }}>{habitCompletion}%</Text>
              <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>last 30 days</Text>
            </Card>
            <Card padding="lg" style={{ flex: 1 }}>
              <Text variant="caption" color={colors.muted}>READING GOAL</Text>
              <Text variant="title" weight="bold" style={{ marginTop: 4 }}>{finishedYear}/{readingGoal}</Text>
              <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>this year</Text>
            </Card>
          </View>

          {/* Weekly insights — narrative cards */}
          <View>
            <Text variant="heading" weight="semibold" style={{ marginBottom: spacing.sm }}>This week's reflections</Text>
            <View style={{ gap: spacing.sm }}>
              {insights.map((it, i) => {
                const bg = it.tone === "positive" ? colors.brandSecondary : it.tone === "gentle" ? colors.brandTertiary : colors.surfaceTertiary;
                const fg = it.tone === "positive" ? colors.onBrandSecondary : it.tone === "gentle" ? colors.onBrandTertiary : colors.onSurface;
                return (
                  <View
                    key={i}
                    testID={`analytics-insight-${i}`}
                    style={{ backgroundColor: bg, borderRadius: 16, padding: spacing.lg, flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={it.icon as any} size={20} color={colors.brandPrimary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text weight="semibold" color={fg}>{it.title}</Text>
                      <Text variant="caption" color={fg} style={{ marginTop: 2, opacity: 0.85 }}>{it.body}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Mood — last 7 days</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={week.map((w) => w.mood)} labels={week.map((w) => w.label)} color={colors.brandPrimary} />
            </View>
          </Card>

          {/* Mood calendar heatmap — 12 weeks x 7 days */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Mood calendar</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>Last 12 weeks · each square is a day</Text>
            <View style={{ flexDirection: "row", gap: 4, marginTop: spacing.md }}>
              {/* row labels */}
              <View style={{ justifyContent: "space-between", paddingVertical: 2 }}>
                {["S","M","T","W","T","F","S"].map((l, i) => (
                  <Text key={i} variant="caption" color={colors.muted} style={{ fontSize: 10, height: 14 }}>{l}</Text>
                ))}
              </View>
              <View style={{ flex: 1, flexDirection: "row", gap: 4 }}>
                {heatmap.map((col, ci) => (
                  <View key={ci} style={{ flex: 1, gap: 4 }}>
                    {col.map((cell) => (
                      <View
                        key={cell.date}
                        testID={`analytics-heatmap-${cell.date}`}
                        style={{
                          aspectRatio: 1,
                          borderRadius: 3,
                          backgroundColor: moodShade(cell.value),
                        }}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, alignItems: "center", justifyContent: "flex-end" }}>
              <Text variant="caption" color={colors.muted}>less</Text>
              {[null, 1, 2, 3, 4, 5].map((v, i) => (
                <View key={i} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: moodShade(v) }} />
              ))}
              <Text variant="caption" color={colors.muted}>more</Text>
            </View>
          </Card>

          {/* Monthly comparison — current vs previous */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Monthly comparison</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>{prevLabel} → {currLabel}</Text>
            <View style={{ gap: spacing.md, marginTop: spacing.md }}>
              {([
                { key: "mood", label: "Mood", color: colors.brandPrimary },
                { key: "energy", label: "Energy", color: colors.warning },
                { key: "stress", label: "Stress", color: colors.error },
                { key: "sleep", label: "Sleep (h)", color: colors.brandTertiary },
                { key: "water", label: "Water", color: colors.info },
              ] as const).map((row) => {
                const stat = (monthlyCompare as any)[row.key] as { curr: number; prev: number; max: number };
                const currPct = Math.min(1, stat.curr / stat.max);
                const prevPct = Math.min(1, stat.prev / stat.max);
                const delta = stat.curr - stat.prev;
                return (
                  <View key={row.key}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                      <Text variant="label" weight="semibold">{row.label}</Text>
                      <Text variant="caption" color={delta >= 0 ? colors.brandPrimary : colors.muted}>
                        {stat.prev.toFixed(1)} → {stat.curr.toFixed(1)} {delta === 0 ? "" : delta > 0 ? "↑" : "↓"}
                      </Text>
                    </View>
                    <View style={{ gap: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                        <Text variant="caption" color={colors.muted} style={{ width: 32 }}>{prevLabel}</Text>
                        <View style={{ flex: 1, height: 8, backgroundColor: colors.surfaceTertiary, borderRadius: 4, overflow: "hidden" }}>
                          <View style={{ height: "100%", backgroundColor: row.color, opacity: 0.4, width: `${prevPct * 100}%` }} />
                        </View>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                        <Text variant="caption" color={colors.muted} style={{ width: 32 }}>{currLabel}</Text>
                        <View style={{ flex: 1, height: 8, backgroundColor: colors.surfaceTertiary, borderRadius: 4, overflow: "hidden" }}>
                          <View style={{ height: "100%", backgroundColor: row.color, width: `${currPct * 100}%` }} />
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Sleep hours</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={week.map((w) => w.sleep)} labels={week.map((w) => w.label)} color={colors.brandTertiary} />
            </View>
          </Card>

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Water intake</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={week.map((w) => w.water)} labels={week.map((w) => w.label)} color={colors.info} />
            </View>
          </Card>

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Habit streaks</Text>
            <View style={{ gap: 8, marginTop: spacing.md }}>
              {habits.length === 0 ? (
                <Text color={colors.muted}>No habits yet.</Text>
              ) : (
                habits.map((h) => {
                  let s = 0;
                  for (let i = 0; i < 60; i++) {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    const iso = d.toISOString().slice(0, 10);
                    if (logs.some((l) => l.habitId === h.id && l.date === iso)) s++;
                    else if (i === 0) continue;
                    else break;
                  }
                  return (
                    <View key={h.id} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text>{h.name}</Text>
                      <Text weight="semibold" color={colors.brandPrimary}>{s}d</Text>
                    </View>
                  );
                })
              )}
            </View>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
