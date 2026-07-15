import React, { useMemo } from "react";
import { View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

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

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Mood — last 7 days</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={week.map((w) => w.mood)} labels={week.map((w) => w.label)} color={colors.brandPrimary} />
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
