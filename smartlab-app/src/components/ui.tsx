import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, ReactNode, useState } from 'react';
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
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { font, mono, radius, space, useColors } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type TextVariant = 'title' | 'heading' | 'body' | 'muted' | 'small';

export function Text({ variant = 'body', style, ...rest }: TextProps & { variant?: TextVariant }) {
  const c = useColors();
  const base = {
    title: { fontSize: font.xxl, fontWeight: '600' as const, color: c.text },
    heading: { fontSize: font.lg, fontWeight: '600' as const, color: c.text },
    body: { fontSize: font.md, color: c.text },
    muted: { fontSize: font.md, color: c.textMuted },
    small: { fontSize: font.sm, color: c.textMuted },
  }[variant];
  return <RNText accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined} style={[base, style]} {...rest} />;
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
  const pad = padded
    ? { padding: space.lg, gap: space.lg, width: '100%' as const, maxWidth: 680, alignSelf: 'center' as const }
    : null;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          contentContainerStyle={pad}
          keyboardShouldPersistTaps="handled"
        >
          <Reveal>{children}</Reveal>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }, pad]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Reveal({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)} style={{ gap: space.lg }}>
      {children}
    </Animated.View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'dangerQuiet' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const colors = {
    primary: { bg: c.primary, fg: c.primaryText, border: c.primary },
    secondary: { bg: c.surface, fg: c.text, border: c.border },
    danger: { bg: c.danger, fg: c.onStatus, border: c.danger },
    dangerQuiet: { bg: c.surface, fg: c.danger, border: c.border },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
  }[variant];
  const inactive = disabled || loading;
  const muted = disabled && !loading;
  const background = muted && variant !== 'ghost' ? c.surfaceAlt : colors.bg;
  const foreground = muted ? c.textMuted : colors.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        {
          minHeight: 52,
          flexDirection: 'row',
          gap: space.sm,
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: muted ? background : colors.border,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.975 : 1 }],
          opacity: pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={foreground} /> : null}
          <RNText style={{ color: foreground, textAlign: 'center', fontSize: font.md, fontWeight: '500', flexShrink: 1 }}>{title}</RNText>
        </>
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
          gap: space.md,
        },
        style,
      ]}
    >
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
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: t.bg, borderRadius: radius.md, padding: space.md, gap: space.xs }}>
      <RNText style={{ color: t.fg, fontWeight: '600', fontSize: font.md }}>{title}</RNText>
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
        paddingVertical: space.xs,
        alignSelf: 'flex-start',
      }}
    >
      <RNText style={{ color: t.fg, fontSize: font.sm, fontWeight: '500' }}>{label}</RNText>
    </View>
  );
}

export function TextField({ label, error, secureTextEntry, search, ...rest }: TextInputProps & { label: string; error?: string; search?: boolean }) {
  const c = useColors();
  const [visible, reveal] = useState(false);
  const [focused, focus] = useState(false);
  const border = error || focused ? 2 : 1;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="small" style={{ fontWeight: '500', color: c.text }}>
        {label}
      </Text>
      <View style={{
        flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface,
        borderRadius: radius.md, borderWidth: border,
        borderColor: error ? c.danger : focused ? c.primary : c.inputBorder,
        padding: 2 - border, paddingLeft: (search ? space.md : 0) + 2 - border,
      }}>
        {search && <Ionicons name="search-outline" size={20} color={c.textMuted} />}
        <TextInput
          secureTextEntry={secureTextEntry && !visible}
          accessibilityHint={error}
          autoCapitalize={search ? 'none' : undefined}
          autoCorrect={search ? false : undefined}
          returnKeyType={search ? 'search' : undefined}
          accessibilityLabel={label}
          placeholderTextColor={c.textMuted}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          selectionColor={c.primary}
          style={{
            flex: 1, minWidth: 0, minHeight: rest.multiline ? 144 : 48,
            textAlignVertical: rest.multiline ? 'top' : 'center',
            paddingVertical: space.md,
            paddingHorizontal: space.md,
            color: c.text,
            fontSize: font.md,
          }}
          {...rest}
        />
        {(secureTextEntry || (search && !!rest.value)) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={search ? 'Clear search' : visible ? 'Hide password' : 'Show password'}
            onPress={() => search ? rest.onChangeText?.('') : reveal(!visible)}
            style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={search ? 'close-circle' : visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.textMuted} />
          </Pressable>
        )}
      </View>
      {error ? <RNText accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: font.sm }}>{error}</RNText> : null}
    </View>
  );
}

export function Tag({ code }: { code: string }) {
  const c = useColors();
  return (
    <View style={{
      alignSelf: 'flex-start', borderRadius: 4, borderWidth: 1, borderColor: c.inputBorder,
      backgroundColor: c.surface, paddingHorizontal: space.sm, paddingVertical: 2,
    }}>
      <RNText style={{ color: c.text, fontFamily: mono, fontSize: font.sm }}>{code}</RNText>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange, disabled }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: space.xs }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center',
              borderRadius: radius.sm, backgroundColor: selected ? c.selected : 'transparent',
            }}
          >
            <Text style={{ fontWeight: '500', color: selected ? c.text : c.textMuted }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, selected, onPress, role = 'button' }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'button' | 'radio';
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
      onPress={onPress}
      style={{
        minHeight: 48, justifyContent: 'center', paddingHorizontal: space.lg,
        borderRadius: radius.md, borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
        backgroundColor: selected ? c.surfaceAlt : c.surface,
      }}
    >
      <Text style={{ color: selected ? c.primary : c.text, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

/** +/- quantity control. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  item,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  item: string;
}) {
  const c = useColors();
  const btn = (icon: IconName, label: string, next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={item + ' · ' + value + ' of ' + max}
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      onPress={() => onChange(next)}
      disabled={disabled}
      style={{
        width: 48,
        height: 48,
        backgroundColor: c.surfaceAlt,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Ionicons name={icon} size={20} color={c.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {btn('remove', 'Decrease', value - 1, value <= min)}
      <Animated.View accessibilityLiveRegion="polite" key={value} entering={FadeInDown.duration(160).reduceMotion(ReduceMotion.System)}>
        <RNText style={{ color: c.text, fontWeight: '600', fontSize: font.lg, fontVariant: ['tabular-nums'], minWidth: 32, textAlign: 'center' }}>
          {value}
        </RNText>
      </Animated.View>
      {btn('add', 'Increase', value + 1, value >= max)}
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
      <Text variant="heading" style={{ textAlign: 'center' }}>{title}</Text>
      {hint ? (
        <Text variant="muted" style={{ textAlign: 'center' }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
