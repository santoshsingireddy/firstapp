import React, { useEffect, useRef, useState } from "react";
import { View, Pressable, ScrollView, Animated, Easing, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing, radius, fonts } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Screen, useToast } from "@/src/components/ui";
import { AFFIRMATIONS, RELAXATION_CHECKLIST } from "@/src/data/content";
import { usePersistent, KEYS, Memory, uid } from "@/src/store";
import { pickImageAsBase64 } from "@/src/utils/pick-image";

export default function SelfCareScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();

  const [memories, setMemories] = usePersistent<Memory[]>(KEYS.memories, []);
  const [checklist, setChecklist] = usePersistent<string[]>("sravsos:relax-check", []);
  const [playlists, setPlaylists] = usePersistent<{ id: string; title: string; note?: string }[]>("sravsos:playlists", []);

  const [breathing, setBreathing] = useState(false);
  const [memoryModal, setMemoryModal] = useState(false);
  const [mTitle, setMTitle] = useState("");
  const [mNote, setMNote] = useState("");
  const [mDate, setMDate] = useState("");
  const [mPhoto, setMPhoto] = useState<string | undefined>();

  const [playlistModal, setPlaylistModal] = useState(false);
  const [pTitle, setPTitle] = useState("");
  const [pNote, setPNote] = useState("");

  const [affirmIdx, setAffirmIdx] = useState(0);
  useEffect(() => {
    setAffirmIdx(Math.floor(Math.random() * AFFIRMATIONS.length));
  }, []);

  // Breathing animation
  const scale = useRef(new Animated.Value(1)).current;
  const [phase, setPhase] = useState<"Inhale" | "Hold" | "Exhale">("Inhale");
  useEffect(() => {
    if (!breathing) {
      scale.setValue(1);
      setPhase("Inhale");
      return;
    }
    let cancelled = false;
    const loop = () => {
      if (cancelled) return;
      setPhase("Inhale");
      Animated.timing(scale, { toValue: 1.6, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(() => {
        if (cancelled) return;
        setPhase("Hold");
        setTimeout(() => {
          if (cancelled) return;
          setPhase("Exhale");
          Animated.timing(scale, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(() => {
            if (!cancelled) loop();
          });
        }, 2000);
      });
    };
    loop();
    return () => { cancelled = true; };
  }, [breathing]);

  const toggleCheck = (item: string) => {
    setChecklist((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const saveMemory = () => {
    if (!mTitle.trim()) return toast.show("Give it a title");
    setMemories((prev) => [{ id: uid(), title: mTitle.trim(), note: mNote || undefined, photo: mPhoto, date: mDate || new Date().toISOString().slice(0, 10) }, ...prev]);
    setMemoryModal(false);
    setMTitle(""); setMNote(""); setMDate(""); setMPhoto(undefined);
    toast.show("Memory saved ✿");
  };

  const savePlaylist = () => {
    if (!pTitle.trim()) return toast.show("Add a title");
    setPlaylists((prev) => [{ id: uid(), title: pTitle.trim(), note: pNote || undefined }, ...prev]);
    setPlaylistModal(false);
    setPTitle(""); setPNote("");
    toast.show("Playlist saved");
  };

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Self-Care Corner" subtitle="Sanctuary at your fingertips." onBack={() => router.back()} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.lg }}>
          {/* Affirmation */}
          <Card variant="brandTertiary" padding="xl" style={{ borderColor: "transparent" }}>
            <Text variant="caption" color={colors.onBrandTertiary} weight="semibold">AFFIRMATION</Text>
            <Text
              variant="title"
              color={colors.onBrandTertiary}
              style={{ marginTop: spacing.md, fontStyle: "italic", lineHeight: 34, textAlign: "center" }}
            >
              {AFFIRMATIONS[affirmIdx]}
            </Text>
            <Button
              title="Another"
              size="sm"
              variant="secondary"
              style={{ alignSelf: "center", marginTop: spacing.md }}
              onPress={() => setAffirmIdx((i) => (i + 1) % AFFIRMATIONS.length)}
              testID="selfcare-affirmation-next"
            />
          </Card>

          {/* Breathing */}
          <Card padding="xl" style={{ alignItems: "center" }}>
            <Text variant="heading" weight="semibold">Breathing exercise</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>4 · 2 · 4 · rest</Text>
            <View style={{ height: 200, width: "100%", alignItems: "center", justifyContent: "center", marginTop: spacing.md }}>
              <Animated.View
                style={{
                  width: 120, height: 120, borderRadius: 60,
                  backgroundColor: colors.brandPrimary, opacity: 0.85,
                  transform: [{ scale }],
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Text color="#fff" weight="semibold" style={{ fontFamily: fonts.display, fontSize: 20 }}>
                  {phase}
                </Text>
              </Animated.View>
            </View>
            <Button
              title={breathing ? "Stop" : "Begin"}
              onPress={() => setBreathing((b) => !b)}
              testID="selfcare-breath-button"
              style={{ marginTop: spacing.md }}
            />
          </Card>

          {/* Relaxation checklist */}
          <Card padding="lg">
            <Text variant="heading" weight="semibold">Relaxation checklist</Text>
            <Text variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: spacing.md }}>Do what feels doable.</Text>
            <View style={{ gap: spacing.sm }}>
              {RELAXATION_CHECKLIST.map((item) => {
                const done = checklist.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => toggleCheck(item)}
                    testID={`selfcare-check-${item.replace(/\s+/g, "-").toLowerCase()}`}
                    style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 6 }}
                  >
                    <View
                      style={{
                        width: 22, height: 22, borderRadius: 11,
                        borderWidth: 2,
                        borderColor: done ? colors.brandPrimary : colors.borderStrong,
                        backgroundColor: done ? colors.brandPrimary : "transparent",
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      {done && <Ionicons name="checkmark" size={14} color="#fff" />}
                    </View>
                    <Text style={{ textDecorationLine: done ? "line-through" : "none", opacity: done ? 0.6 : 1 }}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Comfort playlists */}
          <Card padding="lg">
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="heading" weight="semibold">Comfort playlists</Text>
              <Button title="+ Add" size="sm" variant="secondary" onPress={() => setPlaylistModal(true)} testID="selfcare-playlist-add" />
            </View>
            {playlists.length === 0 ? (
              <Text center color={colors.muted} style={{ marginTop: spacing.md }}>Save your favorite music/podcast titles here.</Text>
            ) : (
              <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
                {playlists.map((p) => (
                  <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.md, backgroundColor: colors.surfaceTertiary, borderRadius: radius.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text weight="semibold">{p.title}</Text>
                      {p.note ? <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>{p.note}</Text> : null}
                    </View>
                    <Pressable onPress={() => setPlaylists((prev) => prev.filter((x) => x.id !== p.id))} hitSlop={12} testID={`selfcare-playlist-delete-${p.id}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </Card>

          {/* Memories */}
          <Card padding="lg">
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="heading" weight="semibold">Happy memories</Text>
              <Button title="+ Save" size="sm" variant="secondary" onPress={() => setMemoryModal(true)} testID="selfcare-memory-add" />
            </View>
            {memories.length === 0 ? (
              <Text center color={colors.muted} style={{ marginTop: spacing.md }}>No memories saved yet.</Text>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md }}>
                {memories.map((m) => (
                  <View key={m.id} style={{ width: "48%", padding: spacing.md, backgroundColor: colors.brandSecondary, borderRadius: radius.md }}>
                    {m.photo ? (
                      <Image source={{ uri: m.photo }} style={{ width: "100%", height: 90, borderRadius: radius.sm, marginBottom: spacing.sm }} resizeMode="cover" />
                    ) : null}
                    <Text weight="semibold" color={colors.onBrandSecondary}>{m.title}</Text>
                    <Text variant="caption" color={colors.onBrandSecondary} style={{ marginTop: 2, opacity: 0.7 }}>{m.date}</Text>
                    {m.note ? <Text variant="caption" color={colors.onBrandSecondary} style={{ marginTop: 6 }}>{m.note}</Text> : null}
                    <Pressable style={{ position: "absolute", top: 6, right: 6 }} onPress={() => setMemories((prev) => prev.filter((x) => x.id !== m.id))} hitSlop={12} testID={`selfcare-memory-delete-${m.id}`}>
                      <Ionicons name="close" size={14} color={colors.onBrandSecondary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </ScrollView>
      </SafeAreaView>

      <BottomModal visible={memoryModal} onClose={() => setMemoryModal(false)} title="Save a memory">
        <View style={{ gap: spacing.md }}>
          <Input label="Title" value={mTitle} onChangeText={setMTitle} placeholder="Sunset walk with mom" testID="memory-title-input" />
          <Input label="Note (optional)" value={mNote} onChangeText={setMNote} multiline numberOfLines={3} style={{ minHeight: 90, textAlignVertical: "top", paddingTop: 10 }} testID="memory-note-input" />
          <Input label="Date (YYYY-MM-DD)" value={mDate} onChangeText={setMDate} placeholder={new Date().toISOString().slice(0, 10)} testID="memory-date-input" />
          <View>
            <Text variant="label" color={colors.onSurfaceTertiary}>Photo (optional)</Text>
            {mPhoto ? (
              <View style={{ marginTop: 8, position: "relative" }}>
                <Image source={{ uri: mPhoto }} style={{ width: "100%", height: 160, borderRadius: radius.sm }} resizeMode="cover" />
                <Pressable
                  onPress={() => setMPhoto(undefined)}
                  testID="memory-photo-remove"
                  style={{ position: "absolute", top: 8, right: 8, backgroundColor: "rgba(0,0,0,0.5)", width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="close" size={18} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <Button
                title="+ Add photo"
                variant="secondary"
                size="sm"
                style={{ alignSelf: "flex-start", marginTop: 6 }}
                onPress={async () => {
                  const b64 = await pickImageAsBase64();
                  if (b64) setMPhoto(b64);
                }}
                testID="memory-photo-pick"
              />
            )}
          </View>
          <Button title="Save" onPress={saveMemory} testID="memory-save-button" />
        </View>
      </BottomModal>

      <BottomModal visible={playlistModal} onClose={() => setPlaylistModal(false)} title="Comfort playlist">
        <View style={{ gap: spacing.md }}>
          <Input label="Title" value={pTitle} onChangeText={setPTitle} placeholder="Rainy day jazz" testID="playlist-title-input" />
          <Input label="Note / where to find it" value={pNote} onChangeText={setPNote} placeholder="Spotify, YouTube, etc." testID="playlist-note-input" />
          <Button title="Save" onPress={savePlaylist} testID="playlist-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
