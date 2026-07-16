import React, { useState } from "react";
import { View, ScrollView, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius, fonts } from "@/src/theme";
import { Text, Card, Button, Input, Screen, useToast } from "@/src/components/ui";
import { useAuth } from "@/src/ctx/auth";

type Mode = "login" | "register";

export default function AuthScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { login, register, isLoading } = useAuth();

  const [mode, setMode] = useState<Mode>("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }
    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    const res =
      mode === "register"
        ? await register(email.trim().toLowerCase(), password, name.trim() || undefined)
        : await login(email.trim().toLowerCase(), password);
    setBusy(false);
    if (res.ok) {
      toast.show(mode === "register" ? "Welcome ✿" : "Welcome back ✿");
      router.replace("/(tabs)");
    } else {
      setError(res.error || "Something went wrong.");
    }
  };

  return (
    <Screen>
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, padding: spacing.xl, justifyContent: "center" }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Brand */}
            <View style={{ alignItems: "center", marginBottom: spacing["2xl"] }}>
              <View
                style={{
                  width: 64, height: 64, borderRadius: 32,
                  backgroundColor: colors.brandSecondary,
                  alignItems: "center", justifyContent: "center",
                  marginBottom: spacing.md,
                }}
              >
                <Text style={{ fontFamily: fonts.display, fontSize: 32 }} color={colors.onBrandSecondary}>✿</Text>
              </View>
              <Text variant="display" weight="semibold">Sravs</Text>
              <Text variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
                Your quiet, private companion.
              </Text>
            </View>

            <Card padding="xl">
              {/* Tabs */}
              <View style={{ flexDirection: "row", backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, padding: 4, marginBottom: spacing.lg }}>
                <Pressable
                  onPress={() => setMode("register")}
                  testID="auth-tab-register"
                  style={{
                    flex: 1, paddingVertical: 10, borderRadius: radius.pill,
                    backgroundColor: mode === "register" ? colors.brandPrimary : "transparent",
                    alignItems: "center",
                  }}
                >
                  <Text weight="semibold" color={mode === "register" ? colors.onBrandPrimary : colors.onSurface}>
                    Create account
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setMode("login")}
                  testID="auth-tab-login"
                  style={{
                    flex: 1, paddingVertical: 10, borderRadius: radius.pill,
                    backgroundColor: mode === "login" ? colors.brandPrimary : "transparent",
                    alignItems: "center",
                  }}
                >
                  <Text weight="semibold" color={mode === "login" ? colors.onBrandPrimary : colors.onSurface}>
                    Sign in
                  </Text>
                </Pressable>
              </View>

              <View style={{ gap: spacing.md }}>
                {mode === "register" && (
                  <Input
                    label="Name (optional)"
                    value={name}
                    onChangeText={setName}
                    placeholder="Sravs"
                    autoCapitalize="words"
                    testID="auth-name-input"
                  />
                )}
                <Input
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  testID="auth-email-input"
                />
                <Input
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                  secureTextEntry
                  autoCapitalize="none"
                  testID="auth-password-input"
                />
                {error ? (
                  <Text variant="caption" color={colors.error} testID="auth-error-text">{error}</Text>
                ) : null}
                <Button
                  title={busy ? "…" : mode === "register" ? "Create my account" : "Sign in"}
                  onPress={submit}
                  disabled={busy || isLoading}
                  testID="auth-submit-button"
                  style={{ marginTop: spacing.sm }}
                />
              </View>

              <Text variant="caption" color={colors.muted} style={{ marginTop: spacing.lg, textAlign: "center" }}>
                Your data is private to your account. Passwords are hashed with bcrypt; we never store them in plain text.
              </Text>
            </Card>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
