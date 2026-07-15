import React, { useMemo, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, ScreenHeader, LikertSlider, ChipRow, Chip, BarChart, Screen, Input, BottomModal, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, MoodEntry, todayISO, uid } from "@/src/store";
import { SELF_CARE_ACTIVITIES } from "@/src/data/content";

export default function WellnessScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const router = useRouter();

  const [entries, setEntries] = usePersistent<MoodEntry[]>(KEYS.mood, []);
  const today = todayISO();
  const todayEntry = entries.find((e) => e.date === today);

  const [mood, setMood] = useState(todayEntry?.mood ?? 3);
  const [stress, setStress] = useState(todayEntry?.stress ?? 3);
  const [energy, setEnergy] = useState(todayEntry?.energy ?? 3);
  const [sleepH, setSleepH] = useState(String(todayEntry?.sleep ?? ""));
  const [waterN, setWaterN] = useState(String(todayEntry?.water ?? ""));
  const [selfCare, setSelfCare] = useState<string[]>(todayEntry?.selfCare ?? []);
  const [note, setNote] = useState(todayEntry?.note ?? "");
  const [view, setView] = useState<"log" | "trends">("log");

  const save = () => {
    setEntries((prev) => {
      const others = prev.filter((e) => e.date !== today);
      return [
        ...others,
        {
          id: todayEntry?.id ?? uid(),
          date: today,
          mood,
          stress,
          energy,
          sleep: parseFloat(sleepH) || 0,
          water: parseInt(waterN, 10) || 0,
          selfCare,
          note,
        },
      ];
    });
    toast.show("Saved ✿");
  };

  const toggleSelfCare = (tag: string) => {
    setSelfCare((s) => (s.includes(tag) ? s.filter((t) => t !== tag) : [...s, tag]));
  };

  // Trend data - last 7 days
  const week = useMemo(() => {
    const arr: { label: string; mood: number; energy: number; stress: number; sleep: number; water: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const e = entries.find((x) => x.date === iso);
      arr.push({
        label: ["S", "M", "T", "W", "T", "F", "S"][d.getDay()],
        mood: e?.mood ?? 0,
        energy: e?.energy ?? 0,
        stress: e?.stress ?? 0,
        sleep: e?.sleep ?? 0,
        water: e?.water ?? 0,
      });
    }
    return arr;
  }, [entries]);

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader
          title="Wellness"
          subtitle="Softly, one day at a time."
          right={
            <Button
              title="Migraine log"
              size="sm"
              variant="ghost"
              onPress={() => router.push("/wellness-support")}
              testID="wellness-migraine-button"
            />
          }
        />

        <ChipRow>
          <Chip label="Today's log" active={view === "log"} onPress={() => setView("log")} testID="wellness-view-log" />
          <Chip label="Trends" active={view === "trends"} onPress={() => setView("trends")} testID="wellness-view-trends" />
        </ChipRow>

        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.lg }}>
          {view === "log" ? (
            <>
              <Card padding="lg">
                <Text variant="heading" weight="semibold">Mood</Text>
                <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>How does today feel?</Text>
                <LikertSlider value={mood} onChange={setMood} labels={["😔", "😕", "😌", "🙂", "🥰"]} testID="wellness-mood" />
              </Card>

              <Card padding="lg">
                <Text variant="heading" weight="semibold">Stress</Text>
                <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>1 = peaceful · 5 = heavy</Text>
                <LikertSlider value={stress} onChange={setStress} color={colors.error} testID="wellness-stress" />
              </Card>

              <Card padding="lg">
                <Text variant="heading" weight="semibold">Energy</Text>
                <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>1 = tired · 5 = vibrant</Text>
                <LikertSlider value={energy} onChange={setEnergy} color={colors.warning} testID="wellness-energy" />
              </Card>

              <View style={{ flexDirection: "row", gap: spacing.md }}>
                <Card padding="lg" style={{ flex: 1 }}>
                  <Text variant="heading" weight="semibold">Sleep</Text>
                  <Input value={sleepH} onChangeText={setSleepH} keyboardType="numeric" placeholder="hours" style={{ marginTop: spacing.sm }} testID="wellness-sleep-input" />
                </Card>
                <Card padding="lg" style={{ flex: 1 }}>
                  <Text variant="heading" weight="semibold">Water</Text>
                  <Input value={waterN} onChangeText={setWaterN} keyboardType="numeric" placeholder="glasses" style={{ marginTop: spacing.sm }} testID="wellness-water-input" />
                </Card>
              </View>

              <Card padding="lg">
                <Text variant="heading" weight="semibold">Self-care</Text>
                <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>What did you do for yourself?</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {SELF_CARE_ACTIVITIES.map((t) => (
                    <Chip key={t} label={t} active={selfCare.includes(t)} onPress={() => toggleSelfCare(t)} testID={`wellness-selfcare-${t}`} />
                  ))}
                </View>
              </Card>

              <Input label="Note (optional)" value={note} onChangeText={setNote} multiline numberOfLines={3} style={{ minHeight: 90, textAlignVertical: "top", paddingTop: 10 }} testID="wellness-note-input" />

              <Button title="Save today's log" onPress={save} testID="wellness-save-button" />
            </>
          ) : (
            <>
              <Card padding="lg">
                <Text variant="heading" weight="semibold">Mood · last 7 days</Text>
                <View style={{ marginTop: spacing.md }}>
                  <BarChart data={week.map((w) => w.mood)} labels={week.map((w) => w.label)} color={colors.brandPrimary} />
                </View>
              </Card>
              <Card padding="lg">
                <Text variant="heading" weight="semibold">Energy vs Stress</Text>
                <View style={{ marginTop: spacing.md }}>
                  <BarChart data={week.map((w) => w.energy)} labels={week.map((w) => w.label)} color={colors.warning} />
                  <View style={{ height: 8 }} />
                  <BarChart data={week.map((w) => w.stress)} labels={week.map((w) => w.label)} color={colors.error} />
                </View>
                <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.md }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.warning }} />
                    <Text variant="caption">Energy</Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.error }} />
                    <Text variant="caption">Stress</Text>
                  </View>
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
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
