import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Platform, useColorScheme } from 'react-native';

type Mode = 'system' | 'light' | 'dark';
const key = 'smartlab.appearance';
export const useAppearance = create<{ mode: Mode; choose: (mode: Mode) => void }>((set) => ({
  mode: 'system',
  choose(mode) {
    set({ mode });
    void AsyncStorage.setItem(key, mode).catch(() => {});
  },
}));

export async function loadAppearance() {
  const mode = await AsyncStorage.getItem(key).catch(() => null);
  if (mode === 'dark' || mode === 'light') useAppearance.setState({ mode });
}

export function useScheme() {
  const mode = useAppearance(s => s.mode);
  const system = useColorScheme();
  return mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
}

const palette = {
  light: {
    bg: '#F5F6F8',
    surface: '#FFFFFF',
    surfaceAlt: '#EBEDF1',
    selected: '#FFFFFF',
    border: '#E0E3E8',
    inputBorder: '#7F8794',
    text: '#171B22',
    textMuted: '#56606E',
    primary: '#214EC7',
    primaryText: '#FFFFFF',
    onStatus: '#FFFFFF',
    success: '#10683F',
    successBg: '#E5F4EB',
    danger: '#AC3027',
    dangerBg: '#FBE9E7',
    warning: '#884D00',
    warningBg: '#FFF3DC',
  },
  dark: {
    bg: '#121316',
    surface: '#1A1C20',
    surfaceAlt: '#25282E',
    selected: '#3B404A',
    border: '#30343B',
    inputBorder: '#7C8491',
    text: '#EDEFF2',
    textMuted: '#A2A9B4',
    primary: '#8FB4FF',
    primaryText: '#0B1220',
    onStatus: '#0B1220',
    success: '#4CC27F',
    successBg: '#13291D',
    danger: '#FF978C',
    dangerBg: '#34191A',
    warning: '#F0B450',
    warningBg: '#33270F',
  },
} as const;

export type Colors = { [K in keyof typeof palette.light]: string };

export function useColors(): Colors {
  return palette[useScheme()];
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16 } as const;
export const font = { sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Consolas, monospace' });
