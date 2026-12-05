import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';

import { pickImage, reportUser, uploadTaxiShot } from '@/lib/api';
import { formatTime } from '@/lib/i18n';
import { callPolice } from '@/lib/links';
import type { Trip } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors } from '@/theme';

import { Sheet } from './layout';
import { Button, Chips, FieldRow, IconCircle, Input, Muted, T } from './ui';

const SERVICES = ['Uklon', 'Bolt', 'Uber'];

export function TaxiSheet({
  visible,
  onClose,
  trip,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  trip: Trip;
  onSubmit: (v: { service: string; plate: string; car: string; etaMin: number; shotPath: string | null; payNote: string }) => Promise<void>;
}) {
  const { t, err } = useApp();
  const [service, setService] = useState('Uklon');
  const [plate, setPlate] = useState('');
  const [car, setCar] = useState('');
  const [eta, setEta] = useState(5);
  const [shot, setShot] = useState<string | null>(null);
  const [payNote, setPayNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setService(trip.taxi_service ?? 'Uklon');
    setPlate(trip.taxi_plate ?? '');
    setCar(trip.taxi_car ?? '');
    setPayNote(trip.pay_note ?? '');
    setShot(null);
    setError(null);
  }, [visible, trip]);

  async function send() {
    try {
      setBusy(true);
      setError(null);
      const shotPath = shot ? await uploadTaxiShot(trip.id, shot) : trip.taxi_shot_path;
      await onSubmit({ service, plate, car, etaMin: eta, shotPath, payNote });
      onClose();
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  const other = !SERVICES.includes(service);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('taxiTitle')} subtitle={t('taxiSub')}>
      <Chips<string>
        value={other ? '__other' : service}
        onChange={(v) => setService(v === '__other' ? '' : v)}
        options={[...SERVICES.map((s) => ({ value: s, label: s })), { value: '__other', label: t('taxiOther') }]}
      />
      {other ? <Input label={t('taxiOther')} value={service} onChangeText={setService} maxLength={20} /> : null}
      <Input label={t('taxiPlate')} placeholder="АА 6984 ВК" value={plate} onChangeText={setPlate} autoCapitalize="characters" maxLength={16} />
      <Input label={t('taxiCar')} placeholder="Білий Mazda 6" value={car} onChangeText={setCar} maxLength={40} />
      <View style={{ backgroundColor: colors.glass07, borderRadius: 30, padding: 16, gap: 8 }}>
        <Muted size={12}>{t('taxiArrivesIn')}</Muted>
        <Chips<number> value={eta} onChange={setEta} options={[3, 5, 10, 15, 20].map((n) => ({ value: n, label: t('minutesShort', { n }) }))} />
      </View>
      <FieldRow
        icon="image-outline"
        label={t('taxiScreenshotSub')}
        value={shot ? t('taxiScreenshotAdded') : t('taxiScreenshot')}
        bg={colors.glass07}
        onPress={async () => {
          const uri = await pickImage(false);
          if (uri) setShot(uri);
        }}
        right={shot ? <Image source={{ uri: shot }} style={{ width: 36, height: 36, borderRadius: 8 }} /> : undefined}
      />
      <Input label={t('taxiPayNote')} placeholder={t('taxiPayNotePlaceholder')} value={payNote} onChangeText={setPayNote} maxLength={200} />
      {error ? (
        <T size={13} color={colors.red}>
          {error}
        </T>
      ) : null}
      <Button title={t('taxiSend')} onPress={send} loading={busy} disabled={plate.trim().length < 4 || !service.trim()} style={{ marginTop: 4 }} />
    </Sheet>
  );
}

export function DelaySheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (min: number) => Promise<void> }) {
  const { t } = useApp();
  const [busy, setBusy] = useState<number | null>(null);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('delayTitle')} subtitle={t('delaySub')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[10, 20, 30, 60, 120].map((n) => (
          <Button
            key={n}
            variant="glass"
            title={t('delayMinutes', { n })}
            loading={busy === n}
            height={48}
            style={{ flexGrow: 1, minWidth: 96 }}
            onPress={async () => {
              setBusy(n);
              await onPick(n).finally(() => setBusy(null));
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

export function SafetySheet({
  visible,
  onClose,
  shareText,
}: {
  visible: boolean;
  onClose: () => void;
  shareText: string;
}) {
  const { t } = useApp();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('safety')}>
      <Pressable onPress={callPolice} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 6 }}>
        <IconCircle icon="call" color={colors.red} bg={colors.redSoft} />
        <T size={15}>{t('safetyCall')}</T>
      </Pressable>
      <Pressable onPress={() => Share.share({ message: shareText })} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 6 }}>
        <IconCircle icon="share-outline" color={colors.yellow} bg={colors.yellowSoft} />
        <T size={15}>{t('safetyShare')}</T>
      </Pressable>
      <Pressable onPress={() => Linking.openURL('https://kyivcity.gov.ua/')} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 6 }}>
        <IconCircle icon="shield-checkmark-outline" />
        <T size={15} style={{ flex: 1 }}>
          {t('meetShelterUnknown')}
        </T>
      </Pressable>
    </Sheet>
  );
}

const REASONS = ['rude', 'unsafe', 'no_show', 'spam', 'fake', 'other'] as const;

export function ReportSheet({
  visible,
  onClose,
  targetId,
  tripId,
  messageId,
}: {
  visible: boolean;
  onClose: () => void;
  targetId: string;
  tripId?: string | null;
  messageId?: number | null;
}) {
  const { t, err } = useApp();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setReason(null);
      setDetails('');
      setState('idle');
      setError(null);
    }
  }, [visible]);

  return (
    <Sheet visible={visible} onClose={onClose} title={t('reportTitle')} subtitle={t('reportSub')}>
      {state === 'sent' ? (
        <>
          <T size={15} lh={21}>
            {t('reportThanks')}
          </T>
          <Button title={t('done')} onPress={onClose} />
        </>
      ) : (
        <>
          <Chips<(typeof REASONS)[number]> value={reason} onChange={setReason} options={REASONS.map((r) => ({ value: r, label: t(`reason_${r}`) }))} />
          <Input label={t('reportDetails')} value={details} onChangeText={setDetails} multiline maxLength={1000} style={{ minHeight: 60 }} />
          {error ? (
            <T size={13} color={colors.red}>
              {error}
            </T>
          ) : null}
          <Button
            title={t('reportSend')}
            disabled={!reason}
            loading={state === 'busy'}
            onPress={async () => {
              if (!reason) return;
              try {
                setState('busy');
                await reportUser(targetId, reason, details, tripId, messageId);
                setState('sent');
              } catch (e) {
                setError(err(e));
                setState('idle');
              }
            }}
          />
        </>
      )}
    </Sheet>
  );
}

export function tripShareText(
  t: ReturnType<typeof useApp>['t'],
  lang: 'uk' | 'en',
  trip: Trip,
  from: string,
  to: string,
) {
  const taxi = trip.taxi_plate ? `${trip.taxi_car ?? ''} ${trip.taxi_plate} (${trip.taxi_service ?? ''})`.trim() : '—';
  return t('shareTripText', { from, to, time: formatTime(trip.depart_at, lang), taxi });
}
