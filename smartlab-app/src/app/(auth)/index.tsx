import Ionicons from '@expo/vector-icons/Ionicons';
import { Appearance } from '@/components/Brand';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { api, errorMessage, usingMockApi } from '@/api';
import { MOCK_STAFF, MOCK_STUDENT_CODE, seedDb } from '@/api/mock-api';
import { Banner, Button, Card, Row, Screen, Text, TextField } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { radius, space, useColors } from '@/theme';

const accounts = usingMockApi
  ? [
      { ...MOCK_STAFF, fullName: 'Lab assistant', role: 'ASSISTANT' as const },
      ...seedDb().students.map((student) => ({
        ...student,
        role: 'STUDENT' as const,
        password: MOCK_STUDENT_CODE,
      })),
    ]
  : [];

export default function LoginScreen() {
  const c = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const setSession = useSessionStore((s) => s.setSession);
  const signedOutReason = useSessionStore((s) => s.signedOutReason);

  const login = useMutation({
    mutationFn: () => {
      const address = email.trim().toLowerCase();
      return usingMockApi && address !== MOCK_STAFF.email
        ? api.verifyStudentCode(address, password)
        : api.loginStaff(address, password);
    },
    onSuccess: setSession,
  });

  const requestCode = useMutation({
    mutationFn: () => api.requestStudentCode(email.trim()),
    onSuccess: () => router.push({ pathname: '/verify-code', params: { email: email.trim() } }),
  });

  const sendCode = !usingMockApi && !password;
  const active = sendCode ? requestCode : login;
  const canSubmit = email.includes('@') && (sendCode || password.length > 0);
  const submit = () => {
    if (canSubmit && !active.isPending) active.mutate();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={['top', 'bottom']}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Row>
            <Ionicons name="layers" size={24} color={c.primary} />
            <Text variant="heading">SmartLab</Text>
          </Row>
          <Appearance />
        </Row>
        <View style={{ gap: space.xs }}>
          <Text variant="title">Sign in to SmartLab</Text>
          <Text variant="muted">Lab equipment lending · AAU</Text>
        </View>

        {signedOutReason ? <Banner tone="warning" title={signedOutReason} /> : null}

        <Card style={{ gap: space.lg }}>
          <TextField
            label="Email"
            placeholder="name@aau.edu.et"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!active.isPending}
            returnKeyType="done"
            autoComplete="email"
            keyboardType="email-address"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            editable={!active.isPending}
            secureTextEntry
            autoComplete="password"
            onSubmitEditing={submit}
          />
          {sendCode ? <Text variant="small">Students can leave the password blank to get a code by email.</Text> : null}
          {active.error ? <Banner tone="danger" title={errorMessage(active.error)} /> : null}
          <Button
            title={sendCode ? 'Send code' : 'Sign in'}
            onPress={submit}
            disabled={!canSubmit}
            loading={active.isPending}
          />
          <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Button title="Forgot password?" variant="ghost" disabled={active.isPending}
              onPress={() => router.push('/forgot-password')} />
            <Button title="Register" variant="ghost" disabled={active.isPending}
              onPress={() => router.push('/register')} />
          </Row>
        </Card>

        {usingMockApi ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">Test accounts</Text>
            <Text variant="small">Tap to fill both fields, then press Sign in</Text>
            {accounts.map((account) => {
              const selected = email === account.email && password === account.password;
              return (
                <Pressable
                  key={account.email}
                  accessibilityRole="button"
                  accessibilityLabel={'Fill ' + account.fullName}
                  disabled={active.isPending}
                  onPress={() => {
                    login.reset();
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                >
                  <Row
                    style={{
                      gap: space.md,
                      padding: space.md,
                      borderWidth: 1,
                      borderRadius: radius.md,
                      borderColor: selected ? c.primary : c.border,
                      backgroundColor: selected ? c.surfaceAlt : c.surface,
                    }}
                  >
                    <Ionicons
                      name={account.role === 'ASSISTANT' ? 'id-card-outline' : 'school-outline'}
                      size={20}
                      color={c.textMuted}
                    />
                    <View style={{ flex: 1, gap: space.xs }}>
                      <Text style={{ fontWeight: '500' }}>{account.fullName}</Text>
                      <Text variant="small">{account.email}</Text>
                    </View>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'arrow-up-circle-outline'}
                      size={20}
                      color={selected ? c.primary : c.textMuted}
                    />
                  </Row>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
