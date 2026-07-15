import React from 'react';
import {
  View,
  Text as RNText,
  TextProps,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Pressable,
  PressableProps,
  StyleProp,
  TextInput,
  TextInputProps,
  ScrollView,
} from 'react-native';
import { fonts, radius, spacing, useTheme } from '../theme';

// ---- Text ----
type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'caption' | 'label';

export function Text({
  variant = 'body',
  style,
  color,
  weight,
  center,
  ...rest
}: TextProps & {
  variant?: TextVariant;
  color?: string;
  weight?: 'regular' | 'semibold' | 'bold';
  center?: boolean;
}) {
  const { colors, fontScale } = useTheme();
  const base: TextStyle = (() => {
    switch (variant) {
      case 'display':
        return { fontFamily: fonts.display, fontSize: 32 * fontScale, lineHeight: 40 * fontScale };
      case 'title':
        return { fontFamily: fonts.display, fontSize: 24 * fontScale, lineHeight: 32 * fontScale };
      case 'heading':
        return { fontFamily: fonts.display, fontSize: 18 * fontScale, lineHeight: 26 * fontScale };
      case 'body':
        return { fontFamily: fonts.body, fontSize: 14 * fontScale, lineHeight: 22 * fontScale };
      case 'caption':
        return { fontFamily: fonts.body, fontSize: 12 * fontScale, lineHeight: 18 * fontScale };
      case 'label':
        return { fontFamily: fonts.body, fontSize: 13 * fontScale, lineHeight: 18 * fontScale };
    }
  })();
  const w: TextStyle =
    weight === 'bold' ? { fontWeight: '700' } : weight === 'semibold' ? { fontWeight: '600' } : {};
  return (
    <RNText
      {...rest}
      style={[base, { color: color ?? colors.onSurface }, center && { textAlign: 'center' }, w, style]}
    />
  );
}

// ---- Card ----
export function Card({
  children,
  style,
  padding = 'lg',
  variant = 'secondary',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: keyof typeof spacing | 'none';
  variant?: 'secondary' | 'tertiary' | 'brand' | 'brandSecondary' | 'brandTertiary';
}) {
  const { colors } = useTheme();
  const bg =
    variant === 'tertiary'
      ? colors.surfaceTertiary
      : variant === 'brand'
      ? colors.brand
      : variant === 'brandSecondary'
      ? colors.brandSecondary
      : variant === 'brandTertiary'
      ? colors.brandTertiary
      : colors.surfaceSecondary;
  const pad = padding === 'none' ? 0 : spacing[padding];
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.md,
          padding: pad,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ---- Button ----
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  style,
  disabled,
  testID,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const bg =
    variant === 'primary'
      ? colors.brandPrimary
      : variant === 'secondary'
      ? colors.surfaceTertiary
      : variant === 'danger'
      ? colors.error
      : 'transparent';
  const fg =
    variant === 'primary'
      ? colors.onBrandPrimary
      : variant === 'secondary'
      ? colors.onSurface
      : variant === 'danger'
      ? colors.onError
      : colors.brandPrimary;

  const paddingV = size === 'sm' ? 8 : size === 'lg' ? 14 : 12;
  const paddingH = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          paddingVertical: paddingV,
          paddingHorizontal: paddingH,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {icon}
      <Text weight="semibold" color={fg} style={{ fontSize: size === 'sm' ? 13 : 15 }}>
        {title}
      </Text>
    </Pressable>
  );
}

// ---- Input ----
export function Input({
  style,
  label,
  ...rest
}: TextInputProps & { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text variant="label" color={colors.onSurfaceTertiary}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        {...rest}
        style={[
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: radius.sm,
            paddingHorizontal: 12,
            paddingVertical: 10,
            color: colors.onSurface,
            fontFamily: fonts.body,
            fontSize: 14,
            minHeight: 42,
          },
          style,
        ]}
      />
    </View>
  );
}

// ---- Chip / Pill ----
export function Chip({
  label,
  active,
  onPress,
  color,
  testID,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  color?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const bg = active ? colors.brandPrimary : color ?? colors.surfaceTertiary;
  const fg = active ? colors.onBrandPrimary : colors.onSurface;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={{
        height: 36,
        paddingHorizontal: 14,
        borderRadius: radius.pill,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        borderWidth: 1,
        borderColor: active ? colors.brandPrimary : colors.border,
      }}
    >
      <Text variant="label" color={fg} weight="semibold">
        {label}
      </Text>
    </Pressable>
  );
}

