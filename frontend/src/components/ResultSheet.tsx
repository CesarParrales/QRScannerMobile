import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Animated,
  Easing,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { colors, fontSize, radius, spacing, touchTarget } from "../theme";
import {
  InterpretedQR,
  typeIcon,
  typeLabel,
} from "../qrInterpret";
import SecurityBadge from "./SecurityBadge";
import { checkUrlSecurity, SecurityVerdict } from "../api";
import ConfirmModal from "./ConfirmModal";

interface Props {
  visible: boolean;
  data: InterpretedQR | null;
  onClose: () => void;
  securityCheckEnabled?: boolean;
  autoOpenLinks?: boolean;
}

export default function ResultSheet({
  visible,
  data,
  onClose,
  securityCheckEnabled = true,
  autoOpenLinks = false,
}: Props) {
  const slide = useRef(new Animated.Value(500)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [verdict, setVerdict] = useState<SecurityVerdict | "loading">("loading");
  const [reasons, setReasons] = useState<string[]>([]);
  const [confirmDanger, setConfirmDanger] = useState(false);
  const autoOpenedRef = useRef<string | null>(null);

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

  useEffect(() => {
    let cancelled = false;
    if (visible && data?.type === "url" && data.url && securityCheckEnabled) {
      setVerdict("loading");
      setReasons([]);
      checkUrlSecurity(data.url).then((res) => {
        if (cancelled) return;
        if (res) {
          setVerdict(res.verdict);
          setReasons(res.reasons || []);
        } else {
          setVerdict("warning");
          setReasons(["No se pudo verificar el dominio."]);
        }
      });
    } else if (visible && data?.type === "url" && !securityCheckEnabled) {
      setVerdict("safe");
      setReasons([]);
    }
    return () => {
      cancelled = true;
    };
  }, [visible, data, securityCheckEnabled]);

  // Auto-open URL when enabled and verdict is safe
  useEffect(() => {
    if (
      autoOpenLinks &&
      visible &&
      data?.type === "url" &&
      data.url &&
      verdict === "safe" &&
      autoOpenedRef.current !== data.url
    ) {
      autoOpenedRef.current = data.url;
      Linking.openURL(data.url).catch(() => {});
    }
    if (!visible) {
      autoOpenedRef.current = null;
    }
  }, [autoOpenLinks, visible, data, verdict]);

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

  const haptic = () => {
    if (Platform.OS !== "web") {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleCopy = async () => {
    if (!data) return;
    haptic();
    await Clipboard.setStringAsync(data.raw);
  };

  const handleOpen = async () => {
    if (!data) return;
    haptic();
    if (data.type === "url" && data.url) {
      if (verdict === "danger") {
        setConfirmDanger(true);
        return;
      }
      Linking.openURL(data.url).catch(() => {});
    } else if (data.type === "email" && data.email) {
      Linking.openURL(`mailto:${data.email}`).catch(() => {});
    } else if (data.type === "tel" && data.phone) {
      Linking.openURL(`tel:${data.phone}`).catch(() => {});
    } else if (data.type === "sms" && data.phone) {
      Linking.openURL(`sms:${data.phone}`).catch(() => {});
    } else if (data.type === "geo" && data.geo) {
      const url =
        Platform.OS === "ios"
          ? `http://maps.apple.com/?ll=${data.geo.lat},${data.geo.lon}`
          : `geo:${data.geo.lat},${data.geo.lon}`;
      Linking.openURL(url).catch(() => {});
    }
  };

  const handleCopyWifi = async () => {
    if (!data?.wifi) return;
    haptic();
    await Clipboard.setStringAsync(data.wifi.password || "");
  };

  if (!data) return null;

  const renderContent = () => {
    switch (data.type) {
      case "url":
        return (
          <View>
            {securityCheckEnabled && (
              <View style={styles.badgeRow}>
                <SecurityBadge testID="security-badge" verdict={verdict} />
              </View>
            )}
            <Text style={styles.label}>DOMINIO</Text>
            <Text style={styles.bigValue} numberOfLines={1}>
              {data.domain}
            </Text>
            <Text style={[styles.label, { marginTop: spacing.md }]}>URL COMPLETA</Text>
            <Text style={styles.value} selectable>
              {data.url}
            </Text>
            {reasons.length > 0 && (
              <View style={styles.reasons}>
                {reasons.map((r, i) => (
                  <View key={i} style={styles.reasonRow}>
                    <Ionicons
                      name="information-circle-outline"
                      size={14}
                      color={colors.secondaryText}
                    />
                    <Text style={styles.reasonText}>{r}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      case "wifi":
        return (
          <View>
            <Text style={styles.label}>RED</Text>
            <Text style={styles.bigValue}>{data.wifi?.ssid}</Text>
            <Text style={[styles.label, { marginTop: spacing.md }]}>SEGURIDAD</Text>
            <Text style={styles.value}>{data.wifi?.encryption || "Abierta"}</Text>
            {data.wifi?.password ? (
              <>
                <Text style={[styles.label, { marginTop: spacing.md }]}>CONTRASEÑA</Text>
                <Text style={styles.value}>{data.wifi.password}</Text>
              </>
            ) : null}
          </View>
        );
      case "vcard":
        return (
          <View>
            {data.vcard?.name ? (
              <>
                <Text style={styles.label}>NOMBRE</Text>
                <Text style={styles.bigValue}>{data.vcard.name}</Text>
              </>
            ) : null}
            {data.vcard?.org ? (
              <>
                <Text style={[styles.label, { marginTop: spacing.md }]}>ORGANIZACIÓN</Text>
                <Text style={styles.value}>{data.vcard.org}</Text>
              </>
            ) : null}
            {data.vcard?.tel ? (
              <>
                <Text style={[styles.label, { marginTop: spacing.md }]}>TELÉFONO</Text>
                <Text style={styles.value}>{data.vcard.tel}</Text>
              </>
            ) : null}
            {data.vcard?.email ? (
              <>
                <Text style={[styles.label, { marginTop: spacing.md }]}>CORREO</Text>
                <Text style={styles.value}>{data.vcard.email}</Text>
              </>
            ) : null}
          </View>
        );
      case "email":
        return (
          <View>
            <Text style={styles.label}>CORREO</Text>
            <Text style={styles.bigValue}>{data.email}</Text>
          </View>
        );
      case "tel":
        return (
          <View>
            <Text style={styles.label}>TELÉFONO</Text>
            <Text style={styles.bigValue}>{data.phone}</Text>
          </View>
        );
      case "sms":
        return (
          <View>
            <Text style={styles.label}>SMS A</Text>
            <Text style={styles.bigValue}>{data.phone}</Text>
            {data.smsBody ? (
              <>
                <Text style={[styles.label, { marginTop: spacing.md }]}>MENSAJE</Text>
                <Text style={styles.value}>{data.smsBody}</Text>
              </>
            ) : null}
          </View>
        );
      case "geo":
        return (
          <View>
            <Text style={styles.label}>UBICACIÓN</Text>
            <Text style={styles.bigValue}>
              {data.geo?.lat.toFixed(5)}, {data.geo?.lon.toFixed(5)}
            </Text>
          </View>
        );
      default:
        return (
          <View>
            <Text style={styles.label}>CONTENIDO</Text>
            <Text style={styles.value} selectable>
              {data.text || data.raw}
            </Text>
          </View>
        );
    }
  };

  const primaryAction = (() => {
    switch (data.type) {
      case "url":
        return { label: "Abrir enlace", icon: "open-outline", onPress: handleOpen };
      case "wifi":
        return {
          label: "Copiar contraseña",
          icon: "copy-outline",
          onPress: handleCopyWifi,
        };
      case "email":
        return { label: "Enviar correo", icon: "mail-outline", onPress: handleOpen };
      case "tel":
        return { label: "Llamar", icon: "call-outline", onPress: handleOpen };
      case "sms":
        return { label: "Enviar SMS", icon: "send-outline", onPress: handleOpen };
      case "geo":
        return { label: "Abrir en mapas", icon: "map-outline", onPress: handleOpen };
      case "vcard":
        return { label: "Copiar contacto", icon: "copy-outline", onPress: handleCopy };
      default:
        return { label: "Copiar texto", icon: "copy-outline", onPress: handleCopy };
    }
  })();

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
          testID="result-backdrop"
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
          <View style={styles.typeRow}>
            <View style={styles.iconCircle}>
              <Ionicons
                name={typeIcon(data.type) as any}
                size={20}
                color={colors.primaryText}
              />
            </View>
            <Text style={styles.typeLabel}>{typeLabel(data.type)}</Text>
          </View>
          <TouchableOpacity
            testID="result-close-btn"
            onPress={close}
            style={styles.closeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={22} color={colors.primaryText} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
        >
          {renderContent()}
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity
            testID="result-primary-action"
            style={styles.primaryBtn}
            onPress={primaryAction.onPress}
          >
            <Ionicons
              name={primaryAction.icon as any}
              size={18}
              color={colors.white}
            />
            <Text style={styles.primaryBtnText}>{primaryAction.label}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="result-copy-btn"
            style={styles.secondaryBtn}
            onPress={handleCopy}
          >
            <Ionicons
              name="copy-outline"
              size={18}
              color={colors.primaryText}
            />
            <Text style={styles.secondaryBtnText}>Copiar contenido</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <ConfirmModal
        visible={confirmDanger}
        title="Sitio peligroso"
        message="Este dominio fue marcado como peligroso. ¿Deseas abrirlo de todos modos?"
        confirmLabel="Abrir de todos modos"
        cancelLabel="Cancelar"
        destructive
        onCancel={() => setConfirmDanger(false)}
        onConfirm={() => {
          setConfirmDanger(false);
          if (data?.url) {
            Linking.openURL(data.url).catch(() => {});
          }
        }}
        testIDPrefix="danger-confirm"
      />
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
    maxHeight: "85%",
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
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  typeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  typeLabel: {
    fontSize: fontSize.base,
    fontWeight: "600",
    color: colors.primaryText,
  },
  closeBtn: {
    width: touchTarget,
    height: touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    maxHeight: 360,
  },
  badgeRow: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 11,
    letterSpacing: 1,
    color: colors.secondaryText,
    fontWeight: "700",
    marginBottom: 4,
  },
  bigValue: {
    fontSize: fontSize.xl,
    color: colors.primaryText,
    fontWeight: "700",
  },
  value: {
    fontSize: fontSize.base,
    color: colors.primaryText,
    lineHeight: 22,
  },
  reasons: {
    marginTop: spacing.lg,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  reasonText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    lineHeight: 18,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  primaryBtn: {
    height: touchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
  secondaryBtn: {
    height: touchTarget,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  secondaryBtnText: {
    color: colors.primaryText,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
});
