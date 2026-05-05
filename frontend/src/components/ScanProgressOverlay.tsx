import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Easing,
} from "react-native";
import { colors, fontSize, radius, spacing } from "../theme";

interface Props {
  visible: boolean;
  message?: string;
  hint?: string;
}

export default function ScanProgressOverlay({
  visible,
  message = "Leyendo imagen…",
  hint = "Buscando códigos QR",
}: Props) {
  const fade = useRef(new Animated.Value(0)).current;
  const dot = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(fade, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(dot, {
            toValue: 1,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 700,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      fade.setValue(0);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[styles.container, { opacity: fade }]}
      pointerEvents="auto"
      testID="scan-progress-overlay"
    >
      <View style={styles.card}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.message}>{message}</Text>
        <Text style={styles.hint}>{hint}</Text>
        <View style={styles.bar}>
          <Animated.View
            style={[
              styles.barFill,
              {
                transform: [
                  {
                    translateX: dot.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-160, 160],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  card: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderRadius: radius.xl,
    alignItems: "center",
    minWidth: 240,
    gap: spacing.sm,
  },
  message: {
    color: colors.primaryText,
    fontSize: fontSize.base,
    fontWeight: "600",
    marginTop: spacing.sm,
  },
  hint: {
    color: colors.secondaryText,
    fontSize: fontSize.xs,
  },
  bar: {
    width: 200,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.background,
    overflow: "hidden",
    marginTop: spacing.sm,
  },
  barFill: {
    width: 80,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
