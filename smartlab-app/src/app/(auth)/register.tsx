import { useState } from 'react';
import { z } from 'zod';

import { Banner, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { space } from '@/theme';

const universityEmail = z.string().trim().toLowerCase().max(254).pipe(z.email().endsWith('@aau.edu.et'));
const studentId = /^[a-z]{3}\/\d{4}\/\d{2}$/i;

export default function RegisterScreen() {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const validEmail = universityEmail.safeParse(email).success;
  const validId = studentId.test(idNumber.trim());
  const valid = first.trim() && last.trim() && validId && validEmail;

  return (
    <Screen scroll>
      <Text variant="title">Create a student account</Text>
      <Card style={{ gap: space.lg }}>
        <TextField label="First name" autoComplete="given-name" autoCapitalize="words" maxLength={60}
          value={first} onChangeText={setFirst}
          error={submitted && !first.trim() ? 'Enter your first name.' : undefined} />
        <TextField label="Last name" autoComplete="family-name" autoCapitalize="words" maxLength={60}
          value={last} onChangeText={setLast}
          error={submitted && !last.trim() ? 'Enter your last name.' : undefined} />
        <TextField label="Student ID" placeholder="UGR/3290/12"
          autoCapitalize="characters" autoCorrect={false}
          value={idNumber} onChangeText={setIdNumber}
          error={submitted && !validId ? 'Use 3 letters, 4 digits and 2 digits, like UGR/3290/12.' : undefined} />
        <TextField label="University email" placeholder="name@aau.edu.et"
          autoComplete="email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          value={email} onChangeText={setEmail} onSubmitEditing={() => setSubmitted(true)}
          error={submitted && !validEmail ? 'Enter a valid email ending in @aau.edu.et.' : undefined} />
        {submitted && valid ? (
          <Banner tone="warning" title="Details validated. Registration is not connected yet. No account was created." />
        ) : null}
        <Button title="Continue" onPress={() => setSubmitted(true)} />
      </Card>
    </Screen>
  );
}
