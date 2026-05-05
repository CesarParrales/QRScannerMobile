import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, Camera } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { colors, fontSize, radius, spacing, touchTarget } from "../../src/theme";
import ResultSheet from "../../src/components/ResultSheet";
import RegionPickerModal from "../../src/components/RegionPickerModal";
import MultiQrPicker from "../../src/components/MultiQrPicker";
import ScanProgressOverlay from "../../src/components/ScanProgressOverlay";
import { interpretQR, InterpretedQR } from "../../src/qrInterpret";
import { addHistoryItem, getSettings, Settings } from "../../src/storage";

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [result, setResult] = useState<InterpretedQR | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [torch, setTorch] = useState(false);
  const [settings, setSettingsState] = useState<Settings | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [regionVisible, setRegionVisible] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progressMessage, setProgressMessage] = useState("Leyendo imagen…");
  const [multiResults, setMultiResults] = useState<{ data: string }[]>([]);
  const [multiVisible, setMultiVisible] = useState(false);
  const lastScan = useRef<{ raw: string; t: number } | null>(null);

  const scanLine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLine, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    getSettings().then(setSettingsState);
  }, []);

  const handleScanned = async ({ data }: { data: string; type?: string }) => {
    if (scanned || sheetVisible) return;
    if (!data) return;
    // Debounce identical scans within 2s
    const now = Date.now();
    if (lastScan.current && lastScan.current.raw === data && now - lastScan.current.t < 2000) {
      return;
    }
    lastScan.current = { raw: data, t: now };

    setScanned(true);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    const interpreted = interpretQR(data);
    setResult(interpreted);
    setSheetVisible(true);

    const cur = settings ?? (await getSettings());
    if (cur.saveHistory) {
      const preview =
        interpreted.type === "url"
          ? interpreted.url || data
          : interpreted.type === "wifi"
          ? interpreted.wifi?.ssid || "Red WiFi"
          : interpreted.type === "vcard"
          ? interpreted.vcard?.name || "Contacto"
          : data;
      await addHistoryItem({
        type: interpreted.type,
        raw: data,
        preview: preview.slice(0, 200),
        domain: interpreted.domain,
        source: "camera",
      });
    }
  };

  const handlePickImage = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!lib.granted) {
        Alert.alert(
          "Permiso requerido",
          "Concede acceso a tu galería para escanear imágenes."
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;
      const uri = res.assets[0].uri;
      // First, try a quick auto-scan on the full image
      let data: string | null = null;
      try {
        const auto = await Camera.scanFromURLAsync(uri, ["qr"]);
        if (auto && auto.length > 0 && auto[0].data) {
          data = auto[0].data;
        }
      } catch {
        // ignore, will fallback to manual region picker
      }

      if (data) {
        await applyResult(data, "gallery");
      } else {
        // Fallback: open manual region picker so the user can tap on the QR
        setPickedUri(uri);
        setRegionVisible(true);
      }
    } catch (e) {
      Alert.alert("Error", "No fue posible procesar la imagen.");
    } finally {
      setPicking(false);
    }
  };

  const applyResult = async (
    data: string,
    source: "camera" | "gallery"
  ) => {
    const interpreted = interpretQR(data);
    setResult(interpreted);
    setSheetVisible(true);
    const cur = settings ?? (await getSettings());
    if (cur.saveHistory) {
      const preview =
        interpreted.type === "url"
          ? interpreted.url || data
          : interpreted.type === "wifi"
          ? interpreted.wifi?.ssid || "Red WiFi"
          : interpreted.type === "vcard"
          ? interpreted.vcard?.name || "Contacto"
          : data;
      await addHistoryItem({
        type: interpreted.type,
        raw: data,
        preview: preview.slice(0, 200),
        domain: interpreted.domain,
        source,
      });
    }
  };

  const handleRegionResult = async (data: string) => {
    setRegionVisible(false);
    setPickedUri(null);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    await applyResult(data, "gallery");
  };

  const handleSheetClose = () => {
    setSheetVisible(false);
    setTimeout(() => {
      setScanned(false);
      setResult(null);
    }, 300);
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer}>
        <View style={styles.permissionContent}>
          <View style={styles.permissionIcon}>
            <Ionicons name="camera-outline" size={48} color={colors.primaryText} />
          </View>
          <Text style={styles.permissionTitle}>Acceso a la cámara</Text>
          <Text style={styles.permissionText}>
            QRSnap necesita la cámara para detectar códigos QR. Procesamos las
            imágenes localmente, nunca salen de tu dispositivo.
          </Text>
          <TouchableOpacity
            testID="grant-camera-btn"
            style={styles.permissionBtn}
            onPress={requestPermission}
          >
            <Text style={styles.permissionBtnText}>Permitir cámara</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="pick-from-gallery-fallback"
            style={[styles.permissionBtn, styles.permissionBtnSecondary]}
            onPress={handlePickImage}
          >
            <Ionicons name="images-outline" size={18} color={colors.primaryText} />
            <Text style={[styles.permissionBtnText, { color: colors.primaryText }]}>
              Escanear desde galería
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const lineY = scanLine.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 220],
  });

  return (
    <View style={styles.container} testID="scanner-screen">
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={scanned ? undefined : handleScanned}
      />

      {/* Top overlay */}
      <SafeAreaView style={styles.topOverlay} edges={["top"]}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>QRSnap</Text>
            <Text style={styles.brandSubtitle}>Escaneo en privacidad</Text>
          </View>
          <TouchableOpacity
            testID="toggle-torch-btn"
            style={styles.torchBtn}
            onPress={() => setTorch((t) => !t)}
          >
            <Ionicons
              name={torch ? "flash" : "flash-outline"}
              size={22}
              color={colors.white}
            />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Frame */}
      <View pointerEvents="none" style={styles.frameWrap}>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          <Animated.View
            style={[styles.scanLine, { transform: [{ translateY: lineY }] }]}
          />
        </View>
        <Text style={styles.hint}>Apunta la cámara hacia un código QR</Text>
      </View>

      {/* Bottom CTA */}
      <SafeAreaView style={styles.bottomOverlay} edges={["bottom"]}>
        <View style={styles.bottomBar}>
          <TouchableOpacity
            testID="pick-from-gallery-btn"
            style={styles.galleryBtn}
            onPress={handlePickImage}
            disabled={picking}
          >
            {picking ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Ionicons
                  name="images-outline"
                  size={20}
                  color={colors.white}
                />
                <Text style={styles.galleryBtnText}>Desde galería</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ResultSheet
        visible={sheetVisible}
        data={result}
        onClose={handleSheetClose}
        securityCheckEnabled={settings?.securityCheck !== false}
        autoOpenLinks={settings?.autoOpenLinks === true}
      />

      <RegionPickerModal
        visible={regionVisible}
        imageUri={pickedUri}
        onClose={() => {
          setRegionVisible(false);
          setPickedUri(null);
        }}
        onResult={handleRegionResult}
        onMultiResults={(list) => {
          setRegionVisible(false);
          setPickedUri(null);
          setMultiResults(list);
          setMultiVisible(true);
        }}
      />

      <MultiQrPicker
        visible={multiVisible}
        results={multiResults}
        onClose={() => {
          setMultiVisible(false);
          setMultiResults([]);
        }}
        onSelect={async (data) => {
          setMultiVisible(false);
          setMultiResults([]);
          if (Platform.OS !== "web") {
            Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success
            ).catch(() => {});
          }
          await applyResult(data, "gallery");
        }}
      />

      <ScanProgressOverlay
        visible={analyzing}
        message={progressMessage}
        hint="Procesamiento local · privado"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  brand: {
    fontSize: fontSize.xl,
    fontWeight: "800",
    color: colors.white,
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    color: "rgba(255,255,255,0.75)",
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  torchBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  frameWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -40,
  },
  frame: {
    width: 240,
    height: 240,
    position: "relative",
    overflow: "hidden",
  },
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: colors.white,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  scanLine: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: colors.safe,
    shadowColor: colors.safe,
    shadowOpacity: 0.7,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  hint: {
    color: "rgba(255,255,255,0.85)",
    fontSize: fontSize.sm,
    marginTop: spacing.lg,
    fontWeight: "500",
  },
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    alignItems: "center",
  },
  galleryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  galleryBtnText: {
    color: colors.white,
    fontWeight: "600",
    fontSize: fontSize.sm,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  permissionContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  permissionIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borders,
  },
  permissionTitle: {
    fontSize: fontSize.xxl,
    fontWeight: "700",
    color: colors.primaryText,
    marginBottom: spacing.sm,
  },
  permissionText: {
    fontSize: fontSize.base,
    color: colors.secondaryText,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  permissionBtn: {
    height: touchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
    flexDirection: "row",
    gap: spacing.sm,
    minWidth: 220,
  },
  permissionBtnSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borders,
  },
  permissionBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
});
