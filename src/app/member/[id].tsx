import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { ReportSheet } from '@/components/RoomSheets';
import { Avatar, Button, Loading, Muted, T } from '@/components/ui';
import { blockUser, fetchMember } from '@/lib/api';
import { formatDay, plural } from '@/lib/i18n';
import type { Profile } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, inset } from '@/theme';

export default function MemberScreen() {
  const { id, trip } = useLocalSearchParams<{ id: string; trip?: string }>();
  const { t, lang, err } = useApp();
  const [p, setP] = useState<Profile | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    fetchMember(id).then(setP).catch(() => undefined);
  }, [id]);

  if (!p) return <Loading />;
  const rating = p.rating_count > 0 ? (p.rating_sum / p.rating_count).toFixed(1) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, padding: inset, paddingTop: 18, gap: 12 }}>
      <View style={{ alignItems: 'flex-end' }}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Avatar id={p.id} name={p.name} url={p.avatar_url} size={96} ring={false} />
        <T size={22} weight="bold" style={{ marginTop: 6 }}>
          {p.name}
        </T>
        <Muted size={14}>{rating ? `★ ${rating} (${p.rating_count})` : t('noRating')}</Muted>
        <Muted size={13}>{t('memberTrips', { trips: plural(lang, 'trips', p.trips_done), date: formatDay(p.created_at, lang) })}</Muted>
      </View>
      <View style={{ flex: 1 }} />
      <Button variant="glass" icon="flag-outline" title={t('reportMessage')} onPress={() => setReportOpen(true)} />
      <Button
        variant="danger"
        icon="ban-outline"
        title={blocked ? t('blocked') : t('blockUser')}
        disabled={blocked}
        onPress={() =>
          Alert.alert(t('blockUser'), t('blockConfirm', { name: p.name }), [
            { text: t('cancel'), style: 'cancel' },
            {
              text: t('blockUser'),
              style: 'destructive',
              onPress: async () => {
                try {
                  await blockUser(p.id);
                  setBlocked(true);
                } catch (e) {
                  Alert.alert(err(e));
                }
              },
            },
          ])
        }
        style={{ marginBottom: 24 }}
      />
      <ReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} targetId={p.id} tripId={trip ?? null} />
    </View>
  );
}
