import React from "react";
import { View, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, ScreenHeader, Screen } from "@/src/components/ui";

const ITEMS: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: string;
  desc: string;
  color: "brand" | "brandSecondary" | "brandTertiary" | "tertiary";
}[] = [
  { label: "Tasks", icon: "checkbox-outline", href: "/tasks", desc: "Today · Upcoming · Done", color: "brandSecondary" },
  { label: "Habits", icon: "leaf-outline", href: "/habits", desc: "Streaks & rhythms", color: "brand" },
  { label: "Goals", icon: "compass-outline", href: "/goals", desc: "Life projects & milestones", color: "brandTertiary" },
  { label: "Self-care", icon: "flower-outline", href: "/self-care", desc: "Breathe · reset · rest", color: "brandSecondary" },
  { label: "Wellness support", icon: "medkit-outline", href: "/wellness-support", desc: "Migraine log & patterns", color: "tertiary" },
  { label: "Analytics", icon: "stats-chart-outline", href: "/analytics", desc: "Your gentle trends", color: "tertiary" },
  { label: "Search", icon: "search-outline", href: "/search", desc: "Find anything", color: "tertiary" },
  { label: "Settings", icon: "settings-outline", href: "/settings", desc: "Themes & preferences", color: "tertiary" },
];

export default function MoreScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="More" subtitle="Everything else, tucked in." />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
          {ITEMS.map((it) => (
            <Pressable
              key={it.label}
              onPress={() => router.push(it.href as any)}
              testID={`more-item-${it.label.replace(/\s+/g, "-").toLowerCase()}`}
            >
              <Card padding="lg" variant={it.color as any} style={it.color !== "tertiary" ? { borderColor: "transparent" } : undefined}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                  <View
                    style={{
                      width: 46, height: 46, borderRadius: 23,
                      backgroundColor: colors.surface,
                      alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <Ionicons name={it.icon} size={22} color={colors.brandPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="heading" weight="semibold">{it.label}</Text>
                    <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>{it.desc}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                </View>
              </Card>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
