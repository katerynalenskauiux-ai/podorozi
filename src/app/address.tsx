import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Divider, Glass, IconButton, IconCircle, Input, Muted, T } from '@/components/ui';
import { inKyivArea, KYIV_CENTER } from '@/lib/geo';
import { labelFor, searchAddress } from '@/lib/places';
import type { Destination } from '@/lib/types';
import { useApp } from '@/providers/app';
import { colors, inset, radius } from '@/theme';

export default function AddressScreen() {
  const { t, draft, setDraft } = useApp();
  const ins = useSafeAreaInsets();
  const [query, setQuery] = useState(draft.dest?.label ?? '');
  const [results, setResults] = useState<Destination[]>([]);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [mapMode, setMapMode] = useState(false);
  const [picked, setPicked] = useState<Destination | null>(null);
  const region = useRef<Region>({
    latitude: draft.dest?.lat ?? KYIV_CENTER.latitude,
    longitude: draft.dest?.lng ?? KYIV_CENTER.longitude,
    latitudeDelta: 0.06,
    longitudeDelta: 0.06,
  });

  // Пошук з невеликою паузою після введення
  useEffect(() => {
    if (mapMode) return;
    const q = query.trim();
    if (q.length < 3 || q === draft.dest?.label) {
      setResults([]);
      setNotFound(false);
      return;
    }
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await searchAddress(q);
        setResults(r);
        setNotFound(r.length === 0);
      } catch {
        setResults([]);
        setNotFound(true);
      } finally {
        setSearching(false);
      }
    }, 450);
    return () => clearTimeout(id);
  }, [query, mapMode, draft.dest?.label]);

  function choose(d: Destination) {
    setPicked(d);
    setMapMode(false);
    setResults([]);
    Keyboard.dismiss();
  }

  async function confirmMap() {
    const c = region.current;
    if (!inKyivArea(c)) return setNotFound(true);
    const label = (await labelFor(c)) ?? `${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)}`;
    choose({ label, lat: c.latitude, lng: c.longitude });
  }

  function done() {
    if (!picked) return;
    setDraft({ dest: { ...picked, label: picked.label.trim().slice(0, 80) || picked.label } });
    router.back();
  }

  if (mapMode) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={region.current}
          onRegionChangeComplete={(r) => {
            region.current = r;
          }}
          userInterfaceStyle="dark"
          showsUserLocation
          showsPointsOfInterest={false}
        />
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="location" size={42} color={colors.yellow} style={{ marginTop: -42 }} />
        </View>
        <IconButton icon="chevron-back" label={t('back')} onPress={() => setMapMode(false)} style={{ position: 'absolute', top: ins.top + 10, left: 14 }} />
        <View style={{ position: 'absolute', left: inset, right: inset, bottom: Math.max(ins.bottom, inset) }}>
          <Glass radius={radius.sheet} intensity={45} tint={0.12} stroke>
            <View style={{ padding: 16, gap: 10 }}>
              <Muted size={13} align="center">
                {t('addressMapHint')}
              </Muted>
              {notFound ? (
                <T size={13} color={colors.red} align="center">
                  {t('addressNotFound')}
                </T>
              ) : null}
              <Button title={t('addressUseThis')} onPress={confirmMap} />
            </View>
          </Glass>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: 16, paddingHorizontal: inset, paddingBottom: ins.bottom + 10, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 }}>
        <T size={22} weight="bold">
          {t('addressTitle')}
        </T>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
          <Ionicons name="close" size={24} color={colors.muted} />
        </Pressable>
      </View>

      {picked ? (
        <View style={{ gap: 10 }}>
          <Input
            label={t('addressLabelField')}
            value={picked.label}
            onChangeText={(label) => setPicked({ ...picked, label })}
            icon="home-outline"
            maxLength={80}
          />
          <Muted size={12} lh={17} style={{ paddingHorizontal: 8 }}>
            {t('addressPrivacy')}
          </Muted>
          <Button title={t('done')} onPress={done} disabled={!picked.label.trim()} />
          <Button variant="ghost" height={40} title={t('addressSearch')} onPress={() => setPicked(null)} />
        </View>
      ) : (
        <>
          <Input
            label={t('addressSearch')}
            placeholder={t('toPlaceholder')}
            value={query}
            onChangeText={setQuery}
            autoFocus
            icon="search"
            returnKeyType="search"
            right={searching ? <ActivityIndicator color={colors.yellow} /> : null}
          />
          {results.map((r, i) => (
            <View key={`${r.lat}-${r.lng}-${i}`}>
              <Pressable onPress={() => choose(r)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 8 }} accessibilityRole="button">
                <IconCircle icon="location-outline" />
                <T size={15} style={{ flex: 1 }} numberOfLines={2}>
                  {r.label}
                </T>
              </Pressable>
              {i < results.length - 1 ? <Divider /> : null}
            </View>
          ))}
          {notFound ? (
            <Muted size={13} style={{ paddingHorizontal: 8 }}>
              {t('addressNotFound')}
            </Muted>
          ) : null}
          <Button variant="glass" icon="map-outline" title={t('addressPickOnMap')} onPress={() => setMapMode(true)} />
          <Muted size={12} lh={17} style={{ paddingHorizontal: 8 }}>
            {t('addressPrivacy')}
          </Muted>
        </>
      )}
    </View>
  );
}
