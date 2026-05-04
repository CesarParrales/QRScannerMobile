import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import {
  HistoryItem,
  clearHistory,
  deleteHistoryItem,
  getHistory,
} from "../../src/storage";
import { colors, fontSize, radius, spacing, touchTarget } from "../../src/theme";
import { interpretQR, typeIcon, typeLabel, QRType } from "../../src/qrInterpret";
import ResultSheet from "../../src/components/ResultSheet";

const FILTERS: { key: QRType | "all"; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "url", label: "Enlaces" },
  { key: "wifi", label: "WiFi" },
  { key: "vcard", label: "Contactos" },
  { key: "text", label: "Texto" },
];

export default function HistoryScreen() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [filter, setFilter] = useState<QRType | "all">("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const load = useCallback(async () => {
    const list = await getHistory();
    setItems(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((it) => {
    const fmatch = filter === "all" || it.type === filter;
    const q = query.trim().toLowerCase();
    if (!q) return fmatch;
    return (
      fmatch &&
      ((it.preview || "").toLowerCase().includes(q) ||
        (it.domain || "").toLowerCase().includes(q) ||
        (it.raw || "").toLowerCase().includes(q))
    );
  });

  const handleClear = () => {
    if (items.length === 0) return;
    Alert.alert(
      "Borrar historial",
      "¿Seguro que deseas eliminar todo el historial? Esta acción no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar",
          style: "destructive",
          onPress: async () => {
            await clearHistory();
            setItems([]);
          },
        },
      ]
    );
  };

  const handleDelete = (id: string) => {
    Alert.alert("Eliminar entrada", "¿Eliminar esta entrada del historial?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          await deleteHistoryItem(id);
          setItems((prev) => prev.filter((i) => i.id !== id));
        },
      },
    ]);
  };

  const openItem = (it: HistoryItem) => {
    setSelected(it);
    setSheetVisible(true);
  };

  const renderItem = ({ item }: { item: HistoryItem }) => {
    const date = new Date(item.createdAt);
    const dateStr = date.toLocaleString("es", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <TouchableOpacity
        testID={`history-item-${item.id}`}
        style={styles.row}
        onPress={() => openItem(item)}
        onLongPress={() => handleDelete(item.id)}
      >
        <View style={styles.rowIcon}>
          <Ionicons
            name={typeIcon(item.type) as any}
            size={20}
            color={colors.primaryText}
          />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {item.domain || item.preview}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {typeLabel(item.type)} · {dateStr}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.muted}
        />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Historial</Text>
          <Text style={styles.subtitle}>
            {items.length} {items.length === 1 ? "escaneo" : "escaneos"} guardados
          </Text>
        </View>
        {items.length > 0 && (
          <TouchableOpacity
            testID="clear-history-btn"
            style={styles.clearBtn}
            onPress={handleClear}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.muted} />
        <TextInput
          testID="history-search"
          style={styles.searchInput}
          placeholder="Buscar dominio, texto…"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersWrap}
        contentContainerStyle={styles.filtersContent}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              testID={`filter-${f.key}`}
              style={[styles.filter, active && styles.filterActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text
                style={[
                  styles.filterText,
                  active && styles.filterTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.emptyWrap} testID="history-empty">
          <Ionicons
            name="time-outline"
            size={64}
            color={colors.borders}
          />
          <Text style={styles.emptyTitle}>Sin escaneos aún</Text>
          <Text style={styles.emptyText}>
            {items.length === 0
              ? "Los códigos QR que escanees aparecerán aquí. Tu historial se guarda solo en tu dispositivo."
              : "No se encontraron resultados para tu búsqueda."}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(it) => it.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
        />
      )}

      <ResultSheet
        visible={sheetVisible}
        data={selected ? interpretQR(selected.raw) : null}
        onClose={() => {
          setSheetVisible(false);
          setTimeout(() => setSelected(null), 250);
        }}
        securityCheckEnabled
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.xxxl,
    fontWeight: "800",
    color: colors.primaryText,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    marginTop: 2,
  },
  clearBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borders,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.borders,
    borderWidth: 1,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    height: 44,
    borderRadius: radius.md,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.primaryText,
  },
  filtersWrap: {
    marginTop: spacing.md,
    maxHeight: 50,
  },
  filtersContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filter: {
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borders,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  filterActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.primaryText,
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
  filterTextActive: {
    color: colors.white,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 64,
    borderColor: colors.borderSubtle,
    borderTopWidth: 1,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    color: colors.primaryText,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
  rowSubtitle: {
    color: colors.secondaryText,
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  sep: {
    height: 0,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.primaryText,
    marginTop: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    textAlign: "center",
    marginTop: spacing.xs,
    lineHeight: 20,
  },
});
