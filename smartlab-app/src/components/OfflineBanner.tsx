import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { useIsOffline } from '@/lib/network';
import { space, useColors } from '@/theme';

/** Shown at the top of every screen when the phone has no internet. Transactions need a connection. */
export function OfflineBanner() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const offline = useIsOffline();

  if (!offline) return null;
  return (
    <View style={{ backgroundColor: c.danger, paddingTop: insets.top + space.xs, paddingBottom: space.xs, paddingHorizontal: space.lg }}>
      <Text style={{ color: c.onStatus, fontWeight: '500', textAlign: 'center' }}>
        No internet. Checkouts and returns cannot be saved.
      </Text>
    </View>
  );
}
