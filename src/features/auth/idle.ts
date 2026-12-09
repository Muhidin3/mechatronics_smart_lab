import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Lab phone left unlocked (architecture doc, section 11): assistant mode signs out after
 * 30 minutes without a touch. The last activity time is also saved, so the rule still holds
 * if the app was closed and reopened later.
 */
export const IDLE_LIMIT_MS = 30 * 60_000;
export const IDLE_SIGN_OUT_MESSAGE = 'Signed out after 30 minutes without use. Please sign in again.';

const LAST_ACTIVE_KEY = 'smartlab.last-active';

let lastActive = Date.now();
let lastSaved = 0;

export function markActive(now = Date.now()) {
  lastActive = now;
}

export function getLastActive() {
  return lastActive;
}

export function isIdleExpired(lastActiveAt: number | null, now: number, limit = IDLE_LIMIT_MS): boolean {
  return lastActiveAt !== null && now - lastActiveAt > limit;
}

/** Saves the last activity time (skipped when nothing changed since the last save). */
export async function saveLastActive() {
  if (lastActive === lastSaved) return;
  lastSaved = lastActive;
  await AsyncStorage.setItem(LAST_ACTIVE_KEY, String(lastActive)).catch(() => {});
}

export async function loadLastActive(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_ACTIVE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}
