import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { Card, IconName, Row, Text } from '@/components/ui';
import { radius, space, useAppearance, useColors } from '@/theme';

export function Appearance() {
  const c = useColors();
  const { mode, choose } = useAppearance();
  return (
    <Row style={{ padding: space.xs, gap: 0, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
      {(['system', 'light', 'dark'] as const).map((m) => (
        <Pressable
          key={m}
          accessibilityRole="button"
          accessibilityLabel={m + ' theme'}
          accessibilityState={{ selected: m === mode }}
          onPress={() => choose(m)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: mode === m ? c.selected : 'transparent' }}
        >
          <Ionicons
            name={m === 'system' ? 'phone-portrait-outline' : m === 'dark' ? 'moon-outline' : 'sunny-outline'}
            color={mode === m ? c.text : c.textMuted}
            size={20}
          />
        </Pressable>
      ))}
    </Row>
  );
}

export function ActionRow({ title, subtitle, icon, onPress, primary = false }: {
  title: string;
  subtitle: string;
  icon: IconName;
  onPress: () => void;
  primary?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
      <Card style={primary && { backgroundColor: c.primary, borderColor: c.primary }}>
        <Row style={{ gap: space.lg }}>
          <Ionicons name={icon} size={24} color={primary ? c.primaryText : c.textMuted} />
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="heading" style={primary && { color: c.primaryText }}>{title}</Text>
            <Text variant="small" style={primary && { color: c.primaryText }}>{subtitle}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={primary ? c.primaryText : c.textMuted} />
        </Row>
      </Card>
    </Pressable>
  );
}
