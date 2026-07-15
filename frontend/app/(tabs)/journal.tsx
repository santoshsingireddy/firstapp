import React, { useMemo, useState } from "react";
import { View, Pressable, FlatList, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Chip, ChipRow, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, JournalEntry, uid, todayISO } from "@/src/store";
import { REFLECTION_PROMPTS } from "@/src/data/content";
import { pickImageAsBase64 } from "@/src/utils/pick-image";

type Filter = "all" | "daily" | "gratitude" | "reflection";

export default function JournalScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const [entries, setEntries] = usePersistent<JournalEntry[]>(KEYS.journal, []);
  const [filter, setFilter] = useState<Filter>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<"daily" | "gratitude" | "reflection">("daily");
  const [tags, setTags] = useState<string>("");
  const [moodBefore, setMoodBefore] = useState<number | undefined>();
  const [moodAfter, setMoodAfter] = useState<number | undefined>();
  const [photo, setPhoto] = useState<string | undefined>();

  const filtered = useMemo(() => {
    const arr = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));
    if (filter === "all") return arr;
    return arr.filter((e) => e.type === filter);
  }, [entries, filter]);

  const openNew = (t: "daily" | "gratitude" | "reflection" = "daily") => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setType(t);
    setTags("");
    setMoodBefore(undefined);
    setMoodAfter(undefined);
    setPhoto(undefined);
    setModalOpen(true);
  };

  const openEdit = (e: JournalEntry) => {
    setEditingId(e.id);
    setTitle(e.title ?? "");
    setBody(e.body);
    setType(e.type);
    setTags(e.tags.join(", "));
    setMoodBefore(e.moodBefore);
    setMoodAfter(e.moodAfter);
    setPhoto(e.photo);
    setModalOpen(true);
  };

  const save = () => {
    if (!body.trim()) {
      toast.show("Write something first ✿");
      return;
    }
    const parsedTags = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (editingId) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === editingId
            ? { ...e, title, body, type, tags: parsedTags, moodBefore, moodAfter, photo }
            : e
        )
      );
      toast.show("Entry updated");
    } else {
      const entry: JournalEntry = {
        id: uid(),
        date: todayISO(),
        title: title || undefined,
        body,
        type,
        tags: parsedTags,
        moodBefore,
        moodAfter,
        photo,
        createdAt: new Date().toISOString(),
      };
      setEntries((prev) => [entry, ...prev]);
      toast.show("Entry saved ✿");
    }
    setModalOpen(false);
  };

  const del = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    toast.show("Entry removed");
  };

  const prompt = useMemo(
    () => REFLECTION_PROMPTS[new Date().getDay() % REFLECTION_PROMPTS.length],
    []
  );

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader
          title="Journal"
          subtitle="A soft place to land."
          right={
            <Button
              title="New"
              onPress={() => openNew("daily")}
              testID="journal-new-button"
              icon={<Ionicons name="add" size={16} color={colors.onBrandPrimary} />}
            />
          }
        />

        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
          <Card variant="brandTertiary" padding="lg" style={{ borderColor: "transparent" }}>
            <Text variant="caption" color={colors.onBrandTertiary} weight="semibold">
              PROMPT FOR TODAY
            </Text>
            <Text variant="heading" color={colors.onBrandTertiary} style={{ marginTop: 6, fontStyle: "italic" }}>
              {prompt}
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
              <Button title="Reflect on this" size="sm" onPress={() => openNew("reflection")} testID="journal-reflect-button" />
              <Button title="Gratitude" size="sm" variant="secondary" onPress={() => openNew("gratitude")} testID="journal-gratitude-button" />
            </View>
          </Card>
        </View>

        <ChipRow>
          {(["all", "daily", "gratitude", "reflection"] as Filter[]).map((f) => (
            <Chip key={f} label={f[0].toUpperCase() + f.slice(1)} active={filter === f} onPress={() => setFilter(f)} testID={`journal-filter-${f}`} />
          ))}
        </ChipRow>

        <FlatList
          data={filtered}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: 120, gap: spacing.md }}
          ListEmptyComponent={
            <Card padding="xl" style={{ marginTop: spacing.lg }}>
              <Text center color={colors.muted}>No entries yet.</Text>
              <Button title="Write your first thought" variant="secondary" size="sm" style={{ marginTop: spacing.md, alignSelf: "center" }} onPress={() => openNew("daily")} />
            </Card>
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => openEdit(item)} testID={`journal-entry-${item.id}`}>
              <Card padding="lg">
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text variant="caption" color={colors.muted}>
                    {new Date(item.date).toDateString()} · {item.type}
                  </Text>
                  <Pressable onPress={() => del(item.id)} testID={`journal-delete-${item.id}`} hitSlop={12}>
                    <Ionicons name="trash-outline" size={16} color={colors.muted} />
                  </Pressable>
                </View>
                {item.title ? (
                  <Text variant="heading" weight="semibold" style={{ marginTop: 4 }}>
                    {item.title}
                  </Text>
                ) : null}
                {item.photo ? (
                  <Image
                    source={{ uri: item.photo }}
                    style={{ width: "100%", height: 180, borderRadius: radius.sm, marginTop: spacing.sm, backgroundColor: colors.surfaceTertiary }}
                    resizeMode="cover"
                  />
                ) : null}
                <Text style={{ marginTop: 6 }} numberOfLines={3} color={colors.onSurfaceTertiary}>
                  {item.body}
                </Text>
                {item.tags.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.md }}>
                    {item.tags.map((t) => (
                      <View key={t} style={{
                        backgroundColor: colors.brandSecondary,
                        paddingHorizontal: 10, paddingVertical: 4,
                        borderRadius: radius.pill,
                      }}>
                        <Text variant="caption" color={colors.onBrandSecondary} weight="semibold">
                          #{t}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                {(item.moodBefore || item.moodAfter) && (
                  <Text variant="caption" color={colors.muted} style={{ marginTop: spacing.md }}>
                    Mood {item.moodBefore ? `${["","😔","😕","😌","🙂","🥰"][item.moodBefore]} → ` : ""}{item.moodAfter ? ["","😔","😕","😌","🙂","🥰"][item.moodAfter] : ""}
                  </Text>
                )}
              </Card>
            </Pressable>
          )}
        />
      </SafeAreaView>

      <BottomModal visible={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? "Edit entry" : "New entry"}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["daily", "gratitude", "reflection"] as const).map((t) => (
              <Chip key={t} label={t[0].toUpperCase() + t.slice(1)} active={type === t} onPress={() => setType(t)} testID={`journal-type-${t}`} />
            ))}
          </View>
          <Input label="Title (optional)" value={title} onChangeText={setTitle} placeholder="Give this a name…" testID="journal-title-input" />
          <Input
            label="Write"
            value={body}
            onChangeText={setBody}
            placeholder="Let it out, softly…"
            multiline
            numberOfLines={6}
            style={{ minHeight: 140, textAlignVertical: "top", paddingTop: 10 }}
            testID="journal-body-input"
          />
          <Input label="Tags (comma separated)" value={tags} onChangeText={setTags} placeholder="gratitude, calm, growth" testID="journal-tags-input" />

          <View>
            <Text variant="label" color={colors.onSurfaceTertiary}>Photo (optional)</Text>
            {photo ? (
              <View style={{ marginTop: 8, position: "relative" }}>
                <Image source={{ uri: photo }} style={{ width: "100%", height: 180, borderRadius: radius.sm }} resizeMode="cover" />
                <Pressable
                  onPress={() => setPhoto(undefined)}
                  testID="journal-photo-remove"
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
                  if (b64) setPhoto(b64);
                }}
                testID="journal-photo-pick"
              />
            )}
          </View>

          <View>
            <Text variant="label" color={colors.onSurfaceTertiary}>Mood before</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setMoodBefore(moodBefore === n ? undefined : n)}
                  testID={`journal-moodbefore-${n}`}
                  style={{
                    width: 44, height: 44, borderRadius: 22,
                    alignItems: "center", justifyContent: "center",
                    backgroundColor: moodBefore === n ? colors.brandPrimary : colors.surfaceTertiary,
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{["", "😔", "😕", "😌", "🙂", "🥰"][n]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View>
            <Text variant="label" color={colors.onSurfaceTertiary}>Mood after</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setMoodAfter(moodAfter === n ? undefined : n)}
                  testID={`journal-moodafter-${n}`}
                  style={{
                    width: 44, height: 44, borderRadius: 22,
                    alignItems: "center", justifyContent: "center",
                    backgroundColor: moodAfter === n ? colors.brandPrimary : colors.surfaceTertiary,
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{["", "😔", "😕", "😌", "🙂", "🥰"][n]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Button title={editingId ? "Update" : "Save entry"} onPress={save} testID="journal-save-button" />
        </View>
      </BottomModal>
    </Screen>
  );
}
