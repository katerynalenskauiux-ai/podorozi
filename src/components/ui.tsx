import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  Switch,
  Text,
  type TextProps,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { colorFor, colors, fonts, initials, radius } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ── Текст ───────────────────────────────────────────────
type TProps = TextProps & {
  size?: number;
  weight?: 'regular' | 'medium' | 'bold';
  color?: string;
  align?: 'left' | 'center' | 'right';
  lh?: number;
};
export function T({ size = 15, weight = 'medium', color = colors.text, align, lh, style, ...rest }: TProps) {
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: fonts[weight], fontSize: size, color, textAlign: align, lineHeight: lh },
        style,
      ]}
    />
  );
}

export const Muted = (p: TProps) => <T color={colors.muted} size={13} {...p} />;
export const Overline = (p: TProps) => <T color={colors.muted} size={12} style={{ letterSpacing: 0.4 }} {...p} />;

// ── Скло ────────────────────────────────────────────────
type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  tint?: number;
  stroke?: boolean;
  radius?: number;
};
/** Скляна панель: розмиття фону, легкий градієнт і світлий кант зверху. */
export function Glass({ children, style, intensity = 30, tint = 0.1, stroke = false, radius: r = radius.card }: GlassProps) {
  return (
    <View style={[{ borderRadius: r, overflow: 'hidden' }, style]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[`rgba(255,255,255,${tint * 1.4})`, `rgba(255,255,255,${tint * 0.45})`, `rgba(255,255,255,${tint * 0.8})`]}
        locations={[0.06, 0.46, 0.94]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: r,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: stroke ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)',
            borderTopColor: colors.rimTop,
            borderLeftColor: 'rgba(255,255,255,0.2)',
          },
        ]}
      />
      {children}
    </View>
  );
}

// ── Кнопки ──────────────────────────────────────────────
type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'yellow' | 'glass' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  height?: number;
};
export function Button({ title, onPress, variant = 'yellow', disabled, loading, icon, style, height = 54 }: ButtonProps) {
  const bg =
    variant === 'yellow' ? colors.yellow : variant === 'glass' ? colors.glass16 : variant === 'danger' ? colors.redSoft : 'transparent';
  const fg = variant === 'yellow' ? colors.onYellow : variant === 'danger' ? colors.red : variant === 'ghost' ? colors.muted : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          height,
          borderRadius: height / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: 20,
          opacity: disabled ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          shadowColor: variant === 'yellow' ? colors.yellow : 'transparent',
          shadowOpacity: variant === 'yellow' && !disabled ? 0.28 : 0,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 8 },
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <T weight={variant === 'ghost' ? 'medium' : 'bold'} size={variant === 'ghost' ? 14 : 16} color={fg} numberOfLines={1}>
            {title}
          </T>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  size = 44,
  style,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={style}>
      {({ pressed }) => (
        <Glass radius={size / 2} tint={0.14} stroke style={{ width: size, height: size, transform: [{ scale: pressed ? 0.94 : 1 }] }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={size * 0.42} color={colors.text} />
          </View>
        </Glass>
      )}
    </Pressable>
  );
}

// ── Рядки й поля ────────────────────────────────────────
export function IconCircle({ icon, color = colors.text, bg = colors.glass10, size = 36 }: { icon: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.52} color={color} />
    </View>
  );
}

type RowProps = {
  icon?: IconName;
  label?: string;
  value?: string;
  placeholder?: string;
  onPress?: () => void;
  right?: ReactNode;
  dashed?: boolean;
  style?: StyleProp<ViewStyle>;
  bg?: string;
  accessibilityLabel?: string;
};
/** Поле-рядок як у макеті: іконка в колі, підпис зверху, значення. */
export function FieldRow({ icon, label, value, placeholder, onPress, right, dashed, style, bg = colors.glass09, accessibilityLabel }: RowProps) {
  const body = (
    <View
      style={[
        {
          minHeight: 60,
          borderRadius: radius.field,
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: dashed ? 'rgba(255,255,255,0.05)' : bg,
          borderWidth: dashed ? 1 : 0,
          borderStyle: dashed ? 'dashed' : 'solid',
          borderColor: 'rgba(255,255,255,0.22)',
        },
        style,
      ]}
    >
      {icon ? <IconCircle icon={icon} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        {label ? <Muted size={12}>{label}</Muted> : null}
        {value || placeholder ? (
          <T size={15} numberOfLines={1} color={value ? colors.text : colors.muted}>
            {value || placeholder}
          </T>
        ) : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null)}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {body}
    </Pressable>
  );
}

