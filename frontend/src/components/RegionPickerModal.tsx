import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  GestureResponderEvent,
  LayoutChangeEvent,
  Animated,
  Easing,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Camera } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { colors, fontSize, radius, spacing, touchTarget } from "../theme";

interface Props {
  visible: boolean;
  imageUri: string | null;
  onClose: () => void;
  onResult: (data: string) => void;
  onMultiResults?: (results: { data: string }[]) => void;
}

interface Layout {
  width: number;
  height: number;
}

interface ImageInfo {
  width: number;
  height: number;
}

// Try multiple crop sizes around the tap, scanning each one.
// Returns ALL unique QR data strings found across the regions.
async function scanRegions(
  uri: string,
  imgInfo: ImageInfo,
  tapImgX: number,
  tapImgY: number
): Promise<string[]> {
  const minDim = Math.min(imgInfo.width, imgInfo.height);
  const sizes = [
    Math.round(minDim * 0.25),
    Math.round(minDim * 0.4),
    Math.round(minDim * 0.6),
    Math.round(minDim * 0.8),
  ];
  const found = new Set<string>();

  for (const size of sizes) {
    const half = size / 2;
    const originX = Math.max(
      0,
      Math.min(imgInfo.width - size, tapImgX - half)
    );
    const originY = Math.max(
      0,
      Math.min(imgInfo.height - size, tapImgY - half)
    );
    const w = Math.min(size, imgInfo.width);
    const h = Math.min(size, imgInfo.height);

    try {
      const result = await ImageManipulator.manipulateAsync(
        uri,
        [
          {
            crop: {
              originX,
              originY,
              width: w,
              height: h,
            },
          },
        ],
        { compress: 1, format: ImageManipulator.SaveFormat.PNG }
      );
      const detected = await Camera.scanFromURLAsync(result.uri, ["qr"]);
      if (detected && detected.length > 0) {
        for (const d of detected) {
          if (d.data) found.add(d.data);
        }
        // Stop early if we found something — first successful scan is enough.
        if (found.size > 0) break;
      }
    } catch {
      // continue
    }
  }
  return Array.from(found);
}

