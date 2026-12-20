import { useScheme, useColors, loadAppearance } from '@/theme';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';

import { OfflineBanner } from '@/components/OfflineBanner';
import { markActive } from '@/features/auth/idle';
import { useSessionStore } from '@/features/auth/session-store';
import { useIdleSignOut } from '@/features/auth/use-idle-sign-out';
import { queryClient } from '@/lib/query';
import { flushScanLog } from '@/lib/scan-log';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const scheme = useScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const ready = useSessionStore((s) => s.ready);
  const role = useSessionStore((s) => s.session?.user.role);
  const load = useSessionStore((s) => s.load);

  useEffect(() => {
    void loadAppearance().then(load);
  }, [load]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useIdleSignOut(role === 'ASSISTANT');

  // After any sign-out (button, idle timeout, expired token) go back to the login screen
  // explicitly, so no screen of the previous role can stay visible.
  const prevRole = useRef(role);
  useEffect(() => {
    if (prevRole.current && !role) router.replace('/');
    prevRole.current = role;
  }, [role]);

  // Send buffered scan logs when the assistant leaves the app.
  useEffect(() => {
    if (role !== 'ASSISTANT') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flushScanLog();
    });
    return () => sub.remove();
  }, [role]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.surface, primary: c.primary, text: c.text, border: c.border } }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {/* Any touch counts as activity for the idle sign-out. */}
        <View style={{ flex: 1 }} onTouchStart={() => markActive()}>
          <OfflineBanner />
          {/* Each role only sees its own screens; signing in or out switches groups automatically. */}
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={!role}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={role === 'ASSISTANT'}>
              <Stack.Screen name="(assistant)" />
            </Stack.Protected>
            <Stack.Protected guard={role === 'STUDENT'}>
              <Stack.Screen name="(student)" />
            </Stack.Protected>
          </Stack>
        </View>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
