import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Card } from '@/components/layout';
import { AvatarStack, Button, Glass, IconButton, Muted, T, Tag } from '@/components/ui';
import { createTrip, findTrips, joinTrip } from '@/lib/api';
import { formatTime, plural } from '@/lib/i18n';
import { draftDeparture, pointTitle } from '@/lib/trip-utils';
import type { MatchRow } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, inset } from '@/theme';

export default function Search() {
  const { t, lang, draft, points, err } = useApp();
  const ins = useSafeAreaInsets();
  const [rows, setRows] = useState<MatchRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const spin = useRef(new Animated.Value(0)).current;
  const point = points.find((p) => p.id === draft.pickupId);

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const search = useCallback(async () => {
    if (!draft.pickupId || !draft.dest) return router.back();
    setRows(null);
    const started = Date.now();
    try {
      const res = await findTrips(draft.pickupId, draft.dest, draftDeparture(draft), draft.party);
      // Даємо побачити, що пошук відбувся, навіть якщо сервер відповів миттєво
      const wait = Math.max(0, 1200 - (Date.now() - started));
      setTimeout(() => setRows(res), wait);
    } catch (e) {
      Alert.alert(err(e));
      setRows([]);
    }
  }, [draft, err]);

  // Шукаємо один раз при відкритті; повторно лише після помилки приєднання
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    search();
  }, [search]);

  async function join(row: MatchRow) {
    if (!draft.dest) return;
    Alert.alert(t('joinConfirmTitle'), t('joinConfirm', { share: row.my_share, solo: row.solo_est }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('join'),
        onPress: async () => {
          try {
            setBusy(row.trip_id);
            await joinTrip(row.trip_id, draft.party, draft.dest!);
            router.replace({ pathname: '/trip/[id]', params: { id: row.trip_id } });
          } catch (e) {
            Alert.alert(err(e));
            search();
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  async function createOwn() {
    if (!draft.pickupId || !draft.dest) return;
    try {
      setBusy('new');
      const id = await createTrip({
        pickupId: draft.pickupId,
        departAt: draftDeparture(draft),
        party: draft.party,
        dest: draft.dest,
        trainNo: draft.train?.no,
        trainRoute: draft.train?.route,
        trainDelay: draft.train?.delayMin ?? 0,
        womenOnly: draft.womenOnly,
      });
      router.replace({ pathname: '/trip/[id]', params: { id } });
    } catch (e) {
      Alert.alert(err(e));
    } finally {
      setBusy(null);
    }
  }

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Backdrop photo="podil" blur={14} dim="flat" />
      {rows === null ? (
        <View style={{ flex: 1, justifyContent: 'flex-end', padding: inset, paddingBottom: ins.bottom + 40 }}>
          <Card r={46} pad={30}>
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Animated.View style={{ transform: [{ rotate }] }}>
                <Ionicons name="sync" size={64} color={colors.yellow} />
              </Animated.View>
              <T size={26} weight="bold" align="center" style={{ letterSpacing: -0.5 }}>
                {t('searching')}
              </T>
              <Muted size={14} align="center" style={{ width: 270 }}>
                {draft.train ? t('searchingTrain', { no: draft.train.no }) : t('searchingPoint', { point: pointTitle(point, lang) })}
              </Muted>
            </View>
          </Card>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingTop: ins.top + 64, paddingBottom: ins.bottom + 30, paddingHorizontal: inset, gap: 8 }}>
          <Glass radius={30} intensity={40} tint={0.1}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 2 }}>
              <T size={15}>{rows.length ? t('foundN', { trips: plural(lang, 'trips', rows.length) }) : t('nothingFound')}</T>
              <Muted size={13}>{rows.length ? (draft.womenOnly ? t('foundSubWomen') : t('foundSub')) : t('nothingFoundSub')}</Muted>
            </View>
          </Glass>

          {rows.map((r, i) => (
            <Pressable key={r.trip_id} onPress={() => join(r)} disabled={!!busy} accessibilityRole="button" accessibilityLabel={`${r.lead_label ?? ''} ${t('approx', { value: r.my_share })}`}>
              {({ pressed }) => (
                <Glass radius={30} intensity={40} tint={0.1} style={{ transform: [{ scale: pressed ? 0.985 : 1 }] }}>
                  <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <T size={17} numberOfLines={1}>
                          {r.lead_label ?? pointTitle(point, lang)}
                        </T>
                        <Muted size={13}>
                          {t('departDetour', { time: formatTime(r.depart_at, lang), detour: r.detour_min })}
                          {r.train_no ? ` · № ${r.train_no}` : ''}
                        </Muted>
                      </View>
                      {i === 0 ? <Tag text={t('bestMatch')} /> : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <AvatarStack
                        people={r.avatars.slice(0, 3).map((a, k) => ({ id: `${r.trip_id}-${k}-${a.name}`, name: a.name, url: a.avatar_url }))}
                        extra={r.seats_left}
                      />
                      {busy === r.trip_id ? (
                        <ActivityIndicator color={colors.yellow} />
                      ) : (
                        <View style={{ alignItems: 'flex-end' }}>
                          <T size={20} weight="bold">
                            {t('approx', { value: r.my_share })}
                          </T>
                          <Muted size={12}>{t('seatsLeft', { n: r.seats_left })}</Muted>
                        </View>
                      )}
                    </View>
                  </View>
                </Glass>
              )}
            </Pressable>
          ))}

          <Card>
            <View style={{ gap: 10 }}>
              <T size={16}>{t('createOwn')}</T>
              <Muted size={13}>{t('createOwnSub')}</Muted>
              <Button title={t('createOwn')} variant={rows.length ? 'glass' : 'yellow'} onPress={createOwn} loading={busy === 'new'} />
            </View>
          </Card>
        </ScrollView>
      )}
      <IconButton icon="chevron-back" label={t('back')} onPress={() => router.back()} style={{ position: 'absolute', top: ins.top + 10, left: 14 }} />
    </View>
  );
}
