import React, { useEffect, useRef } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Easing,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fontSize, radius, spacing, touchTarget } from "../theme";
import { interpretQR, typeIcon, typeLabel } from "../qrInterpret";

export interface ScanResult {
  data: string;
}

interface Props {
  visible: boolean;
  results: ScanResult[];
  onSelect: (data: string) => void;
  onClose: () => void;
}

export default function MultiQrPicker({
  visible,
  results,
  onSelect,
  onClose,
}: Props) {
  const slide = useRef(new Animated.Value(500)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slide, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slide.setValue(500);
      fade.setValue(0);
    }
  }, [visible]);

  const close = () => {
    Animated.parallel([
      Animated.timing(slide, {
        toValue: 600,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
    >
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <TouchableOpacity
          testID="multi-qr-backdrop"
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={close}
        />
      </Animated.View>
      <Animated.View
        style={[styles.sheet, { transform: [{ translateY: slide }] }]}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Se encontraron varios QR</Text>
            <Text style={styles.subtitle}>
              {results.length} códigos detectados. Toca el que quieras abrir.
            </Text>
          </View>
          <TouchableOpacity
            testID="multi-qr-close"
            onPress={close}
            style={styles.closeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={22} color={colors.primaryText} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={results}
          keyExtractor={(_, i) => String(i)}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item, index }) => {
            const interpreted = interpretQR(item.data);
            const previewText =
              interpreted.type === "url"
                ? interpreted.domain || interpreted.url
                : interpreted.type === "wifi"
                ? interpreted.wifi?.ssid || "Red WiFi"
                : interpreted.type === "vcard"
                ? interpreted.vcard?.name || "Contacto"
                : item.data;
            return (
              <TouchableOpacity
                testID={`multi-qr-item-${index}`}
                style={styles.row}
                onPress={() => onSelect(item.data)}
              >
                <View style={styles.numBadge}>
                  <Text style={styles.numText}>{index + 1}</Text>
                </View>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name={typeIcon(interpreted.type) as any}
                    size={20}
                    color={colors.primaryText}
                  />
                </View>
                <View style={styles.body}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {previewText}
                  </Text>
                  <Text style={styles.rowType}>
                    {typeLabel(interpreted.type)}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.muted}
                />
              </TouchableOpacity>
            );
          }}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: "75%",
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borders,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.primaryText,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    marginTop: 2,
  },
  closeBtn: {
    width: touchTarget,
    height: touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  sep: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  numBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  numText: {
    color: colors.white,
    fontSize: fontSize.xs,
    fontWeight: "700",
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
  },
  rowTitle: {
    fontSize: fontSize.base,
    fontWeight: "600",
    color: colors.primaryText,
  },
  rowType: {
    fontSize: fontSize.xs,
    color: colors.secondaryText,
    marginTop: 2,
  },
});
