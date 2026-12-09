import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  Text as RNText,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { font, radius, space, useColors } from '@/theme';

type TextVariant = 'title' | 'heading' | 'body' | 'muted' | 'small';

export function Text({
  variant = 'body',
  style,
  ...rest
}: TextProps & { variant?: TextVariant }) {
  const c = useColors();
  const base = {
    title: { fontSize: font.xxl, fontWeight: '700' as const, color: c.text },
    heading: { fontSize: font.lg, fontWeight: '600' as const, color: c.text },
    body: { fontSize: font.md, color: c.text },
    muted: { fontSize: font.md, color: c.textMuted },
    small: { fontSize: font.sm, color: c.textMuted },
  }[variant];
  return <RNText style={[base, style]} {...rest} />;
}

/** Page container. `scroll` wraps content in a ScrollView. */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['bottom'],
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}) {
  const c = useColors();
  const pad = padded ? { padding: space.lg, gap: space.md } : null;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const colors = {
    primary: { bg: c.primary, fg: c.primaryText, border: c.primary },
    secondary: { bg: c.surface, fg: c.text, border: c.border },
    danger: { bg: c.danger, fg: '#FFFFFF', border: c.danger },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        {
          minHeight: 48,
          paddingHorizontal: space.lg,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <RNText style={{ color: colors.fg, fontSize: font.md, fontWeight: '600' }}>{title}</RNText>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: c.border,
          padding: space.lg,
          gap: space.sm,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

type Tone = 'info' | 'success' | 'danger' | 'warning';

export function Banner({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const c = useColors();
  const t = {
    info: { bg: c.surfaceAlt, fg: c.text },
    success: { bg: c.successBg, fg: c.success },
    danger: { bg: c.dangerBg, fg: c.danger },
    warning: { bg: c.warningBg, fg: c.warning },
  }[tone];
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: radius.md, padding: space.md, gap: space.xs }}>
      <RNText style={{ color: t.fg, fontWeight: '700', fontSize: font.md }}>{title}</RNText>
      {children}
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: Tone }) {
  const c = useColors();
  const t = {
    info: { bg: c.surfaceAlt, fg: c.textMuted },
    success: { bg: c.successBg, fg: c.success },
    danger: { bg: c.dangerBg, fg: c.danger },
    warning: { bg: c.warningBg, fg: c.warning },
  }[tone];
  return (
    <View
      style={{
        backgroundColor: t.bg,
        borderRadius: radius.sm,
        paddingHorizontal: space.sm,
        paddingVertical: 2,
        alignSelf: 'flex-start',
      }}>
      <RNText style={{ color: t.fg, fontSize: font.sm, fontWeight: '600' }}>{label}</RNText>
    </View>
  );
}

export function TextField({ label, error, ...rest }: TextInputProps & { label: string; error?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="small">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        style={{
          minHeight: 48,
          borderWidth: 1,
          borderColor: error ? c.danger : c.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          backgroundColor: c.surface,
          color: c.text,
          fontSize: font.md,
        }}
        {...rest}
      />
      {error ? <RNText style={{ color: c.danger, fontSize: font.sm }}>{error}</RNText> : null}
    </View>
  );
}

/** +/- quantity control. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  const c = useColors();
  const btn = (label: string, next: number, disabled: boolean) => (
    <Pressable
      accessibilityLabel={label === '−' ? 'Decrease' : 'Increase'}
      onPress={() => onChange(next)}
      disabled={disabled}
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}>
      <RNText style={{ color: c.text, fontSize: font.xl }}>{label}</RNText>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {btn('−', value - 1, value <= min)}
      <RNText style={{ color: c.text, fontSize: font.lg, minWidth: 32, textAlign: 'center' }}>{value}</RNText>
      {btn('+', value + 1, value >= max)}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
      <ActivityIndicator color={c.primary} />
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: space.xxl, gap: space.xs }}>
      <Text variant="heading">{title}</Text>
      {hint ? <Text variant="muted" style={{ textAlign: 'center' }}>{hint}</Text> : null}
    </View>
  );
}
