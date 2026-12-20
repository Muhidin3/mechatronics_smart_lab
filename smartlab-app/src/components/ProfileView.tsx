import { Appearance } from '@/components/Brand';
import { useState } from 'react';
import { View } from 'react-native';

import { usingMockApi } from '@/api';
import { Banner, Button, Card, Row, Screen, Text } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { signOut } from '@/features/auth/sign-out';
import { space } from '@/theme';

export function ProfileView() {
  const session = useSessionStore((s) => s.session);
  const [signingOut, setSigningOut] = useState(false);
  const isAssistant = session?.user.role === 'ASSISTANT';

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <View style={{ gap: space.xs, paddingVertical: space.sm }}>
        <Text variant="small">{isAssistant ? 'Lab assistant' : 'Student'}</Text>
        <Text variant="title">{session?.user.fullName ?? 'Profile'}</Text>
        <Text variant="muted">{session?.user.email ?? ''}</Text>
      </View>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Text variant="heading">Appearance</Text>
          <Appearance />
        </Row>
        <Text variant="small">Follow your device or choose light or dark</Text>
      </Card>
      {isAssistant ? (
        <Text variant="small">For security, assistant mode signs out after 30 minutes without use</Text>
      ) : null}
      {usingMockApi ? (
        <Banner tone="info" title="Demo mode">
          <Text variant="small">Demo records stay on this device until the app reloads</Text>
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
