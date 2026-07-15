import React, { useMemo, useState } from "react";
import { View, ScrollView, Pressable, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useTheme, spacing, radius } from "@/src/theme";
import { Text, Card, Button, Input, BottomModal, ScreenHeader, Chip, ChipRow, ProgressBar, Screen, useToast } from "@/src/components/ui";
import { usePersistent, KEYS, Book, BookQuote, BookNote, Settings, DEFAULT_SETTINGS, uid, todayISO } from "@/src/store";

type Tab = "reading" | "want" | "finished" | "quotes" | "notes";

export default function ReadingScreen() {
  const { colors } = useTheme();
  const toast = useToast();

  const [books, setBooks] = usePersistent<Book[]>(KEYS.books, []);
  const [quotes, setQuotes] = usePersistent<BookQuote[]>(KEYS.bookQuotes, []);
  const [notes, setNotes] = usePersistent<BookNote[]>(KEYS.bookNotes, []);
  const [settings] = usePersistent<Settings>(KEYS.settings, DEFAULT_SETTINGS);

  const [tab, setTab] = useState<Tab>("reading");

  const [bookModal, setBookModal] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState("");
  const [bAuthor, setBAuthor] = useState("");
  const [bTotal, setBTotal] = useState("");
  const [bPagesRead, setBPagesRead] = useState("");
  const [bStatus, setBStatus] = useState<Book["status"]>("reading");

  const [quoteModal, setQuoteModal] = useState(false);
  const [qText, setQText] = useState("");
  const [qAuthor, setQAuthor] = useState("");
  const [qBookId, setQBookId] = useState<string | undefined>();

  const [noteModal, setNoteModal] = useState(false);
  const [nText, setNText] = useState("");
  const [nBookId, setNBookId] = useState<string | undefined>();
  const [nPage, setNPage] = useState("");

  const finishedThisYear = books.filter(
    (b) => b.status === "finished" && b.finishedAt && b.finishedAt.startsWith(String(new Date().getFullYear()))
  ).length;

  const totalPagesRead = books.reduce((sum, b) => sum + (b.pagesRead ?? 0), 0);

  const readingStreak = useMemo(() => {
    // count consecutive days user updated pagesRead — simple approx: use pagesRead events by createdAt approximate; skip for demo
    // Use last-updated dates via startedAt/finishedAt count
    let streak = 0;
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.startedAt) set.add(b.startedAt.slice(0, 10));
      if (b.finishedAt) set.add(b.finishedAt.slice(0, 10));
    });
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      if (set.has(d.toISOString().slice(0, 10))) streak++;
      else if (i === 0) continue;
      else break;
    }
    return streak;
  }, [books]);

  const openNewBook = (status: Book["status"] = "reading") => {
    setEditingBookId(null);
    setBTitle("");
    setBAuthor("");
    setBTotal("");
    setBPagesRead("");
    setBStatus(status);
    setBookModal(true);
  };

  const openEditBook = (b: Book) => {
    setEditingBookId(b.id);
    setBTitle(b.title);
    setBAuthor(b.author ?? "");
    setBTotal(String(b.totalPages ?? ""));
    setBPagesRead(String(b.pagesRead ?? ""));
    setBStatus(b.status);
    setBookModal(true);
  };

  const saveBook = () => {
    if (!bTitle.trim()) {
      toast.show("Add a title first");
      return;
    }
    if (editingBookId) {
      setBooks((prev) =>
        prev.map((b) =>
          b.id === editingBookId
            ? {
                ...b,
                title: bTitle.trim(),
                author: bAuthor.trim() || undefined,
                totalPages: parseInt(bTotal, 10) || undefined,
                pagesRead: parseInt(bPagesRead, 10) || 0,
                status: bStatus,
                finishedAt: bStatus === "finished" ? b.finishedAt ?? new Date().toISOString() : b.finishedAt,
              }
            : b
        )
      );
      toast.show("Book updated");
    } else {
      const b: Book = {
        id: uid(),
        title: bTitle.trim(),
        author: bAuthor.trim() || undefined,
        totalPages: parseInt(bTotal, 10) || undefined,
        pagesRead: parseInt(bPagesRead, 10) || 0,
        status: bStatus,
        startedAt: bStatus !== "want" ? new Date().toISOString() : undefined,
        finishedAt: bStatus === "finished" ? new Date().toISOString() : undefined,
      };
      setBooks((prev) => [b, ...prev]);
      toast.show("Book added ✿");
    }
    setBookModal(false);
  };

  const deleteBook = (id: string) => {
    setBooks((prev) => prev.filter((b) => b.id !== id));
    toast.show("Removed");
  };

  const markFinished = (b: Book) => {
    setBooks((prev) =>
      prev.map((x) =>
        x.id === b.id ? { ...x, status: "finished", finishedAt: new Date().toISOString() } : x
      )
    );
    toast.show("Beautifully done ✨");
  };

  const filteredBooks =
    tab === "reading" ? books.filter((b) => b.status === "reading") :
    tab === "want" ? books.filter((b) => b.status === "want") :
    tab === "finished" ? books.filter((b) => b.status === "finished") : [];

  const readingGoalPct = Math.min(100, Math.round((finishedThisYear / (settings.readingGoalYear || 12)) * 100));

  return (
    <Screen>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScreenHeader
          title="Reading Corner"
          subtitle="Quiet momentum, no pressure."
          right={
            <Button title="+ Book" onPress={() => openNewBook("reading")} testID="reading-add-book-button" />
          }
        />

        {/* Stats */}
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
          <Card variant="brandSecondary" padding="lg" style={{ borderColor: "transparent" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text variant="caption" color={colors.onBrandSecondary} weight="semibold">
                  YEARLY GOAL
                </Text>
                <Text variant="title" color={colors.onBrandSecondary} weight="bold" style={{ marginTop: 4 }}>
                  {finishedThisYear} / {settings.readingGoalYear}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text variant="caption" color={colors.onBrandSecondary}>Pages · Streak</Text>
                <Text variant="heading" color={colors.onBrandSecondary} weight="semibold" style={{ marginTop: 4 }}>
                  {totalPagesRead} · {readingStreak}d
                </Text>
              </View>
            </View>
            <View style={{ marginTop: spacing.md }}>
              <ProgressBar value={readingGoalPct} color={colors.brandPrimary} />
            </View>
          </Card>
        </View>

        <ChipRow>
          <Chip label="Reading" active={tab === "reading"} onPress={() => setTab("reading")} testID="reading-tab-reading" />
          <Chip label="Want to read" active={tab === "want"} onPress={() => setTab("want")} testID="reading-tab-want" />
          <Chip label="Finished" active={tab === "finished"} onPress={() => setTab("finished")} testID="reading-tab-finished" />
          <Chip label="Quotes" active={tab === "quotes"} onPress={() => setTab("quotes")} testID="reading-tab-quotes" />
          <Chip label="Notes" active={tab === "notes"} onPress={() => setTab("notes")} testID="reading-tab-notes" />
        </ChipRow>

        {tab === "quotes" ? (
          <FlatList
            data={quotes}
            keyExtractor={(q) => q.id}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
            ListHeaderComponent={
              <Button title="+ Save a quote" variant="secondary" size="sm" style={{ alignSelf: "flex-start", marginBottom: spacing.md }} onPress={() => { setQText(""); setQAuthor(""); setQBookId(undefined); setQuoteModal(true); }} testID="reading-add-quote-button" />
            }
            ListEmptyComponent={<Card padding="xl"><Text center color={colors.muted}>No saved quotes yet.</Text></Card>}
            renderItem={({ item }) => (
              <Card variant="brandTertiary" padding="lg" style={{ borderColor: "transparent" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text variant="heading" color={colors.onBrandTertiary} style={{ fontStyle: "italic", flex: 1 }}>
                    “{item.text}”
                  </Text>
                  <Pressable onPress={() => setQuotes((p) => p.filter((x) => x.id !== item.id))} hitSlop={12} testID={`reading-quote-delete-${item.id}`}>
                    <Ionicons name="close" size={18} color={colors.onBrandTertiary} />
                  </Pressable>
                </View>
                {item.author ? (
                  <Text variant="caption" color={colors.onBrandTertiary} style={{ marginTop: spacing.md, opacity: 0.7 }}>— {item.author}</Text>
                ) : null}
              </Card>
            )}
          />
        ) : tab === "notes" ? (
          <FlatList
            data={notes}
            keyExtractor={(n) => n.id}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
            ListHeaderComponent={
              <Button title="+ Add a note" variant="secondary" size="sm" style={{ alignSelf: "flex-start", marginBottom: spacing.md }} onPress={() => { setNText(""); setNPage(""); setNBookId(books[0]?.id); setNoteModal(true); }} testID="reading-add-note-button" />
            }
            ListEmptyComponent={<Card padding="xl"><Text center color={colors.muted}>No notes yet.</Text></Card>}
            renderItem={({ item }) => {
              const book = books.find((b) => b.id === item.bookId);
              return (
                <Card padding="lg">
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text variant="caption" color={colors.muted}>{book?.title ?? "Book"} {item.page ? `· p.${item.page}` : ""}</Text>
                    <Pressable onPress={() => setNotes((p) => p.filter((x) => x.id !== item.id))} hitSlop={12} testID={`reading-note-delete-${item.id}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                  <Text style={{ marginTop: 6 }}>{item.text}</Text>
                </Card>
              );
            }}
          />
        ) : (
          <FlatList
            data={filteredBooks}
            keyExtractor={(b) => b.id}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
            ListEmptyComponent={<Card padding="xl"><Text center color={colors.muted}>Nothing here yet.</Text></Card>}
            renderItem={({ item }) => (
              <Pressable onPress={() => openEditBook(item)} testID={`reading-book-${item.id}`}>
                <Card padding="lg">
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <View style={{ flex: 1 }}>
                      <Text variant="heading" weight="semibold">{item.title}</Text>
                      {item.author ? <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>by {item.author}</Text> : null}
                    </View>
                    <Pressable onPress={() => deleteBook(item.id)} hitSlop={12} testID={`reading-book-delete-${item.id}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                  {item.status !== "want" && (
                    <View style={{ marginTop: spacing.md }}>
                      <ProgressBar value={item.pagesRead ?? 0} max={item.totalPages ?? 100} />
                      <Text variant="caption" color={colors.muted} style={{ marginTop: 6 }}>
                        {item.pagesRead ?? 0} / {item.totalPages ?? "?"} pages
                      </Text>
                    </View>
                  )}
                  {item.status === "reading" && (
                    <Button title="Mark as finished" variant="ghost" size="sm" style={{ alignSelf: "flex-start", marginTop: spacing.md }} onPress={() => markFinished(item)} testID={`reading-finish-${item.id}`} />
                  )}
                </Card>
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>

      <BottomModal visible={bookModal} onClose={() => setBookModal(false)} title={editingBookId ? "Edit book" : "Add book"}>
        <View style={{ gap: spacing.md }}>
          <Input label="Title" value={bTitle} onChangeText={setBTitle} placeholder="Book title" testID="book-title-input" />
          <Input label="Author" value={bAuthor} onChangeText={setBAuthor} placeholder="Optional" testID="book-author-input" />
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Input label="Total pages" value={bTotal} onChangeText={setBTotal} keyboardType="numeric" testID="book-total-input" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Pages read" value={bPagesRead} onChangeText={setBPagesRead} keyboardType="numeric" testID="book-pagesread-input" />
            </View>
          </View>
          <Text variant="label">Status</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["want", "reading", "finished"] as const).map((s) => (
              <Chip key={s} label={s === "want" ? "Want" : s === "reading" ? "Reading" : "Finished"} active={bStatus === s} onPress={() => setBStatus(s)} testID={`book-status-${s}`} />
            ))}
          </View>
          <Button title="Save" onPress={saveBook} testID="book-save-button" />
        </View>
      </BottomModal>

      <BottomModal visible={quoteModal} onClose={() => setQuoteModal(false)} title="Save a quote">
        <View style={{ gap: spacing.md }}>
          <Input label="Quote" value={qText} onChangeText={setQText} multiline numberOfLines={4} style={{ minHeight: 100, textAlignVertical: "top", paddingTop: 10 }} testID="quote-text-input" />
          <Input label="Author (optional)" value={qAuthor} onChangeText={setQAuthor} testID="quote-author-input" />
          <Button title="Save quote" testID="quote-save-button" onPress={() => {
            if (!qText.trim()) return toast.show("Add a quote");
            setQuotes((p) => [{ id: uid(), text: qText.trim(), author: qAuthor.trim() || undefined, bookId: qBookId, createdAt: new Date().toISOString() }, ...p]);
            setQuoteModal(false);
            toast.show("Quote saved ✿");
          }} />
        </View>
      </BottomModal>

      <BottomModal visible={noteModal} onClose={() => setNoteModal(false)} title="Add a note">
        <View style={{ gap: spacing.md }}>
          <Text variant="label">Book</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {books.map((b) => (
              <Chip key={b.id} label={b.title} active={nBookId === b.id} onPress={() => setNBookId(b.id)} testID={`note-book-${b.id}`} />
            ))}
          </ScrollView>
          <Input label="Note" value={nText} onChangeText={setNText} multiline numberOfLines={4} style={{ minHeight: 100, textAlignVertical: "top", paddingTop: 10 }} testID="note-text-input" />
          <Input label="Page (optional)" value={nPage} onChangeText={setNPage} keyboardType="numeric" testID="note-page-input" />
          <Button title="Save note" testID="note-save-button" onPress={() => {
            if (!nText.trim() || !nBookId) return toast.show("Pick a book and write a note");
            setNotes((p) => [{ id: uid(), bookId: nBookId!, text: nText.trim(), page: parseInt(nPage, 10) || undefined, createdAt: new Date().toISOString() }, ...p]);
            setNoteModal(false);
            toast.show("Note saved ✿");
          }} />
        </View>
      </BottomModal>
    </Screen>
  );
}
