import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, inset, radius } from '@/theme';

import { Glass, IconButton, T } from './ui';

export const photos = {
  bridge: require('../../assets/images/kyiv-bridge.jpg'),
  podil: require('../../assets/images/kyiv-podil.jpg'),
  street: require('../../assets/images/kyiv-street.jpg'),
};

/** Фото Києва на весь екран з затемненням (gA/gB з макета). */
export function Backdrop({ photo = 'bridge', blur = 0, dim = 'gradient' }: { photo?: keyof typeof photos; blur?: number; dim?: 'gradient' | 'flat' | 'room' }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={photos[photo]} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={blur} transition={200} />
      {dim === 'gradient' ? (
        <LinearGradient
          colors={['rgba(20,21,24,0.15)', 'rgba(20,21,24,0.05)', 'rgba(20,21,24,0.6)', 'rgba(20,21,24,0.85)', '#17181B']}
          locations={[0, 0.3, 0.43, 0.69, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : dim === 'room' ? (
        <LinearGradient
          colors={['rgba(20,21,24,0.55)', 'rgba(20,21,24,0.69)', 'rgba(20,21,24,0.55)', 'rgba(23,24,27,0.8)']}
          locations={[0, 0.43, 0.69, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      )}
    </View>
  );
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <T size={size} weight="bold" accessibilityLabel="poDorozi">
      po<T size={size} weight="bold" color={colors.yellow}>D</T>orozi
    </T>
  );
}

/** Екран зі скролом поверх фото: контент у плаваючих картках. */
export function Screen({
  children,
  photo = 'podil',
  title,
  onBack,
  right,
  contentStyle,
  bottomPad = 110,
}: {
  children: ReactNode;
  photo?: keyof typeof photos;
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  bottomPad?: number;
}) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo={photo} blur={12} dim="flat" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ paddingTop: ins.top + 10, paddingBottom: ins.bottom + bottomPad, paddingHorizontal: inset, gap: 8 }, contentStyle]}
        >
          {title || onBack || right ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: onBack ? 4 : 16, marginBottom: 4 }}>
              {onBack ? <IconButton icon="chevron-back" label="Back" onPress={onBack} /> : null}
              {title ? (
                <T size={onBack ? 18 : 26} weight="bold" style={{ flex: 1, letterSpacing: onBack ? 0 : -0.5 }} numberOfLines={1}>
                  {title}
                </T>
              ) : (
                <View style={{ flex: 1 }} />
              )}
              {right}
            </View>
          ) : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function Card({ children, style, stroke, pad = 16, r = radius.card }: { children: ReactNode; style?: StyleProp<ViewStyle>; stroke?: boolean; pad?: number; r?: number }) {
  return (
    <Glass radius={r} stroke={stroke} intensity={40} tint={0.12} style={style}>
      <View style={{ padding: pad }}>{children}</View>
    </Glass>
  );
}

/** Нижня скляна панель-модалка з відступом від країв екрана. */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  action,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="close">
          <BlurView intensity={8} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        </Pressable>
        <View style={{ flex: 1, justifyContent: 'flex-end', padding: inset, paddingBottom: Math.max(ins.bottom, inset) }} pointerEvents="box-none">
          <Glass radius={radius.sheet} intensity={60} tint={0.16} style={{ maxHeight: '88%' }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 8 }} bounces={false}>
              {title ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingTop: 2 }}>
                  <T size={18} weight="bold" style={{ flex: 1 }}>
                    {title}
                  </T>
                  {action ?? (
                    <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="close">
                      <Ionicons name="close" size={22} color={colors.muted} />
                    </Pressable>
                  )}
                </View>
              ) : null}
              {subtitle ? (
                <T size={12} color={colors.muted} style={{ paddingHorizontal: 6, paddingBottom: 6 }}>
                  {subtitle}
                </T>
              ) : null}
              {children}
            </ScrollView>
          </Glass>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Червоний банер тривоги вгорі карти. */
export function AlertPill({ text, right }: { text: string; right?: string }) {
  return (
    <Glass radius={30} intensity={40} tint={0.12} style={{ marginHorizontal: inset }}>
      <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red, shadowColor: colors.red, shadowOpacity: 0.6, shadowRadius: 4 }} />
        <T size={13} style={{ flex: 1 }} numberOfLines={1}>
          {text}
        </T>
        {right ? (
          <T size={13} color={colors.muted} numberOfLines={1}>
            {right}
          </T>
        ) : null}
      </View>
    </Glass>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; text?: string; children?: ReactNode }) {
  return (
    <Card style={{ marginTop: 8 }}>
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.yellowSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={28} color={colors.yellow} />
        </View>
        <T size={18} weight="bold" align="center">
          {title}
        </T>
        {text ? (
          <T size={14} color={colors.muted} align="center" lh={20} style={{ paddingHorizontal: 8 }}>
            {text}
          </T>
        ) : null}
        {children}
      </View>
    </Card>
  );
}
