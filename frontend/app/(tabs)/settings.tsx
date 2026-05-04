import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  defaultSettings,
  getSettings,
  setSettings,
  Settings,
  clearHistory,
} from "../../src/storage";
import { colors, fontSize, radius, spacing, touchTarget } from "../../src/theme";
import ConfirmModal from "../../src/components/ConfirmModal";

export default function SettingsScreen() {
  const [settings, setLocalSettings] = useState<Settings>(defaultSettings);
  const [clearVisible, setClearVisible] = useState(false);
  const [clearedToast, setClearedToast] = useState(false);

  useEffect(() => {
    getSettings().then(setLocalSettings);
  }, []);

  const update = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setLocalSettings(next);
    await setSettings(next);
  };

  const handleClearConfirmed = async () => {
    setClearVisible(false);
    await clearHistory();
    setClearedToast(true);
    setTimeout(() => setClearedToast(false), 2200);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Ajustes</Text>
        <Text style={styles.subtitle}>
          Tu privacidad es nuestra prioridad. Todo el procesamiento ocurre en tu
          dispositivo.
        </Text>

        <Text style={styles.sectionLabel}>PRIVACIDAD</Text>
        <View style={styles.card}>
          <Row
            icon="time-outline"
            title="Guardar historial"
            subtitle="Almacenar tus escaneos solo en este dispositivo"
            right={
              <Switch
                testID="setting-history-switch"
                value={settings.saveHistory}
                onValueChange={(v) => update({ saveHistory: v })}
                trackColor={{ false: colors.borders, true: colors.primary }}
                thumbColor={colors.white}
              />
            }
          />
          <Row
            icon="shield-checkmark-outline"
            title="Análisis de seguridad de URLs"
            subtitle="Verifica el dominio antes de abrir un enlace"
            right={
              <Switch
                testID="setting-security-switch"
                value={settings.securityCheck}
                onValueChange={(v) => update({ securityCheck: v })}
                trackColor={{ false: colors.borders, true: colors.primary }}
                thumbColor={colors.white}
              />
            }
          />
          <Row
            icon="phone-portrait-outline"
            title="Vibración táctil"
            subtitle="Feedback al detectar un código"
            right={
              <Switch
                testID="setting-haptics-switch"
                value={settings.hapticsEnabled}
                onValueChange={(v) => update({ hapticsEnabled: v })}
                trackColor={{ false: colors.borders, true: colors.primary }}
                thumbColor={colors.white}
              />
            }
          />
          <Row
            icon="open-outline"
            title="Abrir enlaces automáticamente"
            subtitle="Abre URLs seguras al instante (sin tocar Abrir enlace)"
            right={
              <Switch
                testID="setting-autoopen-switch"
                value={settings.autoOpenLinks}
                onValueChange={(v) => update({ autoOpenLinks: v })}
                trackColor={{ false: colors.borders, true: colors.primary }}
                thumbColor={colors.white}
              />
            }
          />
        </View>

        <Text style={styles.sectionLabel}>DATOS</Text>
        <View style={styles.card}>
          <TouchableOpacity
            testID="clear-history-settings-btn"
            style={styles.row}
            onPress={() => setClearVisible(true)}
          >
            <View style={styles.rowIcon}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.danger }]}>
                Borrar historial
              </Text>
              <Text style={styles.rowSubtitle}>
                Elimina todos los escaneos guardados
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>ACERCA DE</Text>
        <View style={styles.card}>
          <Row
            icon="lock-closed-outline"
            title="Procesamiento local"
            subtitle="Las imágenes nunca abandonan tu dispositivo"
          />
          <Row
            icon="ban-outline"
            title="Sin publicidad"
            subtitle="Ni rastreadores. Tu historial es solo tuyo."
          />
          <TouchableOpacity
            testID="about-version"
            style={styles.row}
            onPress={() => Linking.openURL("https://qrsnap.app").catch(() => {})}
          >
            <View style={styles.rowIcon}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.primaryText}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>QRSnap</Text>
              <Text style={styles.rowSubtitle}>Versión 1.0.0 · MVP</Text>
            </View>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>Hecho con cuidado por la privacidad.</Text>
      </ScrollView>

      {clearedToast && (
        <View style={styles.toast} pointerEvents="none">
          <Ionicons name="checkmark-circle" size={18} color={colors.safe} />
          <Text style={styles.toastText}>Historial borrado correctamente</Text>
        </View>
      )}

      <ConfirmModal
        visible={clearVisible}
        title="Borrar historial"
        message="Se eliminarán todos los escaneos almacenados localmente. Esta acción no se puede deshacer."
        confirmLabel="Borrar"
        cancelLabel="Cancelar"
        destructive
        onCancel={() => setClearVisible(false)}
        onConfirm={handleClearConfirmed}
        testIDPrefix="settings-clear"
      />
    </SafeAreaView>
  );
}

interface RowProps {
  icon: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}
function Row({ icon, title, subtitle, right }: RowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon as any} size={20} color={colors.primaryText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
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
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: "700",
    color: colors.secondaryText,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borders,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
    minHeight: 64,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: fontSize.base,
    fontWeight: "600",
    color: colors.primaryText,
  },
  rowSubtitle: {
    fontSize: fontSize.xs,
    color: colors.secondaryText,
    marginTop: 2,
    lineHeight: 18,
  },
  footer: {
    fontSize: fontSize.xs,
    color: colors.muted,
    textAlign: "center",
    marginTop: spacing.xl,
  },
  toast: {
    position: "absolute",
    bottom: spacing.xl,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.borders,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  toastText: {
    color: colors.primaryText,
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
});
