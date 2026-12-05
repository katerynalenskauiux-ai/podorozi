import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { onNotificationTap } from '@/lib/notifications';
import { AppProvider, useApp } from '@/providers/app';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Root() {
  const { ready } = useApp();
  const [fontsLoaded] = useFonts({
    'KT-Regular': require('../../assets/fonts/KyivTypeSans-Regular.ttf'),
    'KT-Medium': require('../../assets/fonts/KyivTypeSans-Medium.ttf'),
    'KT-Bold': require('../../assets/fonts/KyivTypeSans-Bold.ttf'),
  });

  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, fontsLoaded]);

  useEffect(() => onNotificationTap((tripId) => router.push({ pathname: '/trip/[id]', params: { id: tripId } })), []);

  if (!ready || !fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/phone" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="auth/email" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="auth/code" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="setup" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="search" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="address" options={{ presentation: 'modal' }} />
        <Stack.Screen name="trip/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="trip/chat/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="trip/finish/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="member/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="blocked" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <AppProvider>
      <Root />
    </AppProvider>
  );
}
