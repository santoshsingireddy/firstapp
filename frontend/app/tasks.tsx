import React, { useMemo, useState } from "react";
import { View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import DraggableFlatList, { RenderItemParams } from "react-native-draggable-flatlist";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Chip, ChipRow, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Task, uid, todayISO } from "@/src/store";

type TaskView = "today" | "upcoming" | "completed";

export default function TasksScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [tasks, setTasks] = usePersistent<Task[]>(KEYS.tasks, []);
  const [view, setView] = useState<TaskView>("today");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueDate, setDueDate] = useState<string>("");
  const [notes, setNotes] = useState("");

  const today = todayISO();

  const filtered = useMemo(() => {
    if (view === "today")
      return tasks.filter(
        (t) => t.status === "todo" && (!t.dueDate || t.dueDate.slice(0, 10) <= today)
      );
    if (view === "upcoming")
      return tasks.filter((t) => t.status === "todo" && t.dueDate && t.dueDate.slice(0, 10) > today);
    return tasks.filter((t) => t.status === "done");
  }, [tasks, view, today]);

  const openNew = () => {
    setEditingId(null);
    setTitle("");
    setPriority("medium");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditingId(t.id);
    setTitle(t.title);
    setPriority(t.priority);
    setDueDate(t.dueDate ? t.dueDate.slice(0, 10) : "");
    setNotes(t.notes ?? "");
    setModalOpen(true);
  };

  const save = () => {
    if (!title.trim()) return toast.show("Add a title first");
    if (editingId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === editingId
            ? { ...t, title: title.trim(), priority, dueDate: dueDate || undefined, notes: notes || undefined }
            : t
        )
      );
      toast.show("Task updated");
    } else {
      const t: Task = {
        id: uid(),
        title: title.trim(),
        priority,
        dueDate: dueDate || undefined,
        status: "todo",
        notes: notes || undefined,
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [t, ...prev]);
      toast.show("Task added ✿");
    }
    setModalOpen(false);
  };

  const toggle = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: t.status === "done" ? "todo" : "done" } : t))
    );
  };

  const remove = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    toast.show("Removed");
  };

  const onReorder = (newOrder: Task[]) => {
    // Merge back preserving items not in current filter
    const filteredIds = new Set(newOrder.map((t) => t.id));
    const others = tasks.filter((t) => !filteredIds.has(t.id));
    setTasks([...newOrder, ...others]);
  };

  const priorityDot = (p: Task["priority"]) =>
    p === "high" ? colors.error : p === "medium" ? colors.warning : colors.success;

  const renderItem = ({ item, drag, isActive }: RenderItemParams<Task>) => (
    <Pressable
      onPress={() => openEdit(item)}
      onLongPress={drag}
      delayLongPress={150}
      testID={`task-row-${item.id}`}
      style={{
        backgroundColor: isActive ? colors.surfaceTertiary : colors.surfaceSecondary,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.md,
        marginBottom: spacing.sm,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
      }}
    >
      <Pressable onPress={() => toggle(item.id)} testID={`task-toggle-${item.id}`} hitSlop={8}>
        <View
          style={{
            width: 24, height: 24, borderRadius: 12,
            borderWidth: 2,
            borderColor: item.status === "done" ? colors.brandPrimary : colors.borderStrong,
            backgroundColor: item.status === "done" ? colors.brandPrimary : "transparent",
            alignItems: "center", justifyContent: "center",
          }}
        >
          {item.status === "done" && <Ionicons name="checkmark" size={16} color="#fff" />}
        </View>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text
          weight="semibold"
          style={{
            textDecorationLine: item.status === "done" ? "line-through" : "none",
            opacity: item.status === "done" ? 0.5 : 1,
          }}
        >
          {item.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: priorityDot(item.priority) }} />
          <Text variant="caption" color={colors.muted}>
            {item.priority} {item.dueDate ? `· due ${item.dueDate.slice(0, 10)}` : ""}
          </Text>
        </View>
      </View>
      <Pressable onPress={() => remove(item.id)} hitSlop={12} testID={`task-delete-${item.id}`}>
        <Ionicons name="trash-outline" size={18} color={colors.muted} />
      </Pressable>
      <Pressable onLongPress={drag} onPressIn={drag} hitSlop={12} testID={`task-drag-${item.id}`}>
        <Ionicons name="reorder-three-outline" size={22} color={colors.muted} />
      </Pressable>
    </Pressable>
  );

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader
          title="Tasks"
          subtitle="Long-press the handle to reorder."
          onBack={() => router.back()}
          right={<Button title="+ New" onPress={openNew} testID="tasks-new-button" />}
        />

        <ChipRow>
          <Chip label="Today" active={view === "today"} onPress={() => setView("today")} testID="tasks-view-today" />
          <Chip label="Upcoming" active={view === "upcoming"} onPress={() => setView("upcoming")} testID="tasks-view-upcoming" />
          <Chip label="Completed" active={view === "completed"} onPress={() => setView("completed")} testID="tasks-view-completed" />
        </ChipRow>

        <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
          {filtered.length === 0 ? (
            <Card padding="xl" style={{ marginTop: spacing.lg }}>
              <Text center color={colors.muted}>All caught up. ✿</Text>
              <Button title="Add a task" variant="secondary" size="sm" style={{ marginTop: spacing.md, alignSelf: "center" }} onPress={openNew} />
            </Card>
          ) : (
            <DraggableFlatList
              data={filtered}
              keyExtractor={(t) => t.id}
              onDragEnd={({ data }) => onReorder(data)}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 120, paddingTop: 4 }}
            />
          )}
        </View>
      </SafeAreaView>

      <BottomModal visible={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Edit task" : "New task"}>
        <View style={{ gap: spacing.md }}>
          <Input label="Task" value={title} onChangeText={setTitle} placeholder="What would you like to do?" testID="task-title-input" />
          <Text variant="label">Priority</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["low", "medium", "high"] as const).map((p) => (
              <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} active={priority === p} onPress={() => setPriority(p)} testID={`task-priority-${p}`} />
            ))}
          </View>
          <Input label="Due date (YYYY-MM-DD, optional)" value={dueDate} onChangeText={setDueDate} placeholder="2026-02-15" testID="task-due-input" />
          <Input label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ minHeight: 90, textAlignVertical: "top", paddingTop: 10 }} testID="task-notes-input" />
          <Button title="Save" onPress={save} testID="task-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
