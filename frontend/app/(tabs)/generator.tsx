import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import * as Clipboard from "expo-clipboard";
import { colors, fontSize, radius, spacing, touchTarget } from "../../src/theme";

type GenType = "text" | "url" | "wifi" | "vcard";

const TYPES: { key: GenType; label: string; icon: string }[] = [
  { key: "text", label: "Texto", icon: "document-text-outline" },
  { key: "url", label: "Enlace", icon: "link-outline" },
  { key: "wifi", label: "WiFi", icon: "wifi-outline" },
  { key: "vcard", label: "Contacto", icon: "person-outline" },
];

export default function GeneratorScreen() {
  const [type, setType] = useState<GenType>("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [encryption, setEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [org, setOrg] = useState("");

  const value = useMemo(() => {
    switch (type) {
      case "text":
        return text.trim();
      case "url": {
        let u = url.trim();
        if (!u) return "";
        if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
        return u;
      }
      case "wifi": {
        if (!ssid.trim()) return "";
        return `WIFI:T:${encryption};S:${ssid};P:${password};;`;
      }
      case "vcard": {
        if (!name.trim() && !phone.trim() && !email.trim()) return "";
        const parts = [
          "BEGIN:VCARD",
          "VERSION:3.0",
          name ? `FN:${name}` : "",
          org ? `ORG:${org}` : "",
          phone ? `TEL:${phone}` : "",
          email ? `EMAIL:${email}` : "",
          "END:VCARD",
        ].filter(Boolean);
        return parts.join("\n");
      }
    }
  }, [type, text, url, ssid, password, encryption, name, phone, email, org]);

  const handleCopy = async () => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    Alert.alert("Copiado", "Contenido copiado al portapapeles");
  };

  const renderForm = () => {
    switch (type) {
      case "text":
        return (
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Texto</Text>
            <TextInput
              testID="gen-text-input"
              style={[styles.input, styles.inputMultiline]}
              placeholder="Escribe el texto a codificar"
              placeholderTextColor={colors.muted}
              value={text}
              onChangeText={setText}
              multiline
            />
          </View>
        );
      case "url":
        return (
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>URL</Text>
            <TextInput
              testID="gen-url-input"
              style={styles.input}
              placeholder="https://ejemplo.com"
              placeholderTextColor={colors.muted}
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>
        );
      case "wifi":
        return (
          <View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Nombre de red (SSID)</Text>
              <TextInput
                testID="gen-wifi-ssid"
                style={styles.input}
                placeholder="Mi Red"
                placeholderTextColor={colors.muted}
                value={ssid}
                onChangeText={setSsid}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Contraseña</Text>
              <TextInput
                testID="gen-wifi-pass"
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Cifrado</Text>
              <View style={styles.segmented}>
                {(["WPA", "WEP", "nopass"] as const).map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    testID={`gen-wifi-enc-${opt}`}
                    style={[
                      styles.segmentItem,
                      encryption === opt && styles.segmentItemActive,
                    ]}
                    onPress={() => setEncryption(opt)}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        encryption === opt && styles.segmentTextActive,
                      ]}
                    >
                      {opt === "nopass" ? "Abierta" : opt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        );
      case "vcard":
        return (
          <View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Nombre completo</Text>
              <TextInput
                testID="gen-vcard-name"
                style={styles.input}
                placeholder="María Pérez"
                placeholderTextColor={colors.muted}
                value={name}
                onChangeText={setName}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Organización</Text>
              <TextInput
                testID="gen-vcard-org"
                style={styles.input}
                placeholder="Empresa S.A."
                placeholderTextColor={colors.muted}
                value={org}
                onChangeText={setOrg}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Teléfono</Text>
              <TextInput
                testID="gen-vcard-phone"
                style={styles.input}
                placeholder="+52 55 1234 5678"
                placeholderTextColor={colors.muted}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Correo</Text>
              <TextInput
                testID="gen-vcard-email"
                style={styles.input}
                placeholder="hola@ejemplo.com"
                placeholderTextColor={colors.muted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>
        );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Crear código QR</Text>
          <Text style={styles.subtitle}>
            Genera tus propios códigos QR. Vista previa en tiempo real.
          </Text>

          <View style={styles.previewCard}>
            {value ? (
              <QRCode
                value={value}
                size={200}
                color={colors.primary}
                backgroundColor={colors.surface}
              />
            ) : (
              <View style={styles.previewEmpty}>
                <Ionicons
                  name="qr-code-outline"
                  size={64}
                  color={colors.borders}
                />
                <Text style={styles.previewEmptyText}>
                  Completa el formulario para ver tu QR
                </Text>
              </View>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeRow}
          >
            {TYPES.map((t) => {
              const active = type === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  testID={`gen-type-${t.key}`}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => setType(t.key)}
                >
                  <Ionicons
                    name={t.icon as any}
                    size={16}
                    color={active ? colors.white : colors.primaryText}
                  />
                  <Text
                    style={[
                      styles.typeChipText,
                      active && styles.typeChipTextActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.formCard}>{renderForm()}</View>

          <TouchableOpacity
            testID="gen-copy-btn"
            style={[
              styles.copyBtn,
              !value && { opacity: 0.4 },
            ]}
            onPress={handleCopy}
            disabled={!value}
          >
            <Ionicons name="copy-outline" size={18} color={colors.white} />
            <Text style={styles.copyBtnText}>Copiar contenido</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: fontSize.xxxl,
    fontWeight: "800",
    color: colors.primaryText,
    letterSpacing: -0.5,
    marginTop: spacing.md,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    marginTop: 2,
    marginBottom: spacing.lg,
  },
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 260,
    borderWidth: 1,
    borderColor: colors.borders,
    marginBottom: spacing.lg,
  },
  previewEmpty: {
    alignItems: "center",
  },
  previewEmptyText: {
    color: colors.secondaryText,
    fontSize: fontSize.sm,
    marginTop: spacing.md,
    textAlign: "center",
  },
  typeRow: {
    gap: spacing.sm,
    paddingVertical: 4,
  },
  typeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borders,
    backgroundColor: colors.surface,
  },
  typeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeChipText: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.primaryText,
  },
  typeChipTextActive: {
    color: colors.white,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borders,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  formGroup: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: "700",
    color: colors.secondaryText,
    marginBottom: 6,
  },
  input: {
    height: touchTarget,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borders,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.base,
    color: colors.primaryText,
  },
  inputMultiline: {
    height: 120,
    textAlignVertical: "top",
    paddingTop: spacing.sm,
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borders,
  },
  segmentItem: {
    flex: 1,
    height: 40,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentItemActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    fontSize: fontSize.sm,
    color: colors.secondaryText,
    fontWeight: "600",
  },
  segmentTextActive: {
    color: colors.primaryText,
  },
  copyBtn: {
    height: touchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.lg,
    flexDirection: "row",
    gap: spacing.sm,
  },
  copyBtnText: {
    color: colors.white,
    fontSize: fontSize.base,
    fontWeight: "600",
  },
});
