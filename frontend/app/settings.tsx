import React, { useEffect, useState } from "react";
import { View, Pressable, ScrollView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, ScreenHeader, Chip, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Settings, DEFAULT_SETTINGS } from "@/src/store";
import { requestNotificationPermission, fireLocalNotification } from "@/src/hooks/use-reminders";
import { pullNow, pushNow, getLastSyncAt, resetSyncState } from "@/src/hooks/use-sync";
import {
  enableBackgroundPush,
  disableBackgroundPush,
  sendServerTest,
  isPushSubscribed,
  syncPushPreferences,
} from "@/src/hooks/use-push";
import { useAuth } from "@/src/ctx/auth";

export default function SettingsScreen() {
  const { colors, mode, setMode, fontScale, setFontScale } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { user, logout } = useAuth();

  const [settings, setSettings] = usePersistent<Settings>(KEYS.settings, DEFAULT_SETTINGS);
  const [name, setName] = useState(user?.name || settings.userName);
  const [waterGoal, setWaterGoal] = useState(String(settings.waterGoal));
  const [readingGoal, setReadingGoal] = useState(String(settings.readingGoalYear));

  const [lastSync, setLastSync] = useState<string | null>(null);
  const [bgPushOn, setBgPushOn] = useState(false);

  useEffect(() => {
    (async () => {
      setLastSync(await getLastSyncAt());
      setBgPushOn(await isPushSubscribed());
    })();
  }, []);

  const saveProfile = () => {
    setSettings({
      ...settings,
      userName: name.trim() || "Sravs",
      waterGoal: parseInt(waterGoal, 10) || 8,
      readingGoalYear: parseInt(readingGoal, 10) || 12,
    });
    toast.show("Saved ✿");
    syncPushPreferences();
  };

  const toggleReminder = async (key: keyof Settings) => {
    const next = { ...settings, [key]: !settings[key] } as Settings;
    setSettings(next);
    await syncPushPreferences();
  };

  const exportData = async () => {
    const keys = Object.values(KEYS);
    const dump: Record<string, any> = {};
    for (const k of keys) {
      const raw = await AsyncStorage.getItem(k);
      dump[k] = raw ? JSON.parse(raw) : null;
    }
    const json = JSON.stringify(dump, null, 2);
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sravs-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.show("Backup downloaded ✿");
    } else {
      toast.show("Backup ready (check logs)");
      console.log(json);
    }
  };

  const syncNow = async () => {
    toast.show("Syncing…");
    const p = await pushNow();
    if (p.ok) {
      setLastSync(p.updated_at || new Date().toISOString());
      toast.show("Synced ✿");
    } else {
      toast.show(p.error || "Sync failed");
    }
  };

  const signOut = async () => {
    await resetSyncState();
    await logout();
    toast.show("Signed out");
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Settings" subtitle="Make it yours." onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.lg }}>
          {/* Account */}
          <Card padding="lg" variant="brandSecondary" style={{ borderColor: "transparent" }}>
            <Text variant="caption" color={colors.onBrandSecondary} weight="semibold">SIGNED IN AS</Text>
            <Text variant="heading" weight="semibold" color={colors.onBrandSecondary} style={{ marginTop: 4 }}>
              {user?.name || "Sravs"}
            </Text>
            <Text variant="caption" color={colors.onBrandSecondary} style={{ marginTop: 2, opacity: 0.75 }}>
              {user?.email}
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, flexWrap: "wrap" }}>
              <Button title="Sync now" size="sm" variant="secondary" onPress={syncNow} testID="settings-sync-now-button" />
              <Button title="Pull from cloud" size="sm" variant="secondary" onPress={async () => {
                const r = await pullNow();
                if (r.ok) {
                  toast.show(r.restored ? "Restored ✿" : "Nothing to pull");
                  if (r.restored) setTimeout(() => router.replace("/"), 500);
                } else toast.show(r.error || "Failed");
              }} testID="settings-sync-pull-button" />
              <Button title="Sign out" size="sm" variant="secondary" onPress={signOut} testID="settings-signout-button" />
            </View>
            {lastSync ? (
              <Text variant="caption" color={colors.onBrandSecondary} style={{ marginTop: spacing.md, opacity: 0.7 }}>
                Last synced {new Date(lastSync).toLocaleString()}
              </Text>
            ) : null}
          </Card>

          {/* Profile */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Profile</Text>
            <View style={{ marginTop: spacing.md, gap: spacing.md }}>
              <Input label="Display name" value={name} onChangeText={setName} testID="settings-name-input" />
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
              In-app notifications fire while the tab is open. Turn on background push below for reminders even when the app is closed.
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md, flexWrap: "wrap" }}>
              <Button title="Enable in-app" size="sm" variant="secondary" onPress={async () => {
                const res = await requestNotificationPermission();
                toast.show(res === "granted" ? "Enabled ✿" : "Blocked in browser");
              }} testID="settings-notif-enable-button" />
              <Button title="Test in-app" size="sm" variant="ghost" onPress={async () => {
                const res = await requestNotificationPermission();
                if (res !== "granted") return toast.show("Enable first");
                fireLocalNotification("✿ Sravs", "Your reminders are working.");
                toast.show("Sent");
              }} testID="settings-notif-test-button" />
            </View>

            <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: spacing.sm }} />

            <Text variant="label" weight="semibold" style={{ marginTop: 4 }}>Background push (works when tab is closed)</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>
              Delivered from our server. For best results on mobile, install this app from your browser's "Add to Home Screen".
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md, flexWrap: "wrap" }}>
              {!bgPushOn ? (
                <Button title="Enable background push" size="sm" onPress={async () => {
                  const r = await enableBackgroundPush();
                  if (r.ok) { setBgPushOn(true); toast.show("Background push on ✿"); }
                  else toast.show(r.error || "Could not enable");
                }} testID="settings-bgpush-enable-button" />
              ) : (
                <>
                  <Button title="Test background push" size="sm" variant="secondary" onPress={async () => {
                    const r = await sendServerTest();
                    toast.show(r.ok ? "Sent — check your notifications" : r.error || "Failed");
                  }} testID="settings-bgpush-test-button" />
                  <Button title="Turn off" size="sm" variant="ghost" onPress={async () => {
                    await disableBackgroundPush();
                    setBgPushOn(false);
                    toast.show("Background push off");
                  }} testID="settings-bgpush-disable-button" />
                </>
              )}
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
                style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10 }}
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
            </View>
            <Text variant="caption" color={colors.muted} style={{ marginTop: spacing.md }}>
              Your data lives privately under your account and syncs automatically.
            </Text>
          </Card>

          <Text variant="caption" color={colors.muted} center>Sravs · Made with softness ✿</Text>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
