import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api, errorMessage } from '@/api';
import { Banner, Button, Screen, Text, TextField } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';

export default function VerifyCodeScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const setSession = useSessionStore((s) => s.setSession);

  const verify = useMutation({
    mutationFn: () => api.verifyStudentCode(email, code.trim()),
    onSuccess: setSession,
  });
  const resend = useMutation({ mutationFn: () => api.requestStudentCode(email),
    onSuccess: () => {
      setCode('');
      verify.reset();
    },
  });

  return (
    <Screen scroll>
      <Text variant="muted">We sent a 6-digit code to {email}</Text>
      <TextField
        label="Code"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        autoFocus
        onSubmitEditing={() => !resend.isPending && !verify.isPending && code.length === 6 && verify.mutate()}
      />
      {verify.error ? <Banner tone="danger" title={errorMessage(verify.error)} /> : null}
      {resend.error && <Banner tone="danger" title={errorMessage(resend.error)} />}
      {resend.isSuccess && !code ? <Banner tone="success" title="A new code was sent" /> : null}
      <Button title="Sign in" onPress={() => verify.mutate()} disabled={resend.isPending || code.length !== 6} loading={verify.isPending} />
      <Button title="Send a new code" variant="ghost" disabled={verify.isPending} onPress={() => resend.mutate()} loading={resend.isPending} />
    </Screen>
  );
}
