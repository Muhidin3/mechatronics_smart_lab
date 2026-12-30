import { useColors } from '@/theme';

export function useTabBarStyle() {
  const c = useColors();
  return {
    labelVisibilityMode: 'labeled' as const,
    disableTransparentOnScrollEdge: true,
    backgroundColor: c.surface,
    indicatorColor: c.surfaceAlt,
    tintColor: c.primary,
    iconColor: { default: c.textMuted, selected: c.primary },
    labelStyle: { default: { color: c.textMuted }, selected: { color: c.primary } },
  };
}
