import { useState } from 'react';

import { usingMockApi } from '@/api';
import { Banner, Button, Card, Screen, Text } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { signOut } from '@/features/auth/sign-out';

export function ProfileView() {
  const session = useSessionStore((s) => s.session);
  const [signingOut, setSigningOut] = useState(false);
  const isAssistant = session?.user.role === 'ASSISTANT';

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <Text variant="title">Profile</Text>
      <Card>
        <Text variant="heading">{session?.user.fullName}</Text>
        <Text variant="muted">{session?.user.email}</Text>
        <Text variant="small">{isAssistant ? 'Lab assistant' : 'Student'}</Text>
      </Card>
      {isAssistant ? (
        <Text variant="small">For security, assistant mode signs out after 30 minutes without use.</Text>
      ) : null}
      {usingMockApi ? (
        <Banner tone="info" title="Demo mode">
          <Text variant="small">
            The app is using built-in demo data, not the SmartLab server. Set EXPO_PUBLIC_API_URL to connect to the
            real server. Demo data resets when the app reloads.
          </Text>
        </Banner>
      ) : null}
      <Button
        title="Sign out"
        variant="secondary"
        loading={signingOut}
        onPress={() => {
          setSigningOut(true);
          void signOut();
        }}
      />
    </Screen>
  );
}
