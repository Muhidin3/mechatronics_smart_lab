import { useState } from 'react';
import { z } from 'zod';

import { Banner, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { space } from '@/theme';

const accountEmail = z.string().trim().toLowerCase().max(254).pipe(z.email());

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const valid = accountEmail.safeParse(email).success;

  return (
    <Screen scroll>
      <Text variant="title">Reset your password</Text>
      <Card style={{ gap: space.lg }}>
        <Text variant="muted">Enter the email address you use to sign in to SmartLab.</Text>
        <TextField label="Email" autoComplete="email" autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" value={email} onChangeText={setEmail}
          onSubmitEditing={() => setSubmitted(true)}
          error={submitted && !valid ? 'Enter a valid email address.' : undefined} />
        {submitted && valid ? (
          <Banner tone="warning" title="Password reset is not connected yet. No email was sent." />
        ) : null}
        <Button title="Continue" onPress={() => setSubmitted(true)} />
      </Card>
    </Screen>
  );
}
