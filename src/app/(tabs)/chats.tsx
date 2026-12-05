import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Card, EmptyState, Screen } from '@/components/layout';
import { AvatarStack, IconCircle, Loading, Muted, Overline, T } from '@/components/ui';
import { useMyTrips } from '@/lib/hooks';
import { formatDay, formatTime } from '@/lib/i18n';
import { writeSupport } from '@/lib/links';
import { activeMembers, chatOpen, statusTitleKey, systemText } from '@/lib/trip-utils';
import { ACTIVE_STATUSES } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

export default function Chats() {
  const { t, lang, userId, pointName } = useApp();
  const { items, loading } = useMyTrips(userId);
  if (loading && items.length === 0) return <Loading />;

  const mine = (i: (typeof items)[number]) => i.me.state === 'joined' || i.me.state === 'arrived';
  const current = items.filter((i) => mine(i) && (ACTIVE_STATUSES.includes(i.trip.status) || chatOpen(i.trip)));
  const past = items.filter((i) => !current.includes(i));

  return (
    <Screen title={t('chatsTitle')}>
      {current.map((i) => {
        const others = activeMembers(i.others);
        const last = i.last;
        const lastText = last
          ? last.kind === 'system'
            ? `poDorozi: ${systemText(last, lang, t)}`
            : `${last.user_id === userId ? t('you') : (i.others.find((o) => o.user_id === last.user_id)?.profile?.name ?? '')}: ${last.body}`
          : '';
        return (
          <Pressable key={i.trip.id} onPress={() => router.push({ pathname: '/trip/chat/[id]', params: { id: i.trip.id } })} accessibilityRole="button">
            <Card stroke>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <AvatarStack people={others.slice(0, 2).map((o) => ({ id: o.user_id, name: o.profile?.name ?? '', url: o.profile?.avatar_url }))} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                      {pointName(i.trip.pickup_id)} → {i.me.dest_label}
                    </T>
                    {last ? <Muted size={12}>{formatTime(last.created_at, lang)}</Muted> : null}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 3 }}>
                    <Muted size={13} numberOfLines={1} style={{ flex: 1 }}>
                      {lastText}
                    </Muted>
                    {i.unread > 0 ? (
                      <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' }}>
                        <T size={12} weight="bold" color={colors.onYellow}>
                          {i.unread}
                        </T>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            </Card>
          </Pressable>
        );
      })}

      {current.length === 0 ? <EmptyState icon="chatbubbles-outline" title={t('chatsEmpty')} /> : null}

      <Pressable onPress={() => writeSupport(userId)} accessibilityRole="button">
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconCircle icon="chatbubble-ellipses-outline" color={colors.yellow} bg={colors.yellowSoft} />
            <View style={{ flex: 1 }}>
              <T size={15}>{t('support')}</T>
              <Muted size={13}>{t('supportSub')}</Muted>
            </View>
          </View>
        </Card>
      </Pressable>

      {past.length ? <Overline style={{ paddingHorizontal: 16, paddingTop: 14 }}>{t('pastTrips')}</Overline> : null}
      {past.map((i) => {
        const saved = i.trip.status === 'done' && i.me.final_share !== null ? Math.max(0, i.me.solo_est - i.me.final_share) : null;
        const status = saved !== null ? t('tripSaved', { value: saved }) : i.trip.status === 'cancelled' ? t('tripCancelledShort') : mine(i) ? t(statusTitleKey(i.trip, 1)) : t('sys_left', { name: t('you') });
        return (
          <Pressable key={i.trip.id} onPress={() => router.push({ pathname: '/trip/[id]', params: { id: i.trip.id } })} accessibilityRole="button">
            <Card style={{ opacity: 0.8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <IconCircle icon="chatbubble-outline" />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T size={15} numberOfLines={1} style={{ flex: 1 }}>
                      {pointName(i.trip.pickup_id)} → {i.me.dest_label}
                    </T>
                    <Muted size={12}>{formatDay(i.trip.depart_at, lang)}</Muted>
                  </View>
                  <Muted size={13}>{status}</Muted>
                </View>
              </View>
            </Card>
          </Pressable>
        );
      })}
      <Muted size={12} lh={17} style={{ padding: 16 }}>
        {t('chatsNote')}
      </Muted>
    </Screen>
  );
}
