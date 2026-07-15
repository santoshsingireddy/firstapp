import React, { useMemo, useState } from "react";
import { View, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Chip, ChipRow, BarChart, LikertSlider, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Migraine, uid, todayISO } from "@/src/store";
import { MIGRAINE_TRIGGERS } from "@/src/data/content";

export default function WellnessSupportScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [entries, setEntries] = usePersistent<Migraine[]>(KEYS.migraines, []);

  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [severity, setSeverity] = useState(5);
  const [duration, setDuration] = useState("");
  const [triggers, setTriggers] = useState<string[]>([]);
  const [medication, setMedication] = useState("");
  const [recovery, setRecovery] = useState("");
  const [notes, setNotes] = useState("");

  const openNew = () => {
    setEditingId(null); setDate(todayISO()); setSeverity(5); setDuration(""); setTriggers([]); setMedication(""); setRecovery(""); setNotes("");
    setModal(true);
  };

  const openEdit = (e: Migraine) => {
    setEditingId(e.id); setDate(e.date); setSeverity(e.severity); setDuration(String(e.duration));
    setTriggers(e.triggers); setMedication(e.medication ?? ""); setRecovery(e.recovery ?? ""); setNotes(e.notes ?? "");
    setModal(true);
  };

  const save = () => {
    if (!date) return toast.show("Set a date");
    if (editingId) {
      setEntries((prev) => prev.map((e) => e.id === editingId ? {
        ...e, date, severity, duration: parseFloat(duration) || 0, triggers, medication: medication || undefined, recovery: recovery || undefined, notes: notes || undefined,
      } : e));
    } else {
      const m: Migraine = {
        id: uid(), date, severity, duration: parseFloat(duration) || 0,
        triggers, medication: medication || undefined, recovery: recovery || undefined, notes: notes || undefined,
      };
      setEntries((prev) => [m, ...prev]);
    }
    setModal(false);
    toast.show("Logged ✿");
  };

  const remove = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    toast.show("Removed");
  };

  const toggleTrigger = (t: string) => {
    setTriggers((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  };

  // Triggers frequency
  const triggerStats = useMemo(() => {
    const map = new Map<string, number>();
    entries.forEach((e) => e.triggers.forEach((t) => map.set(t, (map.get(t) ?? 0) + 1)));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [entries]);

  // Severity over last 6 entries
  const recentSev = entries.slice(0, 8).reverse().map((e) => e.severity);

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Migraine log" subtitle="Track patterns, be kind." onBack={() => router.back()} right={<Button title="+ New" onPress={openNew} testID="migraine-new-button" />} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.lg }}>
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Recent severity</Text>
            {recentSev.length ? (
              <View style={{ marginTop: spacing.md }}>
                <BarChart data={recentSev} color={colors.error} />
              </View>
            ) : (
              <Text center color={colors.muted} style={{ marginTop: spacing.md }}>No entries yet.</Text>
            )}
          </Card>

          <Card padding="lg">
            <Text variant="heading" weight="semibold">Top triggers</Text>
            {triggerStats.length ? (
              <View style={{ gap: 8, marginTop: spacing.md }}>
                {triggerStats.map(([t, count]) => (
                  <View key={t} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text>{t}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, marginLeft: spacing.md }}>
                      <View style={{ flex: 1, height: 8, backgroundColor: colors.surfaceTertiary, borderRadius: 4, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: colors.warning, width: `${Math.min(100, count * 20)}%` }} />
                      </View>
                      <Text variant="caption" color={colors.muted}>{count}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text center color={colors.muted} style={{ marginTop: spacing.md }}>Log a few entries to see patterns.</Text>
            )}
          </Card>

          <View style={{ gap: spacing.md }}>
            <Text variant="heading" weight="semibold">History</Text>
            {entries.length === 0 && <Card padding="xl"><Text center color={colors.muted}>Nothing to show — a good thing.</Text></Card>}
            {entries.map((e) => (
              <Pressable key={e.id} onPress={() => openEdit(e)} testID={`migraine-entry-${e.id}`}>
                <Card padding="lg">
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text weight="semibold">{e.date}</Text>
                    <Pressable onPress={() => remove(e.id)} hitSlop={12} testID={`migraine-delete-${e.id}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                  <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                    Severity {e.severity}/10 · {e.duration}h · {e.triggers.join(", ") || "no triggers"}
                  </Text>
                  {e.notes ? <Text style={{ marginTop: spacing.sm }} color={colors.onSurfaceTertiary} numberOfLines={2}>{e.notes}</Text> : null}
                </Card>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>

      <BottomModal visible={modal} onClose={() => setModal(false)} title={editingId ? "Edit entry" : "Log migraine"}>
        <View style={{ gap: spacing.md }}>
          <Input label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} testID="migraine-date-input" />
          <Text variant="label">Severity: {severity}/10</Text>
          <LikertSlider value={severity} onChange={setSeverity} min={1} max={10} color={colors.error} testID="migraine-severity" />
          <Input label="Duration (hours)" value={duration} onChangeText={setDuration} keyboardType="numeric" testID="migraine-duration-input" />
          <Text variant="label">Triggers</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {MIGRAINE_TRIGGERS.map((t) => (
              <Chip key={t} label={t} active={triggers.includes(t)} onPress={() => toggleTrigger(t)} testID={`migraine-trigger-${t}`} />
            ))}
          </View>
          <Input label="Medication" value={medication} onChangeText={setMedication} placeholder="What helped?" testID="migraine-med-input" />
          <Input label="Recovery notes" value={recovery} onChangeText={setRecovery} placeholder="How did you recover?" testID="migraine-recovery-input" />
          <Input label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ minHeight: 80, textAlignVertical: "top", paddingTop: 10 }} testID="migraine-notes-input" />
          <Button title="Save" onPress={save} testID="migraine-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