type InputProps = TextInputProps & { label: string; icon?: IconName; right?: ReactNode; bg?: string };
export function Input({ label, icon, right, bg = colors.glass07, style, ...rest }: InputProps) {
  return (
    <View
      style={{
        minHeight: 60,
        borderRadius: radius.field,
        paddingHorizontal: 16,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: bg,
      }}
    >
      {icon ? <IconCircle icon={icon} /> : null}
      <View style={{ flex: 1 }}>
        <Muted size={12}>{label}</Muted>
        <TextInput
          placeholderTextColor={colors.muted}
          selectionColor={colors.yellow}
          keyboardAppearance="dark"
          {...rest}
          style={[{ fontFamily: fonts.medium, fontSize: 15, color: colors.text, paddingVertical: 2, minHeight: 22 }, style]}
        />
      </View>
      {right}
    </View>
  );
}

export function SwitchRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
  disabled,
  bg,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  bg?: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        paddingHorizontal: bg ? 16 : 0,
        borderRadius: bg ? radius.field : 0,
        backgroundColor: bg,
        opacity: disabled ? 0.45 : 1,
        minHeight: 60,
      }}
    >
      {icon ? <IconCircle icon={icon} /> : null}
      <View style={{ flex: 1 }}>
        <T size={15}>{title}</T>
        {subtitle ? <Muted size={12} lh={16}>{subtitle}</Muted> : null}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.yellow, false: colors.glass16 }}
        thumbColor="#fff"
        ios_backgroundColor={colors.glass16}
      />
    </View>
  );
}

export function Tag({ text, tone = 'yellow' }: { text: string; tone?: 'yellow' | 'gray' | 'red' }) {
  const bg = tone === 'yellow' ? colors.yellowSoft : tone === 'red' ? colors.redSoft : colors.glass10;
  const fg = tone === 'yellow' ? colors.yellow : tone === 'red' ? colors.red : colors.muted;
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
      <T size={12} color={fg} numberOfLines={1}>
        {text}
      </T>
    </View>
  );
}

export function Chips<V extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onChange(o.value);
            }}
            style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.chip, backgroundColor: on ? colors.yellow : 'rgba(255,255,255,0.08)' }}
          >
            <T size={13} color={on ? colors.onYellow : colors.muted}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = (label: string, icon: IconName, next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(next)}
      style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.glass10, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}
    >
      <Ionicons name={icon} size={16} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {btn('−', 'remove', value - 1, value <= min)}
      <T size={16}>{value}</T>
      {btn('+', 'add', value + 1, value >= max)}
    </View>
  );
}

// ── Аватари ─────────────────────────────────────────────
export function Avatar({ id, name, url, size = 36, me, ring = true }: { id: string; name: string; url?: string | null; size?: number; me?: boolean; ring?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: me ? colors.yellow : colorFor(id),
        borderWidth: ring ? 2 : 0,
        borderColor: '#2A2B2F',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <T size={size * 0.34} weight="bold" color={me ? colors.onYellow : colors.text}>
          {initials(name)}
        </T>
      )}
    </View>
  );
}

export function AvatarStack({ people, extra, size = 36 }: { people: { id: string; name: string; url?: string | null; me?: boolean }[]; extra?: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {people.map((p, i) => (
        <View key={p.id + i} style={{ marginLeft: i === 0 ? 0 : -8 }}>
          <Avatar id={p.id} name={p.name} url={p.url} me={p.me} size={size} />
        </View>
      ))}
      {extra && extra > 0 ? (
        <View
          style={{
            marginLeft: -8,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: '#2A2B2F',
            backgroundColor: 'rgba(255,255,255,0.08)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={12} color={colors.muted}>
            +{extra}
          </T>
        </View>
      ) : null}
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          disabled={!onChange}
          accessibilityRole="button"
          accessibilityLabel={`${i} / 5`}
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            onChange?.(i);
          }}
          hitSlop={4}
        >
          <Ionicons name={i <= value ? 'star' : 'star-outline'} size={size} color={i <= value ? colors.yellow : '#4A4C51'} />
        </Pressable>
      ))}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.divider }} />;
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.yellow} />
    </View>
  );
}

export function SeatsBar({ filled, total }: { filled: number; total: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < filled ? colors.yellow : '#2D2E31' }} />
      ))}
    </View>
  );
}
