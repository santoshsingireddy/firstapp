import React, { useMemo, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme, spacing, radius, fonts } from "@/src/theme";
import {
  Text,
  Card,
  Button,
  ProgressBar,
  Chip,
  Screen,
  LikertSlider,
  BottomModal,
  Input,
  useToast,
} from "@/src/components/ui";
import { quoteOfTheDay, DEFAULT_HABITS } from "@/src/data/content";
import {
  usePersistent,
  KEYS,
  Task,
  MoodEntry,
  Habit,
  HabitLog,
  Book,
  Settings,
  DEFAULT_SETTINGS,
  todayISO,
  uid,
} from "@/src/store";
import { useAuth } from "@/src/ctx/auth";

function greet() {
  const h = new Date().getHours();
  if (h < 5) return "Rest well";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Sweet dreams";
}

export default function Dashboard() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();

  const [settings] = usePersistent<Settings>(KEYS.settings, DEFAULT_SETTINGS);
  const [tasks, setTasks] = usePersistent<Task[]>(KEYS.tasks, []);
  const [moodEntries, setMoodEntries] = usePersistent<MoodEntry[]>(KEYS.mood, []);
  const [habits] = usePersistent<Habit[]>(KEYS.habits, []);
  const [habitLogs, setHabitLogs] = usePersistent<HabitLog[]>(KEYS.habitLogs, []);
  const [books] = usePersistent<Book[]>(KEYS.books, []);

  const today = todayISO();
  const todaysTasks = tasks
    .filter((t) => !t.dueDate || t.dueDate.slice(0, 10) === today || t.status === "todo")
    .slice(0, 4);
  const todayMood = moodEntries.find((m) => m.date === today);
  const water = todayMood?.water ?? 0;
  const sleep = todayMood?.sleep ?? 0;
  const readingBook = books.find((b) => b.status === "reading");

  const habitsToday = useMemo(() => {
    return habits.map((h) => ({
      ...h,
      done: habitLogs.some((l) => l.habitId === h.id && l.date === today),
    }));
  }, [habits, habitLogs, today]);

  const weeklyScore = useMemo(() => {
    const week: number[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const m = moodEntries.find((x) => x.date === iso);
      if (m) week.push((m.mood + m.energy + (6 - m.stress)) / 3);
    }
    if (!week.length) return 0;
    const avg = week.reduce((a, b) => a + b, 0) / week.length;
    return Math.round((avg / 5) * 100);
  }, [moodEntries]);

  const q = quoteOfTheDay();

  const [moodOpen, setMoodOpen] = useState(false);
  const [pendingMood, setPendingMood] = useState<number>(todayMood?.mood ?? 3);

  const saveMood = () => {
    setMoodEntries((prev) => {
      const others = prev.filter((m) => m.date !== today);
      const existing = prev.find((m) => m.date === today);
      return [
        ...others,
        {
          id: existing?.id ?? uid(),
          date: today,
          mood: pendingMood,
          stress: existing?.stress ?? 3,
          energy: existing?.energy ?? 3,
          sleep: existing?.sleep ?? 0,
          water: existing?.water ?? 0,
          selfCare: existing?.selfCare ?? [],
          note: existing?.note,
        },
      ];
    });
    setMoodOpen(false);
    toast.show("Mood saved ✿");
  };

  const addWater = () => {
    setMoodEntries((prev) => {
      const others = prev.filter((m) => m.date !== today);
      const existing = prev.find((m) => m.date === today);
      return [
        ...others,
        {
          id: existing?.id ?? uid(),
          date: today,
          mood: existing?.mood ?? 3,
          stress: existing?.stress ?? 3,
          energy: existing?.energy ?? 3,
          sleep: existing?.sleep ?? 0,
          water: (existing?.water ?? 0) + 1,
          selfCare: existing?.selfCare ?? [],
          note: existing?.note,
        },
      ];
    });
    toast.show("💧 +1 glass");
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: t.status === "done" ? "todo" : "done" } : t))
    );
  };

  const toggleHabit = (habitId: string) => {
    const has = habitLogs.some((l) => l.habitId === habitId && l.date === today);
    if (has) {
      setHabitLogs((prev) => prev.filter((l) => !(l.habitId === habitId && l.date === today)));
    } else {
      setHabitLogs((prev) => [...prev, { habitId, date: today }]);
    }
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Text variant="caption" color={colors.muted}>{greet()},</Text>
                <Text variant="display" weight="semibold" style={{ marginTop: 2 }}>
                  {user?.name || settings.userName || "Sravs"}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/search")}
                testID="dashboard-search-button"
                style={{
                  width: 44, height: 44, borderRadius: 22,
                  backgroundColor: colors.surfaceTertiary,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Ionicons name="search" size={20} color={colors.onSurface} />
              </Pressable>
            </View>
          </View>

          {/* Daily quote */}
          <View style={{ paddingHorizontal: spacing.lg }}>
            <Card variant="brandSecondary" padding="xl" style={{ borderColor: "transparent" }}>
              <Text variant="caption" color={colors.onBrandSecondary} weight="semibold">
                DAILY REFLECTION
              </Text>
              <Text
                variant="heading"
                color={colors.onBrandSecondary}
                style={{ marginTop: spacing.sm, fontStyle: "italic", lineHeight: 26 }}
              >
                “{q.text}”
              </Text>
              <Text variant="caption" color={colors.onBrandSecondary} style={{ marginTop: spacing.md, opacity: 0.75 }}>
                — {q.author}
              </Text>
            </Card>
          </View>

          {/* Quick stats row */}
          <View style={{ flexDirection: "row", paddingHorizontal: spacing.lg, marginTop: spacing.lg, gap: spacing.md }}>
            <Card variant="brandTertiary" padding="lg" style={{ flex: 1, borderColor: "transparent" }}>
              <Ionicons name="pulse" size={18} color={colors.onBrandTertiary} />
              <Text variant="caption" color={colors.onBrandTertiary} style={{ marginTop: 6 }}>Wellness</Text>
              <Text variant="title" weight="bold" color={colors.onBrandTertiary} style={{ marginTop: 2 }}>
                {weeklyScore}%
              </Text>
            </Card>
            <Card padding="lg" style={{ flex: 1 }}>
              <Ionicons name="water" size={18} color={colors.info} />
              <Text variant="caption" color={colors.muted} style={{ marginTop: 6 }}>Water</Text>
              <Text variant="title" weight="bold" style={{ marginTop: 2 }}>
                {water}/{settings.waterGoal}
              </Text>
            </Card>
            <Card padding="lg" style={{ flex: 1 }}>
              <Ionicons name="moon" size={18} color={colors.brandTertiary} />
              <Text variant="caption" color={colors.muted} style={{ marginTop: 6 }}>Sleep</Text>
              <Text variant="title" weight="bold" style={{ marginTop: 2 }}>
                {sleep}h
              </Text>
            </Card>
          </View>

          {/* Mood check-in */}
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md }}>
              <Text variant="heading" weight="semibold">How are you feeling?</Text>
              {todayMood ? (
                <Text variant="caption" color={colors.muted}>
                  {["", "😔", "😕", "😌", "🙂", "🥰"][todayMood.mood]} logged
                </Text>
              ) : null}
            </View>
            <Card padding="lg">
              <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable
                    key={n}
                    testID={`dashboard-mood-${n}`}
                    onPress={() => {
                      setPendingMood(n);
                      setMoodOpen(true);
                    }}
                    style={{
                      width: 52, height: 52, borderRadius: 26,
                      backgroundColor: todayMood?.mood === n ? colors.brandPrimary : colors.surfaceTertiary,
                      alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 24 }}>{["", "😔", "😕", "😌", "🙂", "🥰"][n]}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", marginTop: spacing.md, gap: spacing.sm }}>
                <Button
                  title="+ Glass of water"
                  variant="secondary"
                  size="sm"
                  onPress={addWater}
                  testID="dashboard-add-water-button"
                  icon={<Ionicons name="water" size={14} color={colors.info} />}
                />
                <Button
                  title="Full wellness log"
                  variant="ghost"
                  size="sm"
                  onPress={() => router.push("/(tabs)/wellness")}
                />
              </View>
            </Card>
          </View>

          {/* Today's tasks */}
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md }}>
              <Text variant="heading" weight="semibold">Today</Text>
              <Pressable onPress={() => router.push("/tasks")} testID="dashboard-tasks-more">
                <Text variant="label" color={colors.brandPrimary} weight="semibold">Manage →</Text>
              </Pressable>
            </View>
            {todaysTasks.length === 0 ? (
              <Card padding="xl">
                <Text center color={colors.muted}>Nothing pressing. Breathe. ✿</Text>
                <Button title="Add a task" variant="secondary" size="sm" style={{ marginTop: spacing.md, alignSelf: "center" }} onPress={() => router.push("/tasks")} />
              </Card>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {todaysTasks.map((t) => (
                  <Pressable
                    key={t.id}
                    testID={`dashboard-task-${t.id}`}
                    onPress={() => toggleTask(t.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.md,
                      backgroundColor: colors.surfaceSecondary,
                      padding: spacing.md,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 24, height: 24, borderRadius: 12,
                        borderWidth: 2,
                        borderColor: t.status === "done" ? colors.brandPrimary : colors.borderStrong,
                        backgroundColor: t.status === "done" ? colors.brandPrimary : "transparent",
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      {t.status === "done" && <Ionicons name="checkmark" size={16} color="#fff" />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        weight="semibold"
                        style={{
                          textDecorationLine: t.status === "done" ? "line-through" : "none",
                          opacity: t.status === "done" ? 0.5 : 1,
                        }}
                      >
                        {t.title}
                      </Text>
                    </View>
                    <View
                      style={{
                        width: 8, height: 8, borderRadius: 4,
                        backgroundColor:
                          t.priority === "high" ? colors.error : t.priority === "medium" ? colors.warning : colors.success,
                      }}
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Currently reading */}
          {readingBook && (
            <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
              <Text variant="heading" weight="semibold" style={{ marginBottom: spacing.md }}>Currently reading</Text>
              <Pressable onPress={() => router.push("/(tabs)/reading")}>
                <Card padding="lg" variant="tertiary">
                  <Text variant="heading" weight="semibold">{readingBook.title}</Text>
                  {readingBook.author && (
                    <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>by {readingBook.author}</Text>
                  )}
                  <View style={{ marginTop: spacing.md }}>
                    <ProgressBar
                      value={readingBook.pagesRead ?? 0}
                      max={readingBook.totalPages ?? 100}
                    />
                    <Text variant="caption" color={colors.muted} style={{ marginTop: 6 }}>
                      {readingBook.pagesRead ?? 0} / {readingBook.totalPages ?? "?"} pages
                    </Text>
                  </View>
                </Card>
              </Pressable>
            </View>
          )}

          {/* Habits */}
          <View style={{ marginTop: spacing.xl }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
              <Text variant="heading" weight="semibold">Habits today</Text>
              <Pressable onPress={() => router.push("/habits")}>
                <Text variant="label" color={colors.brandPrimary} weight="semibold">All →</Text>
              </Pressable>
            </View>
            {habitsToday.length === 0 ? (
              <View style={{ paddingHorizontal: spacing.lg }}>
                <Card padding="xl">
                  <Text center color={colors.muted}>No habits yet — start with something small.</Text>
                  <Button
                    title="Create habits"
                    variant="secondary"
                    size="sm"
                    style={{ marginTop: spacing.md, alignSelf: "center" }}
                    onPress={() => router.push("/habits")}
                  />
                </Card>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}
              >
                {habitsToday.map((h) => (
                  <Pressable
                    key={h.id}
                    onPress={() => toggleHabit(h.id)}
                    testID={`dashboard-habit-${h.id}`}
                    style={{
                      width: 110,
                      height: 130,
                      borderRadius: radius.md,
                      backgroundColor: h.done ? h.color : colors.surfaceSecondary,
                      borderWidth: 1,
                      borderColor: h.done ? h.color : colors.border,
                      padding: spacing.md,
                      justifyContent: "space-between",
                    }}
                  >
                    <Ionicons name={h.icon as any} size={24} color={h.done ? colors.onSurfaceInverse : colors.onSurface} />
                    <View>
                      <Text weight="semibold" color={h.done ? colors.onSurfaceInverse : colors.onSurface}>
                        {h.name}
                      </Text>
                      <Text variant="caption" color={h.done ? colors.onSurfaceInverse : colors.muted} style={{ marginTop: 2, opacity: 0.85 }}>
                        {h.done ? "Done ✿" : "Tap to check"}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Quick actions */}
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
            <Text variant="heading" weight="semibold" style={{ marginBottom: spacing.md }}>Quick actions</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
              {[
                { label: "New journal", icon: "create-outline", href: "/(tabs)/journal" },
                { label: "New task", icon: "add-circle-outline", href: "/tasks" },
                { label: "Log migraine", icon: "medkit-outline", href: "/wellness-support" },
                { label: "Self-care", icon: "flower-outline", href: "/self-care" },
              ].map((item) => (
                <Pressable
                  key={item.label}
                  onPress={() => router.push(item.href as any)}
                  testID={`dashboard-quick-${item.label.replace(/\s+/g, "-").toLowerCase()}`}
                  style={{
                    flexGrow: 1, flexBasis: "45%",
                    padding: spacing.lg, borderRadius: radius.md,
                    backgroundColor: colors.surfaceSecondary,
                    borderWidth: 1, borderColor: colors.border,
                    flexDirection: "row", alignItems: "center", gap: spacing.md,
                  }}
                >
                  <Ionicons name={item.icon as any} size={22} color={colors.brandPrimary} />
                  <Text weight="semibold">{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      <BottomModal visible={moodOpen} onClose={() => setMoodOpen(false)} title="Log mood">
        <Text color={colors.muted} style={{ marginBottom: spacing.md }}>How would you rate today, {user?.name || settings.userName || "Sravs"}?</Text>
        <LikertSlider value={pendingMood} onChange={setPendingMood} labels={["😔", "😕", "😌", "🙂", "🥰"]} testID="mood-slider" />
        <Button title="Save" onPress={saveMood} style={{ marginTop: spacing.xl }} testID="mood-save-button" />
      </BottomModal>
    </Screen>
  );
}
