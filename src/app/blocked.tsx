import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { Card, EmptyState, Screen } from '@/components/layout';
import { Avatar, Button, T } from '@/components/ui';
import { fetchBlocked, unblockUser } from '@/lib/api';
import type { Profile } from '@/lib/types';
import { useApp } from '@/providers/app';

export default function Blocked() {
  const { t, err } = useApp();
  const [items, setItems] = useState<Profile[] | null>(null);

  const load = useCallback(() => {
    fetchBlocked().then(setItems).catch(() => setItems([]));
  }, []);
  useFocusEffect(load);

  return (
    <Screen title={t('blockedUsers')} onBack={() => router.back()} bottomPad={40}>
      {items && items.length === 0 ? <EmptyState icon="ban-outline" title={t('blockedUsers')} text="—" /> : null}
      {items?.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar id={p.id} name={p.name} url={p.avatar_url} />
            <T size={15} style={{ flex: 1 }}>
              {p.name}
            </T>
            <Button
              variant="glass"
              height={40}
              title={t('unblock')}
              onPress={async () => {
                try {
                  await unblockUser(p.id);
                  load();
                } catch (e) {
                  Alert.alert(err(e));
                }
              }}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
