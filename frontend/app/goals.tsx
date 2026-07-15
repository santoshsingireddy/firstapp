import React, { useState } from "react";
import { View, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, ProgressBar, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Goal, Task, uid } from "@/src/store";

export default function GoalsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [goals, setGoals] = usePersistent<Goal[]>(KEYS.goals, []);
  const [tasks] = usePersistent<Task[]>(KEYS.tasks, []);

  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [milestonesText, setMilestonesText] = useState("");

  const openNew = () => {
    setEditingId(null);
    setTitle("");
    setDesc("");
    setTargetDate("");
    setMilestonesText("");
    setModal(true);
  };

  const openEdit = (g: Goal) => {
    setEditingId(g.id);
    setTitle(g.title);
    setDesc(g.description ?? "");
    setTargetDate(g.targetDate ?? "");
    setMilestonesText(g.milestones.map((m) => m.text).join("\n"));
    setModal(true);
  };

  const save = () => {
    if (!title.trim()) return toast.show("Give it a name");
    const milestones = milestonesText
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => ({ id: uid(), text: t, done: false }));

    if (editingId) {
      setGoals((prev) => prev.map((g) => (g.id === editingId ? {
        ...g, title: title.trim(), description: desc || undefined, targetDate: targetDate || undefined,
        milestones: milestones.length ? milestones.map((m) => {
          const existing = g.milestones.find((x) => x.text === m.text);
          return existing ?? m;
        }) : g.milestones,
      } : g)));
    } else {
      const g: Goal = {
        id: uid(),
        title: title.trim(),
        description: desc || undefined,
        progress: 0,
        milestones,
        linkedTaskIds: [],
        createdAt: new Date().toISOString(),
        targetDate: targetDate || undefined,
      };
      setGoals((prev) => [g, ...prev]);
    }
    setModal(false);
    toast.show("Saved ✿");
  };

  const toggleMilestone = (goalId: string, milestoneId: string) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const ms = g.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m));
        const doneCount = ms.filter((m) => m.done).length;
        const progress = ms.length ? Math.round((doneCount / ms.length) * 100) : 0;
        return { ...g, milestones: ms, progress };
      })
    );
  };

  const remove = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    toast.show("Removed");
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Goals" subtitle="Big dreams, gentle steps." onBack={() => router.back()} right={<Button title="+ New" onPress={openNew} testID="goals-new-button" />} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
          {goals.length === 0 && (
            <Card padding="xl"><Text center color={colors.muted}>No goals yet. What are you dreaming of?</Text></Card>
          )}
          {goals.map((g) => (
            <Card key={g.id} padding="lg">
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text variant="heading" weight="semibold" style={{ flex: 1 }}>{g.title}</Text>
                <Pressable onPress={() => remove(g.id)} hitSlop={12} testID={`goal-delete-${g.id}`}>
                  <Ionicons name="trash-outline" size={16} color={colors.muted} />
                </Pressable>
              </View>
              {g.description ? <Text variant="caption" color={colors.muted} style={{ marginTop: 4 }}>{g.description}</Text> : null}
              {g.targetDate ? <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>Target: {g.targetDate}</Text> : null}
              <View style={{ marginTop: spacing.md }}>
                <ProgressBar value={g.progress} />
                <Text variant="caption" color={colors.muted} style={{ marginTop: 6 }}>{g.progress}% complete</Text>
              </View>
              {g.milestones.length > 0 && (
                <View style={{ marginTop: spacing.md, gap: 8 }}>
                  {g.milestones.map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => toggleMilestone(g.id, m.id)}
                      testID={`goal-milestone-${m.id}`}
                      style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}
                    >
                      <View
                        style={{
                          width: 20, height: 20, borderRadius: 10,
                          borderWidth: 2,
                          borderColor: m.done ? colors.brandPrimary : colors.borderStrong,
                          backgroundColor: m.done ? colors.brandPrimary : "transparent",
                          alignItems: "center", justifyContent: "center",
                        }}
                      >
                        {m.done && <Ionicons name="checkmark" size={14} color="#fff" />}
                      </View>
                      <Text style={{ textDecorationLine: m.done ? "line-through" : "none", opacity: m.done ? 0.6 : 1 }}>
                        {m.text}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {g.progress === 100 && (
                <Card variant="brandSecondary" padding="md" style={{ marginTop: spacing.md, borderColor: "transparent" }}>
                  <Text center color={colors.onBrandSecondary} weight="semibold">🎉 Milestone reached — celebrate yourself!</Text>
                </Card>
              )}
              <Button title="Edit" size="sm" variant="ghost" style={{ alignSelf: "flex-start", marginTop: spacing.md }} onPress={() => openEdit(g)} testID={`goal-edit-${g.id}`} />
            </Card>
          ))}
        </ScrollView>
      </SafeAreaView>

      <BottomModal visible={modal} onClose={() => setModal(false)} title={editingId ? "Edit goal" : "New goal"}>
        <View style={{ gap: spacing.md }}>
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="What do you want to achieve?" testID="goal-title-input" />
          <Input label="Description (optional)" value={desc} onChangeText={setDesc} multiline numberOfLines={3} style={{ minHeight: 80, textAlignVertical: "top", paddingTop: 10 }} testID="goal-desc-input" />
          <Input label="Target date (YYYY-MM-DD, optional)" value={targetDate} onChangeText={setTargetDate} placeholder="2026-12-31" testID="goal-target-input" />
          <Input
            label="Milestones (one per line)"
            value={milestonesText}
            onChangeText={setMilestonesText}
            multiline
            numberOfLines={4}
            style={{ minHeight: 120, textAlignVertical: "top", paddingTop: 10 }}
            placeholder={`Research options\nOutline plan\nStart first step`}
            testID="goal-milestones-input"
          />
          <Button title="Save" onPress={save} testID="goal-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
