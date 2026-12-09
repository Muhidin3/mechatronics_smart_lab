import { useColorScheme } from 'react-native';

const palette = {
  light: {
    bg: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF0F3',
    border: '#DDE1E6',
    text: '#14181F',
    textMuted: '#5B6573',
    primary: '#1D5FD1',
    primaryText: '#FFFFFF',
    success: '#1E8A4C',
    successBg: '#E5F4EB',
    danger: '#C0362C',
    dangerBg: '#FBE9E7',
    warning: '#A86400',
    warningBg: '#FFF3DC',
  },
  dark: {
    bg: '#0F1217',
    surface: '#181C23',
    surfaceAlt: '#222833',
    border: '#2E3542',
    text: '#EEF1F5',
    textMuted: '#9AA4B2',
    primary: '#5B92F0',
    primaryText: '#0B1220',
    success: '#4CC27F',
    successBg: '#13291D',
    danger: '#F0786E',
    dangerBg: '#34191A',
    warning: '#F0B450',
    warningBg: '#33270F',
  },
} as const;

export type Colors = { [K in keyof typeof palette.light]: string };

export function useColors(): Colors {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 14 } as const;
export const font = { sm: 13, md: 15, lg: 17, xl: 22, xxl: 28 } as const;
