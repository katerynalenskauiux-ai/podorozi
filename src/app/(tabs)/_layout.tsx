import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, type IconName, T } from '@/components/ui';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, [IconName, IconName]> = {
  home: ['home-outline', 'home'],
  trips: ['git-pull-request-outline', 'git-pull-request'],
  chats: ['chatbubble-outline', 'chatbubble'],
  profile: ['person-outline', 'person'],
};

function TabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useApp();
  const ins = useSafeAreaInsets();
  const labels: Record<string, string> = {
    home: t('tabHome'),
    trips: t('tabTrips'),
    chats: t('tabChats'),
    profile: t('tabProfile'),
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom - 8, 10), alignItems: 'center' }}>
      <Glass radius={40} intensity={40} tint={0.08} stroke>
        <View style={{ flexDirection: 'row', padding: 6, gap: 2 }} accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const [outline, filled] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={labels[route.name]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
                }}
                style={{
                  width: 76,
                  height: 56,
                  borderRadius: 30,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  backgroundColor: focused ? 'rgba(255,255,255,0.14)' : 'transparent',
                }}
              >
                <Ionicons name={focused ? filled : outline} size={20} color={focused ? colors.yellow : colors.icon} />
                <T size={11} color={focused ? colors.yellow : colors.icon}>
                  {labels[route.name]}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}

export default function TabsLayout() {
  const { session, needsSetup, profile } = useApp();
  if (!session) return <Redirect href="/welcome" />;
  if (profile && needsSetup) return <Redirect href="/setup" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="trips" />
      <Tabs.Screen name="chats" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
