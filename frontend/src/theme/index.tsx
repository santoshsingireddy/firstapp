import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

const lightColors = {
  surface: '#FCFAF8',
  onSurface: '#2D312E',
  surfaceSecondary: '#FFFFFF',
  onSurfaceSecondary: '#2D312E',
  surfaceTertiary: '#F2EBE9',
  onSurfaceTertiary: '#4A4C4A',
  surfaceInverse: '#2D312E',
  onSurfaceInverse: '#FCFAF8',
  brand: '#A8BFA9',
  brandPrimary: '#6D8C72',
  onBrandPrimary: '#FFFFFF',
  brandSecondary: '#E8D7DE',
  onBrandSecondary: '#4A3B42',
  brandTertiary: '#D0CEE3',
  onBrandTertiary: '#3B394A',
  success: '#8A9E88',
  onSuccess: '#FFFFFF',
  warning: '#E3CDA4',
  onWarning: '#4D4026',
  error: '#D49D9B',
  onError: '#FFFFFF',
  info: '#B8C5D6',
  onInfo: '#2C3540',
  border: '#EBE5DF',
  borderStrong: '#D6CDC4',
  divider: '#EBE5DF',
  muted: '#7A7570',
};

const darkColors = {
  surface: '#1C1E1D',
  onSurface: '#F0ECE1',
  surfaceSecondary: '#252826',
  onSurfaceSecondary: '#E3E0D8',
  surfaceTertiary: '#313533',
  onSurfaceTertiary: '#C9C6BE',
  surfaceInverse: '#F0ECE1',
  onSurfaceInverse: '#1C1E1D',
  brand: '#A8BFA9',
  brandPrimary: '#A8BFA9',
  onBrandPrimary: '#1A241C',
  brandSecondary: '#D4A8BA',
  onBrandSecondary: '#2D1922',
  brandTertiary: '#B5B3D4',
  onBrandTertiary: '#1C1B2B',
  success: '#A8BFA9',
  onSuccess: '#1C2B1E',
  warning: '#E3CDA4',
  onWarning: '#362C16',
  error: '#D49D9B',
  onError: '#381E1D',
  info: '#B8C5D6',
  onInfo: '#171E26',
  border: '#363B38',
  borderStrong: '#4D544F',
  divider: '#363B38',
  muted: '#A09A93',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48 } as const;
export const radius = { sm: 8, md: 16, lg: 24, pill: 999 } as const;
export const fonts = {
  display: 'Fraunces',
  displayBold: 'Fraunces',
  body: 'Nunito',
  bodyBold: 'Nunito',
} as const;

export type Colors = typeof lightColors;

type ThemeCtx = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  isDark: boolean;
  colors: Colors;
  fontScale: number;
  setFontScale: (n: number) => void;
};

const Ctx = createContext<ThemeCtx | null>(null);

const THEME_KEY = 'sravsos:settings:theme';
const FONT_KEY = 'sravsos:settings:fontScale';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [fontScale, setFontScaleState] = useState<number>(1);

  useEffect(() => {
    (async () => {
      const m = await AsyncStorage.getItem(THEME_KEY);
      if (m === 'light' || m === 'dark' || m === 'system') setModeState(m);
      const fs = await AsyncStorage.getItem(FONT_KEY);
      if (fs) setFontScaleState(parseFloat(fs) || 1);
    })();
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(THEME_KEY, m);
  };
  const setFontScale = (n: number) => {
    setFontScaleState(n);
    AsyncStorage.setItem(FONT_KEY, String(n));
  };

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const colors = isDark ? darkColors : lightColors;

  const value = useMemo(
    () => ({ mode, setMode, isDark, colors, fontScale, setFontScale }),
    [mode, isDark, fontScale]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTheme must be used within ThemeProvider');
  return c;
}
