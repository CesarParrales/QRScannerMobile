import AsyncStorage from "@react-native-async-storage/async-storage";
import { QRType } from "./qrInterpret";

const HISTORY_KEY = "qrsnap.history.v1";
const SETTINGS_KEY = "qrsnap.settings.v1";

export interface HistoryItem {
  id: string;
  type: QRType;
  raw: string;
  preview: string; // short text for list
  domain?: string;
  createdAt: number; // epoch ms
  source: "camera" | "gallery";
  note?: string;
}

export interface Settings {
  saveHistory: boolean;
  hapticsEnabled: boolean;
  autoCopy: boolean;
  securityCheck: boolean;
  autoOpenLinks: boolean;
}

export const defaultSettings: Settings = {
  saveHistory: true,
  hapticsEnabled: true,
  autoCopy: false,
  securityCheck: true,
  autoOpenLinks: false,
};

function uuid() {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
  );
}

export async function getHistory(): Promise<HistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr;
  } catch {
    return [];
  }
}

export async function addHistoryItem(
  item: Omit<HistoryItem, "id" | "createdAt">
): Promise<HistoryItem> {
  const list = await getHistory();
  const newItem: HistoryItem = {
    ...item,
    id: uuid(),
    createdAt: Date.now(),
  };
  // Avoid exact duplicate of last item within 5s
  const last = list[0];
  if (last && last.raw === newItem.raw && Date.now() - last.createdAt < 5000) {
    return last;
  }
  const updated = [newItem, ...list].slice(0, 500);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return newItem;
}

export async function deleteHistoryItem(id: string): Promise<void> {
  const list = await getHistory();
  const updated = list.filter((i) => i.id !== id);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
}

export async function clearHistory(): Promise<void> {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

export async function getSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

export async function setSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}
