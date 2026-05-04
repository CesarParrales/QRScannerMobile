import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, fontSize, radius, spacing } from "../theme";
import type { SecurityVerdict } from "../api";

interface Props {
  verdict: SecurityVerdict | "loading";
  testID?: string;
}

export default function SecurityBadge({ verdict, testID }: Props) {
  let bg = colors.borders;
  let dot = colors.muted;
  let text = colors.secondaryText;
  let label = "Analizando…";

  if (verdict === "safe") {
    bg = colors.safeBg;
    dot = colors.safe;
    text = "#047857";
    label = "Dominio seguro";
  } else if (verdict === "warning") {
    bg = colors.warningBg;
    dot = colors.warning;
    text = "#B45309";
    label = "Precaución";
  } else if (verdict === "danger") {
    bg = colors.dangerBg;
    dot = colors.danger;
    text = "#B91C1C";
    label = "Peligro";
  }

  return (
    <View testID={testID} style={[styles.pill, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.label, { color: text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignSelf: "flex-start",
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
});
