import React, { useMemo, useState } from "react";
import { View, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTheme, spacing } from "@/src/theme";
import { Text, Card, Input, ScreenHeader, Screen } from "@/src/components/ui";
import { usePersistent, KEYS, JournalEntry, Task, Book, Goal, BookNote, BookQuote } from "@/src/store";

export default function SearchScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [q, setQ] = useState("");

  const [journal] = usePersistent<JournalEntry[]>(KEYS.journal, []);
  const [tasks] = usePersistent<Task[]>(KEYS.tasks, []);
  const [books] = usePersistent<Book[]>(KEYS.books, []);
  const [goals] = usePersistent<Goal[]>(KEYS.goals, []);
  const [notes] = usePersistent<BookNote[]>(KEYS.bookNotes, []);
  const [quotes] = usePersistent<BookQuote[]>(KEYS.bookQuotes, []);

  const term = q.trim().toLowerCase();

  const results = useMemo(() => {
    if (!term) return null;
    const m = (s?: string) => (s ?? "").toLowerCase().includes(term);
    return {
      journal: journal.filter((e) => m(e.title) || m(e.body) || e.tags.some((t) => m(t))),
      tasks: tasks.filter((t) => m(t.title) || m(t.notes)),
      books: books.filter((b) => m(b.title) || m(b.author)),
      goals: goals.filter((g) => m(g.title) || m(g.description)),
      notes: notes.filter((n) => m(n.text)),
      quotes: quotes.filter((q) => m(q.text) || m(q.author)),
    };
  }, [term, journal, tasks, books, goals, notes, quotes]);

  const total = results
    ? results.journal.length + results.tasks.length + results.books.length + results.goals.length + results.notes.length + results.quotes.length
    : 0;

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader title="Search" subtitle="Find anything in your space." onBack={() => router.back()} />
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
          <Input value={q} onChangeText={setQ} placeholder="Search journal, tasks, books, goals…" autoFocus testID="search-input" />
        </View>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
          {!term ? (
            <Card padding="xl"><Text center color={colors.muted}>Type to search across everything.</Text></Card>
          ) : total === 0 ? (
            <Card padding="xl"><Text center color={colors.muted}>No matches. Try a different word.</Text></Card>
          ) : (
            <>
              {results!.journal.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Journal · {results!.journal.length}</Text>
                  {results!.journal.map((e) => (
                    <Pressable key={e.id} onPress={() => router.push("/(tabs)/journal")} testID={`search-journal-${e.id}`} style={{ paddingVertical: 8 }}>
                      <Text weight="semibold">{e.title || "Untitled"}</Text>
                      <Text variant="caption" color={colors.muted} numberOfLines={1}>{e.body}</Text>
                    </Pressable>
                  ))}
                </Card>
              )}
              {results!.tasks.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Tasks · {results!.tasks.length}</Text>
                  {results!.tasks.map((t) => (
                    <Pressable key={t.id} onPress={() => router.push("/tasks")} testID={`search-task-${t.id}`} style={{ paddingVertical: 8 }}>
                      <Text weight="semibold">{t.title}</Text>
                      <Text variant="caption" color={colors.muted}>{t.priority}{t.dueDate ? ` · ${t.dueDate.slice(0,10)}` : ""}</Text>
                    </Pressable>
                  ))}
                </Card>
              )}
              {results!.books.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Books · {results!.books.length}</Text>
                  {results!.books.map((b) => (
                    <Pressable key={b.id} onPress={() => router.push("/(tabs)/reading")} testID={`search-book-${b.id}`} style={{ paddingVertical: 8 }}>
                      <Text weight="semibold">{b.title}</Text>
                      {b.author && <Text variant="caption" color={colors.muted}>by {b.author}</Text>}
                    </Pressable>
                  ))}
                </Card>
              )}
              {results!.goals.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Goals · {results!.goals.length}</Text>
                  {results!.goals.map((g) => (
                    <Pressable key={g.id} onPress={() => router.push("/goals")} testID={`search-goal-${g.id}`} style={{ paddingVertical: 8 }}>
                      <Text weight="semibold">{g.title}</Text>
                      <Text variant="caption" color={colors.muted}>{g.progress}%</Text>
                    </Pressable>
                  ))}
                </Card>
              )}
              {results!.notes.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Reading notes · {results!.notes.length}</Text>
                  {results!.notes.map((n) => (
                    <Pressable key={n.id} onPress={() => router.push("/(tabs)/reading")} testID={`search-note-${n.id}`} style={{ paddingVertical: 8 }}>
                      <Text numberOfLines={2}>{n.text}</Text>
                    </Pressable>
                  ))}
                </Card>
              )}
              {results!.quotes.length > 0 && (
                <Card padding="lg">
                  <Text variant="heading" weight="semibold">Quotes · {results!.quotes.length}</Text>
                  {results!.quotes.map((q) => (
                    <Pressable key={q.id} onPress={() => router.push("/(tabs)/reading")} testID={`search-quote-${q.id}`} style={{ paddingVertical: 8 }}>
                      <Text style={{ fontStyle: "italic" }} numberOfLines={2}>“{q.text}”</Text>
                    </Pressable>
                  ))}
                </Card>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
