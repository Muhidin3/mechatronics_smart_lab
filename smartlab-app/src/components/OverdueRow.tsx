import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { Row, Text } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

export function OverdueRow({ count, failed, onPress }: { count: number | undefined; failed: boolean; onPress: () => void }) {
  const c = useColors();
  const urgent = !!count;
  const color = urgent ? c.danger : c.textMuted;
  const label = count === undefined
    ? failed ? 'Could not check overdue loans' : 'Checking overdue loans'
    : count === 0 ? 'No overdue loans' : `${count} overdue loan${count === 1 ? '' : 's'}`;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Row style={{
        minHeight: 56, gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.sm,
        borderRadius: radius.lg, backgroundColor: urgent ? c.dangerBg : c.surfaceAlt,
      }}>
        <Ionicons name={urgent ? 'alert-circle-outline' : 'time-outline'} size={24} color={color} />
        <Text style={{ flex: 1, color, fontWeight: '500' }}>{label}</Text>
        <Ionicons name="chevron-forward" size={20} color={color} />
      </Row>
    </Pressable>
  );
}
