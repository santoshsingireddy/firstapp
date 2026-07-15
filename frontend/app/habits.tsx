import React, { useMemo, useState } from "react";
import { View, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Chip, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Habit, HabitLog, uid, todayISO } from "@/src/store";
import { DEFAULT_HABITS } from "@/src/data/content";

export default function HabitsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [habits, setHabits] = usePersistent<Habit[]>(KEYS.habits, []);
  const [logs, setLogs] = usePersistent<HabitLog[]>(KEYS.habitLogs, []);

  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("leaf-outline");
  const [color, setColor] = useState(DEFAULT_HABITS[0].color);

  const today = todayISO();

  const iconOptions = ["leaf-outline", "book-outline", "flower-outline", "walk-outline", "water-outline", "body-outline", "moon-outline", "cafe-outline", "musical-notes-outline", "heart-outline"];
  const colorOptions = ["#A8BFA9", "#E8D7DE", "#D0CEE3", "#B8C5D6", "#E3CDA4", "#D49D9B"];

  const openNew = () => {
    setEditingId(null);
    setName("");
    setIcon("leaf-outline");
    setColor(DEFAULT_HABITS[0].color);
    setModal(true);
  };

  const openEdit = (h: Habit) => {
    setEditingId(h.id);
    setName(h.name);
    setIcon(h.icon);
    setColor(h.color);
    setModal(true);
  };

  const save = () => {
    if (!name.trim()) return toast.show("Give it a name");
    if (editingId) {
      setHabits((prev) => prev.map((h) => (h.id === editingId ? { ...h, name: name.trim(), icon, color } : h)));
      toast.show("Habit updated");
    } else {
      const h: Habit = { id: uid(), name: name.trim(), icon, color, createdAt: new Date().toISOString() };
      setHabits((prev) => [...prev, h]);
      toast.show("Habit added ✿");
    }
    setModal(false);
  };

  const remove = (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setLogs((prev) => prev.filter((l) => l.habitId !== id));
    toast.show("Removed");
  };

  const seedDefaults = () => {
    const list = DEFAULT_HABITS.map((h) => ({
      id: uid(),
      name: h.name,
      icon: h.icon,
      color: h.color,
      createdAt: new Date().toISOString(),
    }));
    setHabits(list);
    toast.show("6 habits added ✿");
  };

  const toggleToday = (habitId: string) => {
    const has = logs.some((l) => l.habitId === habitId && l.date === today);
    if (has) setLogs((p) => p.filter((l) => !(l.habitId === habitId && l.date === today)));
    else setLogs((p) => [...p, { habitId, date: today }]);
  };

  const streakFor = (habitId: string) => {
    let s = 0;
    for (let i = 0; i < 60; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      if (logs.some((l) => l.habitId === habitId && l.date === iso)) s++;
      else if (i === 0) continue;
      else break;
    }
    return s;
  };

  const monthLogs = (habitId: string) => {
    const dates: boolean[] = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      dates.push(logs.some((l) => l.habitId === habitId && l.date === iso));
    }
    return dates;
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Habits" subtitle="Small kindnesses, daily." onBack={() => router.back()} right={<Button title="+ New" onPress={openNew} testID="habits-new-button" />} />

        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
          {habits.length === 0 && (
            <Card padding="xl">
              <Text center color={colors.muted}>No habits yet — try our gentle starter set:</Text>
              <Button title="Add 6 default habits" variant="secondary" size="sm" style={{ marginTop: spacing.md, alignSelf: "center" }} onPress={seedDefaults} testID="habits-seed-button" />
            </Card>
          )}

          {habits.map((h) => {
            const doneToday = logs.some((l) => l.habitId === h.id && l.date === today);
            const streak = streakFor(h.id);
            const month = monthLogs(h.id);
            const completion = Math.round((month.filter(Boolean).length / month.length) * 100);
            return (
              <Card key={h.id} padding="lg">
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: h.color, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name={h.icon as any} size={22} color={colors.onSurface} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="heading" weight="semibold">{h.name}</Text>
                    <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                      🔥 {streak} day streak · {completion}% this month
                    </Text>
                  </View>
                  <Pressable onPress={() => toggleToday(h.id)} testID={`habit-toggle-${h.id}`}>
                    <View
                      style={{
                        width: 40, height: 40, borderRadius: 20,
                        borderWidth: 2,
                        borderColor: doneToday ? colors.brandPrimary : colors.borderStrong,
                        backgroundColor: doneToday ? colors.brandPrimary : "transparent",
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      {doneToday && <Ionicons name="checkmark" size={22} color="#fff" />}
                    </View>
                  </Pressable>
                </View>

                {/* month grid */}
                <View style={{ flexDirection: "row", gap: 3, marginTop: spacing.md, flexWrap: "wrap" }}>
                  {month.map((done, i) => (
                    <View key={i} style={{
                      width: `${(100 - 6 * 4) / 30}%`,
                      aspectRatio: 1,
                      backgroundColor: done ? h.color : colors.surfaceTertiary,
                      borderRadius: 4,
                    }} />
                  ))}
                </View>

                <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                  <Button title="Edit" size="sm" variant="secondary" onPress={() => openEdit(h)} testID={`habit-edit-${h.id}`} />
                  <Button title="Remove" size="sm" variant="ghost" onPress={() => remove(h.id)} testID={`habit-delete-${h.id}`} />
                </View>
              </Card>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <BottomModal visible={modal} onClose={() => setModal(false)} title={editingId ? "Edit habit" : "New habit"}>
        <View style={{ gap: spacing.md }}>
          <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Morning meditation" testID="habit-name-input" />
          <Text variant="label">Icon</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {iconOptions.map((i) => (
              <Pressable key={i} onPress={() => setIcon(i)} testID={`habit-icon-${i}`}
                style={{
                  width: 46, height: 46, borderRadius: 23,
                  backgroundColor: icon === i ? colors.brandPrimary : colors.surfaceTertiary,
                  alignItems: "center", justifyContent: "center",
                }}>
                <Ionicons name={i as any} size={22} color={icon === i ? "#fff" : colors.onSurface} />
              </Pressable>
            ))}
          </View>
          <Text variant="label">Color</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {colorOptions.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} testID={`habit-color-${c}`}
                style={{
                  width: 40, height: 40, borderRadius: 20, backgroundColor: c,
                  borderWidth: color === c ? 3 : 0, borderColor: colors.onSurface,
                }} />
            ))}
          </View>
          <Button title="Save" onPress={save} testID="habit-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
