import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { Backdrop, Card, Logo } from '@/components/layout';
import { T } from '@/components/ui';
import { isConfigured } from '@/lib/supabase';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

export default function Index() {
  const { ready, session, needsSetup, profile, t } = useApp();

  if (!isConfigured) {
    // Підказка для розробника: без ключів Supabase застосунок не працює
    return (
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: 10, paddingBottom: 40, backgroundColor: colors.bg }}>
        <Backdrop photo="bridge" />
        <Card>
          <Logo />
          <T size={15} color={colors.textSoft} lh={22} style={{ marginTop: 10 }}>
            {t('notConfigured')}
          </T>
        </Card>
      </View>
    );
  }
  if (!ready) return null;
  if (!session) return <Redirect href="/welcome" />;
  if (!profile) return null; // профіль ще завантажується
  if (needsSetup) return <Redirect href="/setup" />;
  return <Redirect href="/home" />;
}
