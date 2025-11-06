import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

type HistoryItem = {
  id: string;
  name: string;
  uri?: string;
  size?: number;
  type?: string;
  user?: string;
  createdAt: number; // epoch ms
  duration?: string; // demo field
  status?: string;   // demo field
};

const STORAGE_KEY = "vscribe.history";

export default function LogScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setHistory(JSON.parse(raw));
      } catch {}
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter((h) =>
      [h.name, h.user, new Date(h.createdAt).toLocaleString()].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [history, query]);

  return (
    <View style={styles.wrapper}>
      {/* sidebar mock */}
      <View style={styles.sidebar}>
        <TouchableOpacity style={styles.logBtn}>
          <Text style={{ fontSize: 20 }}>Log</Text>
        </TouchableOpacity>
        <Text style={{ marginTop: 24, fontSize: 22, fontWeight: "600" }}>V-Scribe</Text>
      </View>

      <View style={styles.content}>
        {/* search bar */}
        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by meeting topic, conversation content, speaker, and time..."
            style={styles.search}
          />
        </View>

        {/* Welcome */}
        <Text style={styles.welcome}>👋 Welcome back</Text>

        {/* Recent sessions mock cards */}
        <View style={styles.cardsRow}>
          {Array.from({ length: 3 }).map((_, i) => (
            <View key={i} style={styles.card}>
              <Text style={{ fontWeight: "600" }}>Name sessions {i + 1}</Text>
              <Text style={{ color: "#777", marginTop: 6 }}>dd/mm/yyyy ⏲️</Text>
            </View>
          ))}
        </View>

        {/* Table-like history */}
        <View style={styles.table}>
          <View style={[styles.row, styles.headerRow]}>
            <Text style={[styles.cell, styles.titleCol]}>Title</Text>
            <Text style={[styles.cell, styles.durationCol]}>Duration</Text>
            <Text style={[styles.cell, styles.updatedCol]}>Updated</Text>
            <Text style={[styles.cell, styles.statusCol]}>Status</Text>
          </View>
          <ScrollView>
            {filtered.map((item) => (
              <View key={item.id} style={[styles.row, styles.bodyRow]}>
                <Text style={[styles.cell, styles.titleCol]}>{item.name}</Text>
                <Text style={[styles.cell, styles.durationCol]}>{item.duration || "–"}</Text>
                <Text style={[styles.cell, styles.updatedCol]}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                <Text style={[styles.cell, styles.statusCol]}>{item.status || "Imported"}</Text>
              </View>
            ))}
            {filtered.length === 0 && (
              <Text style={{ padding: 16, color: "#666" }}>No items. Import from Upload to see history.</Text>
            )}
          </ScrollView>
        </View>

        {/* Footer pager mock */}
        <View style={styles.footer}>
          <Text>{`1 to ${Math.max(1, filtered.length)}`}</Text>
        </View>

        <View style={{ height: 24 }} />
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text>← Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, flexDirection: "row", backgroundColor: "#fff" },
  sidebar: {
    width: 260,
    borderRightWidth: 1,
    borderColor: "#ddd",
    padding: 16,
  },
  logBtn: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  content: { flex: 1, padding: 20 },
  searchRow: { marginBottom: 16 },
  search: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === "web" ? 12 : 10,
  },
  welcome: { fontSize: 24, fontWeight: "700", marginVertical: 16 },
  cardsRow: { flexDirection: "row", gap: 12 },
  card: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 12,
    padding: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  table: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 12,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center" },
  headerRow: { backgroundColor: "#f6f6f6" },
  bodyRow: {
    borderTopWidth: 1,
    borderColor: "#eee",
    minHeight: 56,
  },
  cell: { paddingVertical: 12, paddingHorizontal: 12 },
  titleCol: { flex: 3 },
  durationCol: { flex: 1 },
  updatedCol: { flex: 2 },
  statusCol: { flex: 2 },
  footer: { alignItems: "center", marginTop: 10 },
  backBtn: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
