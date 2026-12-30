import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { z } from 'zod';

import { api, errorMessage, isApiError, Student } from '@/api';
import { UNIVERSITY_EMAIL_DOMAIN } from '@/api/mock-api';
import { Banner, Button, Card, Row, Screen, Tag, Text, TextField } from '@/components/ui';
import { useCart } from '@/features/checkout/cart-store';
import { feedback } from '@/lib/feedback';
import { ScannerView } from '@/scanner/ScannerView';

const FormSchema = z.object({
  fullName: z.string().trim().min(3, 'Enter the full name'),
  idNumber: z.string().trim().min(3, 'Enter the ID number'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email')
    .refine((e) => e.endsWith('@' + UNIVERSITY_EMAIL_DOMAIN), `Use the university email (@${UNIVERSITY_EMAIL_DOMAIN})`),
});
type FormErrors = Partial<Record<keyof z.infer<typeof FormSchema>, string>>;

export default function RegisterStudent() {
  const params = useLocalSearchParams<{ fileNumber?: string }>();
  const [fileNumber, setFileNumber] = useState(params.fileNumber ?? '');
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: '', idNumber: params.fileNumber ?? '', email: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [created, setCreated] = useState<Student | null>(null);
  const startCart = useCart((s) => s.start);

  const register = useMutation({
    mutationFn: (values: z.infer<typeof FormSchema>) => api.registerStudent({ fileNumber, ...values }),
    onSuccess: (s) => {
      feedback.success();
      setCreated(s);
    },
    onError: () => feedback.error(),
  });

  const submit = () => {
    const parsed = FormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: FormErrors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as keyof FormErrors] ??= issue.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    register.mutate(parsed.data);
  };

  if (created) {
    return (
      <Screen scroll>
        <Banner tone="success" title={`${created.fullName} is registered`}>
          <Row style={{ flexWrap: 'wrap' }}>
            <Tag code={created.fileNumber} />
            <Text variant="small">{created.email}</Text>
          </Row>
        </Banner>
        <Button
          title="Start checkout for this student"
          onPress={() => {
            startCart(created);
            router.replace('/counter/cart');
          }}
        />
        <Button title="Done" variant="secondary" onPress={() => router.dismissTo('/counter')} />
      </Screen>
    );
  }

  if (!fileNumber) {
    return (
      <Screen scroll>
        <ScannerView
          screen="register"
          hint="Scan the new student's AAU ID card"
          manualPlaceholder="e.g. UGR/1234/15"
          onScan={(r) => {
            if (r.kind === 'student') {
              feedback.success();
              setFileNumber(r.fileNumber);
              setForm((f) => ({ ...f, idNumber: f.idNumber || r.fileNumber }));
            } else {
              feedback.error();
              setScanMsg(r.kind === 'item' ? 'That is an item label, not an ID card.' : 'This QR code is not an AAU ID card.');
            }
          }}
        />
        {scanMsg ? <Banner tone="warning" title={scanMsg} /> : null}
      </Screen>
    );
  }

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChangeText: (t: string) => setForm((f) => ({ ...f, [key]: t })),
    error: errors[key],
  });

  return (
    <Screen scroll>
      <Card>
        <Text variant="small">ID card code</Text>
        <Tag code={fileNumber} />
        <Button title="Scan a different card" variant="ghost" onPress={() => setFileNumber('')} />
      </Card>
      <TextField label="Full name" autoCapitalize="words" {...field('fullName')} />
      <TextField label="ID number" autoCapitalize="characters" {...field('idNumber')} />
      <TextField
        label="University email"
        placeholder={`name@${UNIVERSITY_EMAIL_DOMAIN}`}
        autoCapitalize="none"
        keyboardType="email-address"
        {...field('email')}
      />
      {register.error ? (
        <Banner tone="danger" title={errorMessage(register.error)}>
          {isApiError(register.error, 'STUDENT_ALREADY_REGISTERED') ? (
            <Button title="Back to dashboard" variant="secondary" onPress={() => router.dismissTo('/counter')} />
          ) : null}
        </Banner>
      ) : null}
      <Button title="Register" onPress={submit} loading={register.isPending} />
    </Screen>
  );
}