// ---- ChipRow: horizontal, no wrap, chrome ----
export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ height: 56 }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm, alignItems: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

// ---- ProgressBar ----
export function ProgressBar({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <View style={{ height: 8, backgroundColor: colors.surfaceTertiary, borderRadius: 999, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color ?? colors.brandPrimary }} />
    </View>
  );
}

// ---- Divider ----
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.divider }, style]} />;
}

// ---- IconButton wrapper ----
export function IconButton({
  onPress,
  children,
  style,
  testID,
}: {
  onPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.surfaceTertiary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

// ---- Screen wrapper ----
export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ flex: 1, backgroundColor: colors.surface }, style]}>{children}</View>;
}

// ---- ScreenHeader ----
export function ScreenHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.md,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
      }}
    >
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        {onBack && (
          <Pressable
            onPress={onBack}
            testID="header-back-button"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceTertiary, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18 }}>‹</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text variant="title" weight="semibold">{title}</Text>
          {subtitle ? <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

// ---- Toast (simple, top of screen) ----
type ToastCtx = { show: (msg: string) => void };
const ToastContext = React.createContext<ToastCtx>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = React.useState<string | null>(null);
  const timer = React.useRef<any>(null);
  const { colors } = useTheme();

  const show = React.useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2200);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {msg && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 70,
            left: 0,
            right: 0,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              backgroundColor: colors.surfaceInverse,
              paddingHorizontal: 20,
              paddingVertical: 10,
              borderRadius: radius.pill,
            }}
          >
            <Text color={colors.onSurfaceInverse} weight="semibold">
              {msg}
            </Text>
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return React.useContext(ToastContext);
}

// ---- Modal ----
export function BottomModal({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  if (!visible) return null;
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0,0,0,0.35)',
        justifyContent: 'flex-end',
      }}
    >
      <Pressable style={{ flex: 1 }} onPress={onClose} testID="modal-backdrop" />
      <View
        style={{
          backgroundColor: colors.surfaceSecondary,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          padding: spacing.xl,
          maxHeight: '85%',
        }}
      >
        {title ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }}>
            <Text variant="title" weight="semibold">{title}</Text>
            <Pressable onPress={onClose} testID="modal-close-button" hitSlop={12}>
              <Text style={{ fontSize: 22 }} color={colors.muted}>×</Text>
            </Pressable>
          </View>
        ) : null}
        <ScrollView>{children}</ScrollView>
      </View>
    </View>
  );
}

// ---- Slider (custom simple) ----
export function LikertSlider({
  value,
  onChange,
  min = 1,
  max = 5,
  labels,
  color,
  testID,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  labels?: string[];
  color?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const items: number[] = [];
  for (let i = min; i <= max; i++) items.push(i);
  return (
    <View style={{ flexDirection: 'row', gap: 8 }} testID={testID}>
      {items.map((n, i) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          testID={`${testID}-${n}`}
          style={{
            flex: 1,
            height: 48,
            borderRadius: radius.md,
            backgroundColor: value === n ? color ?? colors.brandPrimary : colors.surfaceTertiary,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: value === n ? color ?? colors.brandPrimary : colors.border,
          }}
        >
          <Text weight="semibold" color={value === n ? '#fff' : colors.onSurface}>
            {labels ? labels[i] : n}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---- Simple bar chart (pure RN) ----
export function BarChart({
  data,
  height = 160,
  color,
  labels,
}: {
  data: number[];
  height?: number;
  color?: string;
  labels?: string[];
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data);
  return (
    <View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        {data.map((v, i) => (
          <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
            <View
              style={{
                height: `${(v / max) * 100}%`,
                backgroundColor: color ?? colors.brandPrimary,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                minHeight: v > 0 ? 4 : 0,
              }}
            />
          </View>
        ))}
      </View>
      {labels && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
          {labels.map((l, i) => (
            <Text key={i} variant="caption" color={colors.muted} style={{ flex: 1, textAlign: 'center' }}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
