import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAX_RECENT as MAX } from './recentList';
export { pushRecent } from './recentList';

const KEY = 'aagaman.recentSearches.v1';

export async function loadRecent(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export async function saveRecent(list: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage unavailable — recent searches just won't persist
  }
}

// ---------- recent dishes (ids of dishes recently added to an order) ----------
const ITEMS_KEY = 'aagaman.recentItems.v1';

export async function loadRecentItems(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(ITEMS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export async function saveRecentItems(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ITEMS_KEY, JSON.stringify(ids));
  } catch {
    // won't persist
  }
}
