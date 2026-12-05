import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { metersLabel } from '@/lib/geo';
import { formatTime } from '@/lib/i18n';
import { parseClock, pointMeet, pointShelter, pointTitle } from '@/lib/trip-utils';
import type { PickupPoint, TrainInfo } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

import { Sheet } from './layout';
import { Button, Chips, Divider, IconCircle, Input, Muted, T } from './ui';

export function PickupSheet({
  visible,
  onClose,
  points,
  selectedId,
  demand,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  points: PickupPoint[];
  selectedId: string | null;
  demand: Record<string, number>;
  onSelect: (id: string) => void;
}) {
  const { t, lang } = useApp();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pickPoint')} subtitle={t('pickupHint')}>
      {points.map((p, i) => {
        const shelter = pointShelter(p, lang);
        const n = demand[p.id] ?? 0;
        return (
          <View key={p.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: p.id === selectedId }}
              onPress={() => {
                onSelect(p.id);
                onClose();
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6 }}
            >
              <IconCircle icon={p.kind === 'station' ? 'train-outline' : 'location-outline'} />
              <View style={{ flex: 1 }}>
                <T size={15}>{pointTitle(p, lang)}</T>
                <Muted size={12}>
                  {pointMeet(p, lang)}
                  {' · '}
                  {shelter ? t('shelterNear', { distance: metersLabel(shelter.meters, lang) }) : t('shelterUnknown')}
                </Muted>
                {n > 0 ? (
                  <T size={12} color={colors.yellow}>
                    {t('peopleHere', { n })}
                  </T>
                ) : null}
              </View>
              {p.id === selectedId ? <Ionicons name="checkmark" size={20} color={colors.yellow} /> : null}
            </Pressable>
            {i < points.length - 1 ? <Divider /> : null}
          </View>
        );
      })}
    </Sheet>
  );
}

const DELAYS = [0, 10, 30, 60, 120, 240];

export function TrainSheet({
  visible,
  onClose,
  value,
  onSave,
  stationName,
}: {
  visible: boolean;
  onClose: () => void;
  value: TrainInfo | null;
  onSave: (train: TrainInfo | null) => void;
  stationName: string;
}) {
  const { t, lang } = useApp();
  const [no, setNo] = useState('');
  const [route, setRoute] = useState('');
  const [arrival, setArrival] = useState('');
  const [delay, setDelay] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setNo(value?.no ?? '');
    setRoute(value?.route ?? '');
    setArrival(value ? formatTime(value.arrival, lang) : '');
    setDelay(value?.delayMin ?? 0);
    setError(false);
  }, [visible, value, lang]);

  function save() {
    const at = parseClock(arrival);
    if (!no.trim() || !at) return setError(true);
    onSave({ no: no.trim(), route: route.trim(), arrival: at.toISOString(), delayMin: delay });
    onClose();
  }

  const delayOptions = DELAYS.map((d) => ({
    value: d,
    label: d === 0 ? t('trainOnTime') : d < 60 ? `+${d} ${lang === 'uk' ? 'хв' : 'min'}` : `+${d / 60} ${lang === 'uk' ? 'год' : 'h'}`,
  }));

  return (
    <Sheet visible={visible} onClose={onClose} title={t('trainTitle')} subtitle={`${t('trainSub')} · ${stationName}`}>
      <Input label={t('trainNo')} placeholder={t('trainNoPlaceholder')} value={no} onChangeText={setNo} keyboardType="numbers-and-punctuation" maxLength={12} icon="train-outline" />
      <Input label={t('trainRoute')} placeholder={t('trainRoutePlaceholder')} value={route} onChangeText={setRoute} maxLength={60} />
      <Input label={t('trainArrival')} placeholder="23:40" value={arrival} onChangeText={setArrival} keyboardType="numbers-and-punctuation" maxLength={5} />
      <View style={{ backgroundColor: colors.glass07, borderRadius: 30, padding: 16, gap: 8 }}>
        <Muted size={12}>{t('trainDelayLabel')}</Muted>
        <Chips<number> value={delay} onChange={setDelay} options={delayOptions} />
        <Muted size={12} lh={16}>
          {t('trainDelayHint')}
        </Muted>
      </View>
      {error ? (
        <T size={13} color={colors.red}>
          {t('trainNo')} · {t('trainArrival')}
        </T>
      ) : null}
      <Button title={t('save')} onPress={save} style={{ marginTop: 4 }} />
      {value ? (
        <Button
          variant="ghost"
          title={t('removeTrain')}
          height={40}
          onPress={() => {
            onSave(null);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}
