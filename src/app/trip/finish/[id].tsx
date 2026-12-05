import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Card } from '@/components/layout';
import { Avatar, Button, Input, Loading, Muted, Overline, Stars, T } from '@/components/ui';
import { finishTrip, markPaid, myRatings, rateMember } from '@/lib/api';
import { splitFinal } from '@/lib/fare';
import { useTrip } from '@/lib/hooks';
import { activeMembers, memberName, peopleCount } from '@/lib/trip-utils';
import { useApp } from '@/providers/app';
import { colors, inset, radius } from '@/theme';

export default function FinishScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, userId, err, refreshProfile } = useApp();
  const ins = useSafeAreaInsets();
  const { trip, members, reload, loading } = useTrip(id);
  const [fare, setFare] = useState('');
  const [busy, setBusy] = useState(false);
  const [ratings, setRatings] = useState<Record<string, number>>({});

  useEffect(() => {
    if (trip?.status === 'done') myRatings(id).then(setRatings).catch(() => undefined);
  }, [trip?.status, id]);

  if (loading || !trip) return <Loading />;

  const active = activeMembers(members);
  const me = active.find((m) => m.user_id === userId);
  const payerId = trip.organizer_id ?? trip.owner_id;
  const iAmPayer = payerId === userId;
  const fareNum = Number(fare.replace(/\D/g, ''));
  const preview = fareNum > 0 ? splitFinal(fareNum, active.map((m) => m.party)) : [];

  async function confirmFinish() {
    try {
      setBusy(true);
      await finishTrip(id, fareNum);
      await reload();
      await refreshProfile();
    } catch (e) {
      Alert.alert(err(e));
    } finally {
      setBusy(false);
    }
  }

  // ── Ще не завершено: людина, що платила таксі, вводить суму
  if (trip.status !== 'done') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Backdrop photo="bridge" />
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ padding: inset, paddingBottom: ins.bottom + 16 }}>
            <Card r={radius.sheet} pad={20}>
              {iAmPayer ? (
                <View style={{ gap: 10 }}>
                  <T size={24} weight="bold">
                    {t('finishTitle')}
                  </T>
                  <Muted size={14}>{t('finishSub')}</Muted>
                  <Input label={t('finishFare')} value={fare} onChangeText={setFare} keyboardType="number-pad" autoFocus maxLength={6} icon="cash-outline" />
                  {preview.length ? (
                    <Muted size={13}>
                      {t('finishSplit', {
                        list: active.map((m, i) => `${m.user_id === userId ? t('you') : (m.profile?.name ?? '')} ${preview[i]} ₴`).join(', '),
                      })}
                    </Muted>
                  ) : null}
                  <Button title={t('finishConfirm')} onPress={confirmFinish} loading={busy} disabled={!fareNum} />
                  <Button variant="ghost" height={40} title={t('back')} onPress={() => router.back()} />
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <T size={20} weight="bold">
                    {t('roomRiding')}
                  </T>
                  <Muted size={14}>{t('orgHintOther', { name: memberName(members, payerId) })}</Muted>
                  <Button variant="glass" title={t('back')} onPress={() => router.back()} />
                </View>
              )}
            </Card>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ── Завершено: економія, оплата частки, оцінки
  const share = me?.final_share ?? 0;
  const saved = Math.max(0, (me?.solo_est ?? 0) - share);
  const others = active.filter((m) => m.user_id !== userId);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="bridge" blur={4} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: inset, paddingTop: ins.top + 40, paddingBottom: ins.bottom + 16, gap: 8 }}>
        <Card r={radius.sheet} pad={24}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Overline>{t('doneTitle')}</Overline>
            <T size={44} weight="bold" color={colors.yellow} style={{ fontVariant: ['tabular-nums'] }}>
              −{saved} ₴
            </T>
            <Muted size={14}>
              {t('doneSaved')} · {t('doneTogether', { n: peopleCount(members) })}
            </Muted>
          </View>
        </Card>

        {me && !iAmPayer ? (
          <Card>
            <View style={{ gap: 8 }}>
              <T size={17}>{t('donePay', { value: share })}</T>
              <Muted size={13}>
                {t('donePayTo', { name: memberName(members, payerId) })}
                {trip.pay_note ? ` · ${trip.pay_note}` : ''}
              </Muted>
              <Button
                variant={me.paid ? 'glass' : 'yellow'}
                title={me.paid ? t('donePaidDone') : t('donePaid')}
                disabled={me.paid}
                onPress={async () => {
                  await markPaid(id).catch((e) => Alert.alert(err(e)));
                  reload();
                }}
              />
            </View>
          </Card>
        ) : null}

        {others.length ? (
          <Card>
            <T size={15} align="center" style={{ marginBottom: 10 }}>
              {t('doneRate')}
            </T>
            <View style={{ gap: 14 }}>
              {others.map((m) => (
                <View key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar id={m.user_id} name={m.profile?.name ?? ''} url={m.profile?.avatar_url} />
                  <View style={{ flex: 1 }}>
                    <T size={15} numberOfLines={1}>
                      {m.profile?.name}
                    </T>
                    {m.paid ? <Muted size={12}>{t('donePaidDone')}</Muted> : null}
                  </View>
                  <Stars
                    size={24}
                    value={ratings[m.user_id] ?? 0}
                    onChange={async (v) => {
                      setRatings((r) => ({ ...r, [m.user_id]: v }));
                      await rateMember(id, m.user_id, v).catch((e) => Alert.alert(err(e)));
                    }}
                  />
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        <Button title={t('doneNew')} onPress={() => router.replace('/home')} />
      </ScrollView>
    </View>
  );
}
