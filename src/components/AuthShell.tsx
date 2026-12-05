import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, inset, radius } from '@/theme';

import { Backdrop } from './layout';
import { Glass, IconButton, Muted, T } from './ui';

export function AuthShell({
  title,
  subtitle,
  children,
  showBack = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  showBack?: boolean;
}) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="bridge" blur={6} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: Math.max(ins.bottom, inset), paddingTop: ins.top + 70 }}
          keyboardShouldPersistTaps="handled"
        >
          <Glass radius={radius.sheet} intensity={30} tint={0.1} stroke style={{ marginHorizontal: inset }}>
            <View style={{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 16, gap: 8 }}>
              <T size={26} weight="bold" style={{ letterSpacing: -0.5 }}>
                {title}
              </T>
              {subtitle ? <Muted size={14}>{subtitle}</Muted> : null}
              <View style={{ gap: 12, marginTop: 8 }}>{children}</View>
            </View>
          </Glass>
        </ScrollView>
      </KeyboardAvoidingView>
      {showBack ? (
      <IconButton
        icon="chevron-back"
        label="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        style={{ position: 'absolute', top: ins.top + 10, left: 14 }}
      />
      ) : null}
    </View>
  );
}
