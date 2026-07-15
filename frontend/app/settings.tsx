import React, { useState } from "react";
import { View, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, ScreenHeader, Chip, Screen, useToast, LikertSlider } from "@/src/components/ui";
import { usePersistent, KEYS, Settings, DEFAULT_SETTINGS } from "@/src/store";
import { requestNotificationPermission, fireLocalNotification } from "@/src/hooks/use-reminders";

export default function SettingsScreen() {
  const { colors, mode, setMode, isDark, fontScale, setFontScale } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [settings, setSettings] = usePersistent<Settings>(KEYS.settings, DEFAULT_SETTINGS);
  const [name, setName] = useState(settings.userName);
  const [waterGoal, setWaterGoal] = useState(String(settings.waterGoal));
  const [readingGoal, setReadingGoal] = useState(String(settings.readingGoalYear));

  const saveProfile = () => {
    setSettings({
      ...settings,
      userName: name.trim() || "friend",
      waterGoal: parseInt(waterGoal, 10) || 8,
      readingGoalYear: parseInt(readingGoal, 10) || 12,
    });
    toast.show("Saved ✿");
  };

  const toggleReminder = (key: keyof Settings) => {
    setSettings({ ...settings, [key]: !settings[key] } as Settings);
  };

  const exportData = async () => {
    const keys = Object.values(KEYS);
    const dump: Record<string, any> = {};
    for (const k of keys) {
      const raw = await AsyncStorage.getItem(k);
      dump[k] = raw ? JSON.parse(raw) : null;
    }
    const json = JSON.stringify(dump, null, 2);
    if (typeof window !== "undefined" && (window as any).document) {
      // Web download
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = (window as any).document.createElement("a");
      a.href = url;
      a.download = `sravsos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.show("Backup downloaded ✿");
    } else {
      toast.show("Backup ready (copy from logs)");
      console.log(json);
    }
  };

  const wipeData = async () => {
    for (const k of Object.values(KEYS)) await AsyncStorage.removeItem(k);
    toast.show("All data cleared");
    setTimeout(() => router.replace("/"), 500);
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Settings" subtitle="Make it yours." onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.lg }}>
          {/* Profile */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Profile</Text>
            <View style={{ marginTop: spacing.md, gap: spacing.md }}>
              <Input label="Your name" value={name} onChangeText={setName} testID="settings-name-input" />
              <View style={{ flexDirection: "row", gap: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <Input label="Daily water goal (glasses)" value={waterGoal} onChangeText={setWaterGoal} keyboardType="numeric" testID="settings-watergoal-input" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Reading goal / year" value={readingGoal} onChangeText={setReadingGoal} keyboardType="numeric" testID="settings-readinggoal-input" />
                </View>
              </View>
              <Button title="Save profile" onPress={saveProfile} testID="settings-save-profile-button" />
            </View>
          </Card>

          {/* Theme */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Theme</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: spacing.md }}>
              <Chip label="Light" active={mode === "light"} onPress={() => setMode("light")} testID="settings-theme-light" />
              <Chip label="Dark" active={mode === "dark"} onPress={() => setMode("dark")} testID="settings-theme-dark" />
              <Chip label="System" active={mode === "system"} onPress={() => setMode("system")} testID="settings-theme-system" />
            </View>
          </Card>

          {/* Font size */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Font size</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>Currently {Math.round(fontScale * 100)}%</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[0.9, 1, 1.15, 1.3].map((s) => (
                <Chip key={s} label={`${Math.round(s * 100)}%`} active={fontScale === s} onPress={() => setFontScale(s)} testID={`settings-fontsize-${Math.round(s*100)}`} />
              ))}
            </View>
          </Card>

          {/* Notifications */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Reminders</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>
              Gentle browser notifications throughout the day. Keep this tab open to receive them.
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md, flexWrap: "wrap" }}>
              <Button
                title="Enable notifications"
                size="sm"
                variant="secondary"
                onPress={async () => {
                  const res = await requestNotificationPermission();
                  toast.show(res === "granted" ? "Notifications enabled ✿" : res === "denied" ? "Blocked in browser settings" : "Not available here");
                }}
                testID="settings-notif-enable-button"
              />
              <Button
                title="Send test notification"
                size="sm"
                variant="ghost"
                onPress={async () => {
                  const res = await requestNotificationPermission();
                  if (res !== "granted") return toast.show("Enable notifications first");
                  fireLocalNotification("✿ Sravs, this is a gentle test", "Your reminders are working. Take care of yourself today.");
                  toast.show("Sent — check your desktop");
                }}
                testID="settings-notif-test-button"
              />
            </View>
            {[
              { key: "notifyWater", label: "Drink water (10, 13, 16, 19)" },
              { key: "notifySleep", label: "Wind down (22:00)" },
              { key: "notifyJournal", label: "Journal (21:00)" },
              { key: "notifyRead", label: "Read (20:00)" },
              { key: "notifyHabits", label: "Habits check-in (09:00)" },
            ].map((it) => (
              <Pressable
                key={it.key}
                onPress={() => toggleReminder(it.key as keyof Settings)}
                testID={`settings-notify-${it.key}`}
                style={{
                  flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                  paddingVertical: 10,
                }}
              >
                <Text>{it.label}</Text>
                <View
                  style={{
                    width: 46, height: 26, borderRadius: 13,
                    backgroundColor: (settings as any)[it.key] ? colors.brandPrimary : colors.surfaceTertiary,
                    justifyContent: "center", padding: 3,
                  }}
                >
                  <View
                    style={{
                      width: 20, height: 20, borderRadius: 10,
                      backgroundColor: "#fff",
                      alignSelf: (settings as any)[it.key] ? "flex-end" : "flex-start",
                    }}
                  />
                </View>
              </Pressable>
            ))}
          </Card>

          {/* Data */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Data</Text>
            <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
              <Button title="Export data (backup)" variant="secondary" onPress={exportData} testID="settings-export-button" />
              <Button title="Clear all data" variant="ghost" onPress={wipeData} testID="settings-clear-button" />
            </View>
          </Card>

          <Text variant="caption" color={colors.muted} center>Sravs · Made with softness ✿</Text>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
