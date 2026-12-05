import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import type { LatLng } from '@/lib/geo';
import { regionFor } from '@/lib/geo';
import type { PickupPoint } from '@/lib/types';
import { colors, fonts } from '@/theme';

import { T } from './ui';

// Темна, спокійна карта для Android (на iOS вмикається системна темна тема)
const darkStyle = [
  { elementType: 'geometry', stylers: [{ color: '#1f2124' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a8d93' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#17181b' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2b2d31' }] },
  { featureType: 'transit', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#121315' }] },
];

/** Плавна дуга між двома точками (як маршрут у макеті). */
function curve(a: LatLng, b: LatLng, steps = 24): LatLng[] {
  const mid = { latitude: (a.latitude + b.latitude) / 2, longitude: (a.longitude + b.longitude) / 2 };
  const dx = b.longitude - a.longitude;
  const dy = b.latitude - a.latitude;
  const ctrl = { latitude: mid.latitude + dx * 0.18, longitude: mid.longitude - dy * 0.18 };
  const out: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      latitude: u * u * a.latitude + 2 * u * t * ctrl.latitude + t * t * b.latitude,
      longitude: u * u * a.longitude + 2 * u * t * ctrl.longitude + t * t * b.longitude,
    });
  }
  return out;
}

export function TripMap({
  points,
  selectedId,
  demand,
  dest,
  destLabel,
  onSelect,
  lang,
  bottomInset = 0,
  interactive = true,
}: {
  points: PickupPoint[];
  selectedId: string | null;
  demand?: Record<string, number>;
  dest?: LatLng | null;
  destLabel?: string;
  onSelect?: (id: string) => void;
  lang: 'uk' | 'en';
  bottomInset?: number;
  interactive?: boolean;
}) {
  const sel = points.find((p) => p.id === selectedId);
  const selLL = sel ? { latitude: sel.lat, longitude: sel.lng } : null;
  const focus = [selLL, dest].filter((x): x is LatLng => !!x);
  const region = regionFor(focus.length ? focus : points.map((p) => ({ latitude: p.lat, longitude: p.lng })), 2.2);
  // Зсуваємо центр угору, щоб маршрут не ховався під формою
  region.latitude -= region.latitudeDelta * (bottomInset / 1600);

  const ref = useRef<MapView>(null);
  const focusKey = `${selectedId}|${dest?.latitude}|${dest?.longitude}|${bottomInset}|${points.length}`;
  useEffect(() => {
    ref.current?.animateToRegion(region, 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  return (
    <MapView
      ref={ref}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      userInterfaceStyle="dark"
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={Platform.OS === 'android' ? darkStyle : undefined}
      showsUserLocation
      showsPointsOfInterest={false}
      showsCompass={false}
      pitchEnabled={false}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      toolbarEnabled={false}
    >
      {selLL && dest ? <Polyline coordinates={curve(selLL, dest)} strokeColor={colors.yellow} strokeWidth={5} lineCap="round" /> : null}
      {points.map((p) => {
        const on = p.id === selectedId;
        const n = demand?.[p.id] ?? 0;
        return (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            onPress={() => onSelect?.(p.id)}
            tracksViewChanges={false}
            anchor={{ x: 0.5, y: 0.5 }}
            accessibilityLabel={lang === 'uk' ? p.name_uk : p.name_en}
          >
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: on ? 18 : 12,
                  height: on ? 18 : 12,
                  borderRadius: 9,
                  backgroundColor: on ? colors.yellow : '#8A8D93',
                  borderWidth: on ? 6 : 3,
                  borderColor: on ? 'rgba(230,192,79,0.25)' : 'rgba(31,33,36,0.9)',
                }}
              />
              <View
                style={{
                  marginTop: 4,
                  flexDirection: 'row',
                  gap: 4,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 12,
                  backgroundColor: on ? 'rgba(20,21,24,0.85)' : 'rgba(20,21,24,0.65)',
                }}
              >
                <T size={11} weight={on ? 'bold' : 'medium'} color={on ? colors.text : colors.icon}>
                  {lang === 'uk' ? p.name_uk : p.name_en}
                </T>
                {n > 0 ? (
                  <T size={11} weight="bold" color={colors.yellow}>
                    {n}
                  </T>
                ) : null}
              </View>
            </View>
          </Marker>
        );
      })}
      {dest ? (
        <Marker coordinate={dest} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#1F2124', borderWidth: 3, borderColor: colors.yellow }} />
            {destLabel ? (
              <T
                size={12}
                weight="bold"
                style={{ marginTop: 3, fontFamily: fonts.bold, textShadowColor: '#000', textShadowRadius: 3 }}
                numberOfLines={1}
              >
                {destLabel.split(',')[0]}
              </T>
            ) : null}
          </View>
        </Marker>
      ) : null}
    </MapView>
  );
}
