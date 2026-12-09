import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getLastActive, IDLE_SIGN_OUT_MESSAGE, isIdleExpired, markActive, saveLastActive } from './idle';
import { signOut } from './sign-out';

const CHECK_EVERY_MS = 30_000;

/** Signs the lab assistant out after 30 minutes without a touch. Activity is reported with `markActive`. */
export function useIdleSignOut(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    markActive();
    void saveLastActive();

    const check = () => {
      if (isIdleExpired(getLastActive(), Date.now())) {
        void signOut(IDLE_SIGN_OUT_MESSAGE);
      } else {
        void saveLastActive();
      }
    };

    const timer = setInterval(check, CHECK_EVERY_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
      else void saveLastActive();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled]);
}
