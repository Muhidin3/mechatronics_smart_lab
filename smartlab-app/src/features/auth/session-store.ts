import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { Session, SessionSchema } from '@/api/types';

import { IDLE_SIGN_OUT_MESSAGE, isIdleExpired, loadLastActive } from './idle';

const KEY = 'smartlab.session';

// Tokens go in the device keychain/keystore. SecureStore is not available on web, so fall back there.
const storage = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) =>
    Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v),
  remove: (k: string) =>
    Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k),
};

type SessionState = {
  session: Session | null;
  /** false until the saved session has been read from storage at app start. */
  ready: boolean;
  /** Why the user was signed out without asking (shown on the login screen). */
  signedOutReason: string | null;
  load: () => Promise<void>;
  setSession: (s: Session) => Promise<void>;
  clear: (reason?: string) => Promise<void>;
};

export const useSessionStore = create<SessionState>((set) => ({
  session: null,
  ready: false,
  signedOutReason: null,
  load: async () => {
    try {
      const raw = await storage.get(KEY);
      const parsed = raw ? SessionSchema.safeParse(JSON.parse(raw)) : null;
      const session = parsed?.success ? parsed.data : null;
      // The lab phone may have been left unused with assistant mode open, then the app closed.
      if (session?.user.role === 'ASSISTANT' && isIdleExpired(await loadLastActive(), Date.now())) {
        await storage.remove(KEY).catch(() => {});
        set({ session: null, ready: true, signedOutReason: IDLE_SIGN_OUT_MESSAGE });
        return;
      }
      set({ session, ready: true });
    } catch {
      set({ session: null, ready: true });
    }
  },
  setSession: async (s) => {
    // Sign in even if the keychain write fails; the user just has to sign in again next launch.
    set({ session: s, signedOutReason: null });
    try {
      await storage.set(KEY, JSON.stringify(s));
    } catch (e) {
      console.warn('Could not save session', e);
    }
  },
  clear: async (reason) => {
    set({ session: null, signedOutReason: reason ?? null });
    try {
      await storage.remove(KEY);
    } catch (e) {
      console.warn('Could not remove saved session', e);
    }
  },
}));

/** Non-hook access for the API client. */
export const sessionStore = {
  get: () => useSessionStore.getState().session,
  set: (s: Session) => useSessionStore.getState().setSession(s),
  clear: (reason?: string) => useSessionStore.getState().clear(reason),
};
