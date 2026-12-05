import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as api from '@/lib/api';
import { metersLabel } from '@/lib/geo';
import { useTrip } from '@/lib/hooks';
import { formatTime } from '@/lib/i18n';
import {
  activeMembers,
  chatOpen,
  memberName,
  peopleCount,
  pointMeet,
  pointShelter,
  pointTitle,
  statusTitleKey,
} from '@/lib/trip-utils';
import { useApp } from '@/providers/app';
import { colors, fonts, inset } from '@/theme';

import { Bubble } from './Chat';
import { Backdrop, Card, EmptyState, Sheet } from './layout';
import { DelaySheet, SafetySheet, TaxiSheet, tripShareText } from './RoomSheets';
import { Avatar, AvatarStack, Button, Divider, Muted, Overline, SeatsBar, T, Tag } from './ui';

export function TripRoom({ tripId, showBack }: { tripId: string; showBack?: boolean }) {
  const { t, lang, userId, points, err } = useApp();
  const ins = useSafeAreaInsets();
  const { trip, members, messages, loading, error, reload } = useTrip(tripId);
  const [draftMsg, setDraftMsg] = useState('');
  const [taxiOpen, setTaxiOpen] = useState(false);
  const [delayOpen, setDelayOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Позначаємо прочитаним, коли кімната відкрита й приходять нові повідомлення
  useEffect(() => {
    if (messages.length) api.markRead(tripId).catch(() => undefined);
  }, [messages.length, tripId]);

  const active = useMemo(() => activeMembers(members), [members]);
  const me = members.find((m) => m.user_id === userId);
  const people = peopleCount(members);
  const point = points.find((p) => p.id === trip?.pickup_id);
  const shelter = pointShelter(point, lang);

  if (loading && !trip) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }
  if (!trip || !me) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: inset, paddingTop: ins.top + 60 }}>
        <Backdrop photo="podil" blur={12} dim="flat" />
        <EmptyState icon="alert-circle-outline" title={t('errorGeneric')} text={error ? err(error) : undefined}>
          <Button title={t('retry')} onPress={reload} />
        </EmptyState>
      </View>
    );
  }

  const isActiveMe = me.state === 'joined' || me.state === 'arrived';
  const isOwner = trip.owner_id === userId;
  const isOrganizer = trip.organizer_id === userId;
  const live = ['open', 'full', 'ordered'].includes(trip.status);
  const organizerName = memberName(members, trip.organizer_id);
  const perPerson = people ? Math.round(trip.est_total / people) : trip.est_total;
  const share = me.final_share ?? me.est_share;
  const saving = Math.max(0, me.solo_est - share);
  const waitMore = Math.max(0, trip.seats_total - people);
  const lastDelay = [...messages].reverse().find((m) => m.kind === 'system' && m.body === 'delay');
  const recentDelay = lastDelay && Date.now() - new Date(lastDelay.created_at).getTime() < 15 * 60_000 ? lastDelay : null;
  const shareText = tripShareText(t, lang, trip, pointTitle(point, lang), me.dest_label);

  async function run(fn: () => Promise<void>) {
    try {
      setBusy(true);
      await fn();
      await reload();
    } catch (e) {
      Alert.alert(err(e));
    } finally {
      setBusy(false);
    }
  }

  async function send(text: string) {
    const body = text.trim();
    if (!body || !userId) return;
    setDraftMsg('');
    try {
      await api.sendMessage(trip!.id, userId, body);
    } catch (e) {
      setDraftMsg(body);
      Alert.alert(err(e));
    }
  }

  function leave() {
    Alert.alert(t('leaveTrip'), t('leaveConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('leaveTrip'),
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await api.leaveTrip(trip!.id);
            router.replace('/home');
          }),
      },
    ]);
  }

  function cancelAll() {
    Alert.alert(t('cancelTrip'), t('cancelConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('cancelTrip'), style: 'destructive', onPress: () => run(() => api.cancelTrip(trip!.id)) },
    ]);
  }

  function menu() {
    const options: { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' }[] = [
      { text: t('safety'), onPress: () => setSafetyOpen(true) },
      { text: t('members'), onPress: () => setMembersOpen(true) },
    ];
    if (isOwner && live) options.push({ text: t('cancelTrip'), style: 'destructive', onPress: cancelAll });
    options.push({ text: t('close'), style: 'cancel' });
    Alert.alert(pointTitle(point, lang), undefined, options);
  }

  // Головна дія залежить від стану поїздки і ролі
  let main: { title: string; onPress: () => void; variant?: 'yellow' | 'glass' } | null = null;
  let secondary: { title: string; onPress: () => void } | null = null;
  if (trip.status === 'cancelled') {
    main = { title: t('newTrip'), onPress: () => router.replace('/home') };
  } else if (trip.status === 'done') {
    main = { title: t('settleUp'), onPress: () => router.push({ pathname: '/trip/finish/[id]', params: { id: trip.id } }) };
  } else if (trip.status === 'riding') {
    if (isOrganizer || (isOwner && !trip.organizer_id)) main = { title: t('finishRide'), onPress: () => router.push({ pathname: '/trip/finish/[id]', params: { id: trip.id } }) };
  } else if (isActiveMe) {
    if (!trip.organizer_id) {
      main = { title: t('iWillOrder'), onPress: () => run(() => api.claimOrganizer(trip.id)) };
    } else if (isOrganizer && trip.status !== 'ordered') {
      main = { title: t('iOrdered'), onPress: () => setTaxiOpen(true) };
      secondary = { title: t('cantOrder'), onPress: () => run(() => api.releaseOrganizer(trip.id)) };
    } else if (isOrganizer) {
      main = { title: t('weAreInTaxi'), onPress: () => run(() => api.startRide(trip.id)) };
      secondary = { title: t('taxiTitle'), onPress: () => setTaxiOpen(true) };
    } else if (me.state !== 'arrived') {
      main = { title: t('imHere'), onPress: () => run(() => api.setArrived(trip.id)) };
    } else {
      main = { title: t('imHereDone'), onPress: () => undefined, variant: 'glass' };
    }
  }

  const orgHint = !live
    ? ''
    : isOrganizer
      ? t('orgHintMine')
      : trip.organizer_id
        ? t('orgHintOther', { name: organizerName })
        : t('orgHintNone');

  const preview = messages.slice(-4);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="podil" dim="room" />
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 6, paddingBottom: ins.bottom + 110, paddingHorizontal: inset, gap: 8 }} keyboardShouldPersistTaps="handled">
        {/* Жива картка поїздки */}
        <View style={{ borderRadius: 46, backgroundColor: '#000', paddingHorizontal: 24, paddingVertical: 18, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {showBack ? (
              <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
            ) : null}
            {recentDelay ? (
              <View style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Ionicons name="train-outline" size={22} color={colors.yellow} />
                <View style={{ flex: 1 }}>
                  <T size={15}>{t('trainDelayed')}</T>
                  <Muted size={13}>{t('departureMoved', { time: formatTime(trip.depart_at, lang) })}</Muted>
                </View>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <T size={17}>{t(statusTitleKey(trip, people))}</T>
                <Muted size={13} numberOfLines={1}>
                  {pointTitle(point, lang)} → {me.dest_label}
                </Muted>
              </View>
            )}
            <View style={{ alignItems: 'flex-end' }}>
              <T size={17} color={colors.yellow}>
                {formatTime(trip.depart_at, lang)}
              </T>
              <Muted size={13}>{t('depart')}</Muted>
            </View>
            <Pressable onPress={menu} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('safety')}>
              <Ionicons name="ellipsis-horizontal-circle-outline" size={24} color={colors.text} />
            </Pressable>
          </View>
          <SeatsBar filled={people} total={trip.seats_total} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Muted size={12}>{t('seatsOf', { n: people, total: trip.seats_total })}</Muted>
            <Muted size={12}>{t('perPerson', { value: perPerson })}</Muted>
          </View>
        </View>

        {/* Учасники, частка й економія */}
        <Card stroke>
          <Pressable onPress={() => setMembersOpen(true)} accessibilityRole="button" accessibilityLabel={t('members')} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <AvatarStack
              people={[me, ...active.filter((m) => m.user_id !== userId)].map((m) => ({
                id: m.user_id,
                name: m.user_id === userId ? t('you') : (m.profile?.name ?? ''),
                url: m.profile?.avatar_url,
                me: m.user_id === userId,
              }))}
              extra={live ? waitMore : 0}
            />
            <View style={{ marginLeft: 'auto' }}>
              {live ? <Tag text={waitMore > 0 ? t('waitMore', { n: waitMore }) : t('allHere')} /> : null}
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <View style={{ flex: 1, backgroundColor: colors.glass16, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 20 }}>
              <Muted size={12}>{t('yourShare')}</Muted>
              <T size={20}>{me.final_share !== null ? t('currency', { value: share }) : t('approx', { value: share })}</T>
            </View>
            <View style={{ flex: 1, backgroundColor: colors.glass16, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 20 }}>
              <Muted size={12}>{t('saving')}</Muted>
              <T size={20} color={colors.yellow}>
                −{t('currency', { value: saving })}
              </T>
            </View>
          </View>
        </Card>

        {/* Таксі */}
        {trip.taxi_plate ? (
          <Card stroke>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.yellowSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="car-outline" size={20} color={colors.yellow} />
              </View>
              <View style={{ flex: 1 }}>
                <Muted size={12}>{t('taxiCardTitle', { service: trip.taxi_service ?? '' })}</Muted>
                <T size={17}>{trip.taxi_car || '—'}</T>
              </View>
              <View style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, backgroundColor: colors.text, borderLeftWidth: 4, borderLeftColor: '#2F5BD3' }}>
                <T size={14} weight="bold" color={colors.onYellow} style={{ letterSpacing: 0.5, fontFamily: fonts.bold }}>
                  {trip.taxi_plate}
                </T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              {trip.taxi_eta ? <Muted size={13}>{t('taxiEta', { time: formatTime(trip.taxi_eta, lang) })}</Muted> : <View />}
              {trip.taxi_shot_path ? (
                <Pressable
                  onPress={async () => setShotUrl(await api.taxiShotUrl(trip.taxi_shot_path!))}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <T size={13} color={colors.yellow}>
                    {t('taxiShot')}
                  </T>
                </Pressable>
              ) : null}
            </View>
            {trip.pay_note ? (
              <T size={13} color={colors.textSoft} style={{ marginTop: 8 }} selectable>
                {t('payNote', { note: trip.pay_note })}
              </T>
            ) : null}
          </Card>
        ) : null}

        {/* Точка зустрічі */}
        <Card r={46}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.yellow, marginLeft: 4 }} />
            <View style={{ flex: 1 }}>
              <T size={15}>{t('meetAt', { place: pointMeet(point, lang) })}</T>
              <Muted size={13}>
                {shelter
                  ? t('meetShelter', { place: `${shelter.name}, ${metersLabel(shelter.meters, lang)}` })
                  : t('meetShelterUnknown')}
              </Muted>
            </View>
          </View>
        </Card>

        {/* Чат */}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Overline>{t('chatTitle')}</Overline>
            <Pressable onPress={() => router.push({ pathname: '/trip/chat/[id]', params: { id: trip.id } })} hitSlop={8} accessibilityRole="button">
              <T size={12} color={colors.yellow}>
                {t('chatAll')}
              </T>
            </Pressable>
          </View>
          <View style={{ gap: 6, marginTop: 10 }}>
            {preview.map((m) => (
              <Bubble key={m.id} msg={m} members={members} compact />
            ))}
          </View>
          {chatOpen(trip) && isActiveMe ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TextInput
                value={draftMsg}
                onChangeText={setDraftMsg}
                placeholder={t('chatPlaceholder')}
                placeholderTextColor={colors.muted}
                keyboardAppearance="dark"
                returnKeyType="send"
                onSubmitEditing={() => send(draftMsg)}
                maxLength={1000}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderWidth: 1,
                  borderColor: colors.stroke,
                  borderRadius: 24,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  fontFamily: fonts.medium,
                  fontSize: 14,
                  color: colors.text,
                }}
              />
              <Pressable
                onPress={() => send(draftMsg)}
                accessibilityRole="button"
                accessibilityLabel="send"
                style={{ width: 44, borderRadius: 22, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="arrow-up" size={20} color={colors.onYellow} />
              </Pressable>
            </View>
          ) : (
            <Muted size={12} style={{ marginTop: 8 }}>
              {t('chatClosed')}
            </Muted>
          )}
        </Card>

        {orgHint ? (
          <Muted size={12} lh={17} align="center" style={{ paddingHorizontal: 16, paddingTop: 4 }}>
            {orgHint}
          </Muted>
        ) : null}
        {main ? <Button title={main.title} onPress={main.onPress} loading={busy} variant={main.variant} /> : null}
        {secondary ? <Button variant="ghost" height={40} title={secondary.title} onPress={secondary.onPress} /> : null}
        {live && isActiveMe ? <Button variant="glass" icon="train-outline" title={t('reportDelay')} onPress={() => setDelayOpen(true)} /> : null}
        {live && isActiveMe ? <Button variant="glass" title={t('leaveTrip')} onPress={leave} /> : null}
      </ScrollView>

      <TaxiSheet
        visible={taxiOpen}
        onClose={() => setTaxiOpen(false)}
        trip={trip}
        onSubmit={async (v) => {
          await api.setTaxi({ tripId: trip.id, ...v });
          await reload();
        }}
      />
      <DelaySheet
        visible={delayOpen}
        onClose={() => setDelayOpen(false)}
        onPick={async (n) => {
          await api.reportDelay(trip.id, n).catch((e) => Alert.alert(err(e)));
          await reload();
        }}
      />
      <SafetySheet visible={safetyOpen} onClose={() => setSafetyOpen(false)} shareText={shareText} />
      <MembersSheet
        visible={membersOpen}
        onClose={() => setMembersOpen(false)}
        tripId={trip.id}
        members={active}
        ownerId={trip.owner_id}
        organizerId={trip.organizer_id}
        canRemove={isOwner && live}
        onChanged={reload}
      />
      <Modal visible={!!shotUrl} transparent animationType="fade" onRequestClose={() => setShotUrl(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', padding: 20, paddingVertical: 60 }} onPress={() => setShotUrl(null)}>
          {shotUrl ? <Image source={{ uri: shotUrl }} style={{ flex: 1, borderRadius: 20 }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function MembersSheet({
  visible,
  onClose,
  tripId,
  members,
  ownerId,
  organizerId,
  canRemove,
  onChanged,
}: {
  visible: boolean;
  onClose: () => void;
  tripId: string;
  members: ReturnType<typeof activeMembers>;
  ownerId: string | null;
  organizerId: string | null;
  canRemove: boolean;
  onChanged: () => void;
}) {
  const { t, userId, err } = useApp();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('members')}>
      {members.map((m, i) => {
        const name = m.profile?.name ?? '';
        const rating = m.profile && m.profile.rating_count > 0 ? (m.profile.rating_sum / m.profile.rating_count).toFixed(1) : null;
        return (
          <View key={m.user_id}>
            <Pressable
              disabled={m.user_id === userId}
              onPress={() => {
                onClose();
                router.push({ pathname: '/member/[id]', params: { id: m.user_id, trip: tripId } });
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6 }}
              accessibilityRole="button"
            >
              <Avatar id={m.user_id} name={name} url={m.profile?.avatar_url} me={m.user_id === userId} />
              <View style={{ flex: 1 }}>
                <T size={15}>
                  {m.user_id === userId ? t('you') : name}
                  {m.party > 1 ? ` +${m.party - 1}` : ''}
                </T>
                <Muted size={12} numberOfLines={1}>
                  {[rating ? `★ ${rating}` : null, m.dest_label, m.user_id === organizerId ? t('organizer') : null, m.user_id === ownerId ? t('owner') : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Muted>
              </View>
              {m.state === 'arrived' ? <Tag text={t('arrivedTag')} tone="gray" /> : null}
              {canRemove && m.user_id !== userId ? (
                <Pressable
                  hitSlop={8}
                  accessibilityLabel={t('removeMember')}
                  onPress={() =>
                    Alert.alert(t('removeMember'), t('removeConfirm', { name }), [
                      { text: t('cancel'), style: 'cancel' },
                      {
                        text: t('removeMember'),
                        style: 'destructive',
                        onPress: async () => {
                          try {
                            await api.removeMember(tripId, m.user_id);
                            onChanged();
                          } catch (e) {
                            Alert.alert(err(e));
                          }
                        },
                      },
                    ])
                  }
                >
                  <Ionicons name="person-remove-outline" size={20} color={colors.muted} />
                </Pressable>
              ) : null}
            </Pressable>
            {i < members.length - 1 ? <Divider /> : null}
          </View>
        );
      })}
    </Sheet>
  );
}

