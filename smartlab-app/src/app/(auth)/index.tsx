import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { api, errorMessage, usingMockApi } from '@/api';
import { MOCK_STAFF, MOCK_STUDENT_CODE } from '@/api/mock-api';
import { Banner, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { radius, space, useColors } from '@/theme';

type Mode = 'STUDENT' | 'ASSISTANT';

export default function LoginScreen() {
  const c = useColors();
  const [mode, setMode] = useState<Mode>('ASSISTANT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const setSession = useSessionStore((s) => s.setSession);
  const signedOutReason = useSessionStore((s) => s.signedOutReason);

  const staffLogin = useMutation({
    mutationFn: () => api.loginStaff(email.trim(), password),
    onSuccess: setSession,
  });

  const requestCode = useMutation({
    mutationFn: () => api.requestStudentCode(email.trim()),
    onSuccess: () => router.push({ pathname: '/verify-code', params: { email: email.trim() } }),
  });

  const active = mode === 'ASSISTANT' ? staffLogin : requestCode;
  const canSubmit = email.includes('@') && (mode === 'STUDENT' || password.length > 0);

  const tab = (m: Mode, label: string) => (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: mode === m }}
      onPress={() => {
        setMode(m);
        staffLogin.reset();
        requestCode.reset();
      }}
      style={{
        flex: 1,
        paddingVertical: space.md,
        borderRadius: radius.md,
        alignItems: 'center',
        backgroundColor: mode === m ? c.surface : 'transparent',
      }}>
      <Text style={{ fontWeight: mode === m ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={['top', 'bottom']}>
        <View style={{ marginTop: space.xxl, marginBottom: space.lg, gap: space.xs }}>
          <Text variant="title">SmartLab</Text>
          <Text variant="muted">Lab equipment lending · AAU</Text>
        </View>

        {signedOutReason ? <Banner tone="warning" title={signedOutReason} /> : null}

        <View style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: space.xs }}>
          {tab('ASSISTANT', 'Lab assistant')}
          {tab('STUDENT', 'Student')}
        </View>

        <Card>
          <TextField
            label={mode === 'STUDENT' ? 'University email' : 'Email'}
            placeholder="name@aau.edu.et"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          {mode === 'ASSISTANT' ? (
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              onSubmitEditing={() => canSubmit && staffLogin.mutate()}
            />
          ) : (
            <Text variant="small">We will email you a 6-digit sign-in code.</Text>
          )}
          {active.error ? <Banner tone="danger" title={errorMessage(active.error)} /> : null}
          <Button
            title={mode === 'ASSISTANT' ? 'Sign in' : 'Send code'}
            onPress={() => active.mutate()}
            disabled={!canSubmit}
            loading={active.isPending}
          />
        </Card>

        {usingMockApi ? (
          <Banner tone="info" title="Demo mode (no server connected)">
            <Text variant="small">
              Lab assistant: {MOCK_STAFF.email} / {MOCK_STAFF.password}
              {'\n'}Student: abebe.kebede@aau.edu.et, code {MOCK_STUDENT_CODE}
            </Text>
          </Banner>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
