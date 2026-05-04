import { Tabs } from "expo-router";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../src/theme";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.borders,
          borderTopWidth: 1,
          height: 70,
          paddingTop: 8,
          paddingBottom: 12,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Escanear",
          tabBarTestID: "tab-scanner",
          tabBarIcon: ({ color, size }) => (
            <View testID="tab-scanner">
              <Ionicons name="scan-outline" size={size} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Historial",
          tabBarTestID: "tab-history",
          tabBarIcon: ({ color, size }) => (
            <View testID="tab-history">
              <Ionicons name="time-outline" size={size} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="generator"
        options={{
          title: "Crear",
          tabBarTestID: "tab-generator",
          tabBarIcon: ({ color, size }) => (
            <View testID="tab-generator">
              <Ionicons name="qr-code-outline" size={size} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Ajustes",
          tabBarTestID: "tab-settings",
          tabBarIcon: ({ color, size }) => (
            <View testID="tab-settings">
              <Ionicons name="settings-outline" size={size} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