export default function RegionPickerModal({
  visible,
  imageUri,
  onClose,
  onResult,
  onMultiResults,
}: Props) {
  const [imgInfo, setImgInfo] = useState<ImageInfo | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [scanning, setScanning] = useState(false);
  const [tapPos, setTapPos] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ringScale = useRef(new Animated.Value(0)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible && imageUri) {
      setImgInfo(null);
      setTapPos(null);
      setError(null);
      Image.getSize(
        imageUri,
        (w, h) => setImgInfo({ width: w, height: h }),
        () => setError("No se pudo cargar la imagen.")
      );
    }
  }, [visible, imageUri]);

  // Calculate the image's drawn rectangle inside the layout (resizeMode=contain)
  const getDrawn = () => {
    if (!imgInfo || !layout) return null;
    const ar = imgInfo.width / imgInfo.height;
    const carr = layout.width / layout.height;
    let dw: number, dh: number;
    if (ar > carr) {
      dw = layout.width;
      dh = layout.width / ar;
    } else {
      dh = layout.height;
      dw = layout.height * ar;
    }
    const dx = (layout.width - dw) / 2;
    const dy = (layout.height - dh) / 2;
    return { dx, dy, dw, dh };
  };

  const animateTap = () => {
    ringScale.setValue(0.4);
    ringOpacity.setValue(1);
    Animated.parallel([
      Animated.timing(ringScale, {
        toValue: 1.6,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ringOpacity, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleTap = async (e: GestureResponderEvent) => {
    if (!imgInfo || !layout || !imageUri || scanning) return;
    const drawn = getDrawn();
    if (!drawn) return;

    const { locationX, locationY } = e.nativeEvent;
    // Outside drawn image? ignore
    if (
      locationX < drawn.dx ||
      locationX > drawn.dx + drawn.dw ||
      locationY < drawn.dy ||
      locationY > drawn.dy + drawn.dh
    ) {
      return;
    }

    setTapPos({ x: locationX, y: locationY });
    animateTap();

    // Translate tap to original image coords
    const relX = (locationX - drawn.dx) / drawn.dw;
    const relY = (locationY - drawn.dy) / drawn.dh;
    const tapImgX = relX * imgInfo.width;
    const tapImgY = relY * imgInfo.height;

    setScanning(true);
    setError(null);
    try {
      const found = await scanRegions(imageUri, imgInfo, tapImgX, tapImgY);
      if (found.length === 1) {
        onResult(found[0]);
      } else if (found.length > 1 && onMultiResults) {
        onMultiResults(found.map((d) => ({ data: d })));
      } else if (found.length >= 1) {
        // Fallback: no multi handler, return first
        onResult(found[0]);
      } else {
        setError(
          "No se detectó QR en esa zona. Toca exactamente sobre el código."
        );
      }
    } catch (err) {
      setError("Error al procesar la imagen.");
    } finally {
      setScanning(false);
    }
  };

  const handleScanFull = async () => {
    if (!imageUri || scanning) return;
    setScanning(true);
    setError(null);
    try {
      const detected = await Camera.scanFromURLAsync(imageUri, ["qr"]);
      if (detected && detected.length > 0) {
        const seen = new Set<string>();
        const uniq = detected
          .filter((r) => r.data && !seen.has(r.data) && seen.add(r.data))
          .map((r) => ({ data: r.data }));
        if (uniq.length === 1) {
          onResult(uniq[0].data);
          return;
        }
        if (uniq.length > 1 && onMultiResults) {
          onMultiResults(uniq);
          return;
        }
        if (uniq.length >= 1) {
          onResult(uniq[0].data);
          return;
        }
      }
      setError("No se detectó QR en la imagen completa. Toca sobre el código.");
    } catch {
      setError("Error al procesar la imagen.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <TouchableOpacity
            testID="region-close-btn"
            style={styles.headerBtn}
            onPress={onClose}
          >
            <Ionicons name="close" size={22} color={colors.white} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Toca el código QR</Text>
            <Text style={styles.headerSubtitle}>
              Pellizca para acercar y toca exacto sobre el QR
            </Text>
          </View>
        </View>

        <View
          style={styles.imageWrap}
          onLayout={(e: LayoutChangeEvent) =>
            setLayout({
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            })
          }
        >
          {imageUri && imgInfo ? (
            <TouchableOpacity
              testID="region-image-tap"
              activeOpacity={1}
              style={StyleSheet.absoluteFill}
              onPress={handleTap}
              disabled={scanning}
            >
              <Image
                source={{ uri: imageUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="contain"
              />
              {tapPos && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.ring,
                    {
                      left: tapPos.x - 40,
                      top: tapPos.y - 40,
                      opacity: ringOpacity,
                      transform: [{ scale: ringScale }],
                    },
                  ]}
                />
              )}
              {tapPos && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.dot,
                    { left: tapPos.x - 6, top: tapPos.y - 6 },
                  ]}
                />
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.center}>
              <ActivityIndicator color={colors.white} />
            </View>
          )}

          {scanning && (
            <View style={styles.scanningOverlay}>
              <ActivityIndicator color={colors.white} size="large" />
              <Text style={styles.scanningText}>Analizando área…</Text>
            </View>
          )}
        </View>

        {error ? (
          <View style={styles.errorBar}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.warning}
            />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <TouchableOpacity
            testID="region-scan-full-btn"
            style={styles.secondaryBtn}
            onPress={handleScanFull}
            disabled={scanning || !imageUri}
          >
            <Ionicons name="scan-outline" size={18} color={colors.white} />
            <Text style={styles.secondaryBtnText}>Escanear imagen completa</Text>
          </TouchableOpacity>
          <Text style={styles.hint}>
            Para mejores resultados, toca sobre el QR en la imagen.
          </Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a0a",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  headerBtn: {
    width: touchTarget,
    height: touchTarget,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: touchTarget / 2,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  headerTitle: {
    color: colors.white,
    fontSize: fontSize.lg,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "rgba(255,255,255,0.6)",
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  imageWrap: {
    flex: 1,
    backgroundColor: "#000",
    margin: spacing.md,
    borderRadius: radius.lg,
    overflow: "hidden",
    position: "relative",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: colors.safe,
  },
  dot: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.safe,
    borderWidth: 2,
    borderColor: colors.white,
  },
  scanningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  scanningText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
  errorBar: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
    backgroundColor: "rgba(245,158,11,0.12)",
    borderColor: "rgba(245,158,11,0.4)",
    borderWidth: 1,
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  errorText: {
    flex: 1,
    color: "#FCD34D",
    fontSize: fontSize.sm,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingBottom: Platform.OS === "ios" ? spacing.md : spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: touchTarget,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  secondaryBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
  hint: {
    color: "rgba(255,255,255,0.55)",
    fontSize: fontSize.xs,
    textAlign: "center",
    marginTop: spacing.xs,
  },
});
