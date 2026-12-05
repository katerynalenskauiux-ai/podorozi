import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertPill } from '@/components/layout';
import { TripMap } from '@/components/TripMap';
import { PickupSheet, TrainSheet } from '@/components/TripSheets';
import { Button, Chips, FieldRow, Glass, Muted, Stepper, SwitchRow, T, Tag } from '@/components/ui';
import { fetchDemand } from '@/lib/api';
import { metersLabel } from '@/lib/geo';
import { useAirAlert, useMyTrips } from '@/lib/hooks';
import { formatTime } from '@/lib/i18n';
import { delayLabel, draftDeparture, pointShelter, pointTitle } from '@/lib/trip-utils';
import { ACTIVE_STATUSES } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, inset, radius } from '@/theme';

export default function Home() {
  const { t, lang, points, draft, setDraft, priv, userId, pointName } = useApp();
  const ins = useSafeAreaInsets();
  const alert = useAirAlert();
  const { items } = useMyTrips(userId);
  const [demand, setDemand] = useState<Record<string, number>>({});
  const [pickOpen, setPickOpen] = useState(false);
  const [trainOpen, setTrainOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchDemand().then(setDemand).catch(() => undefined);
    }, []),
  );

  const active = items.find((i) => ACTIVE_STATUSES.includes(i.trip.status) && (i.me.state === 'joined' || i.me.state === 'arrived'));
  const point = points.find((p) => p.id === draft.pickupId);
  const isStation = point?.kind === 'station';
  const shelter = pointShelter(point, lang);
  const canWomenOnly = priv?.gender === 'f';
  const departAt = draftDeparture(draft);

  const departOptions = [
    { value: 5, label: t('departNow') },
    { value: 15, label: t('departIn', { n: 15 }) },
    { value: 30, label: t('departIn', { n: 30 }) },
    { value: 60, label: t('departIn', { n: 60 }) },
    ...(draft.train ? [{ value: -1, label: t('departAtArrival') }] : []),
  ];

  function find() {
    if (!draft.dest) return setError(t('destRequired'));
    setError(null);
    router.push('/search');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TripMap
        points={points}
        selectedId={draft.pickupId}
        demand={demand}
        dest={draft.dest ? { latitude: draft.dest.lat, longitude: draft.dest.lng } : null}
        destLabel={draft.dest?.label}
        onSelect={(id) => setDraft({ pickupId: id, train: points.find((p) => p.id === id)?.kind === 'station' ? draft.train : null })}
        lang={lang}
        bottomInset={420}
      />

      <View style={{ position: 'absolute', top: ins.top + 8, left: 0, right: 0, gap: 8 }}>
        {alert.known && (alert.active || alert.partial) ? (
          <AlertPill
            text={alert.active ? t('alertActive') : t('alertPartial')}
            right={shelter ? t('shelterNear', { distance: metersLabel(shelter.meters, lang) }) : t('shelterUnknown')}
          />
        ) : null}
        {active ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/trip/[id]', params: { id: active.trip.id } })}
            style={{ marginHorizontal: inset }}
          >
            <Glass radius={30} intensity={40} tint={0.14} stroke>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ flex: 1 }}>
                  <Muted size={12}>{t('yourTrip')}</Muted>
                  <T size={15} numberOfLines={1}>
                    {pointName(active.trip.pickup_id)} → {active.me.dest_label}
                  </T>
                </View>
                <T size={15} color={colors.yellow}>
                  {formatTime(active.trip.depart_at, lang)}
                </T>
                {active.unread > 0 ? <Tag text={String(active.unread)} /> : null}
              </View>
            </Glass>
          </Pressable>
        ) : null}
      </View>

      <View style={{ position: 'absolute', left: inset, right: inset, bottom: Math.max(ins.bottom - 8, 10) + 78 }}>
        <Glass radius={radius.sheet} intensity={45} tint={0.12} stroke style={{ maxHeight: 520 }}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled" bounces={false}>
            <FieldRow
              icon="location-outline"
              label={t('fromLabel')}
              value={pointTitle(point, lang)}
              onPress={() => setPickOpen(true)}
            />
            {isStation ? (
              draft.train ? (
                <FieldRow
                  icon="train-outline"
                  label={draft.train.route || t('trainTitle')}
                  value={t('trainRow', { no: draft.train.no, time: formatTime(draft.train.arrival, lang) })}
                  onPress={() => setTrainOpen(true)}
                  right={<Tag text={draft.train.delayMin > 0 ? delayLabel(draft.train.delayMin, lang) : t('trainOnTime')} tone={draft.train.delayMin > 0 ? 'yellow' : 'gray'} />}
                />
              ) : (
                <FieldRow dashed icon="train-outline" label={t('optional')} value={t('addTrain')} onPress={() => setTrainOpen(true)} />
              )
            ) : null}
            <FieldRow
              icon="home-outline"
              label={t('toLabel')}
              value={draft.dest?.label}
              placeholder={t('toPlaceholder')}
              onPress={() => router.push('/address')}
            />
            <FieldRow
              icon="person-outline"
              label={t('passengers')}
              value={draft.party === 1 ? t('passengersMe') : t('passengersN', { n: draft.party })}
              right={<Stepper value={draft.party} min={1} max={3} onChange={(party) => setDraft({ party })} />}
            />
            <View style={{ backgroundColor: colors.glass09, borderRadius: 30, padding: 16, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Muted size={12}>{t('departure')}</Muted>
                <T size={13} color={colors.yellow}>
                  {formatTime(departAt, lang)}
                </T>
              </View>
              <Chips<number>
                value={draft.departInMin === null ? -1 : draft.departInMin}
                onChange={(v) => setDraft({ departInMin: v === -1 ? null : v })}
                options={departOptions}
              />
            </View>
            {canWomenOnly ? (
              <SwitchRow
                icon="woman-outline"
                title={t('womenOnly')}
                subtitle={t('womenOnlySub')}
                value={draft.womenOnly}
                onChange={(womenOnly) => setDraft({ womenOnly })}
                bg={colors.glass09}
              />
            ) : null}
            {error ? (
              <T size={13} color={colors.red} accessibilityRole="alert" style={{ paddingHorizontal: 6 }}>
                {error}
              </T>
            ) : null}
            <Button title={t('findCompanions')} onPress={find} style={{ marginTop: 4 }} disabled={!!active} />
          </ScrollView>
        </Glass>
      </View>

      <PickupSheet
        visible={pickOpen}
        onClose={() => setPickOpen(false)}
        points={points}
        selectedId={draft.pickupId}
        demand={demand}
        onSelect={(id) => setDraft({ pickupId: id, train: points.find((p) => p.id === id)?.kind === 'station' ? draft.train : null })}
      />
      <TrainSheet
        visible={trainOpen}
        onClose={() => setTrainOpen(false)}
        value={draft.train}
        stationName={pointTitle(point, lang)}
        onSave={(train) => setDraft({ train, departInMin: train ? null : 15 })}
      />
    </View>
  );
}
