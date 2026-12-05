import * as Location from 'expo-location';

import { inKyivArea, type LatLng } from './geo';
import type { Destination } from './types';

export async function currentPosition(): Promise<LatLng | null> {
  const perm = await Location.getForegroundPermissionsAsync();
  let granted = perm.granted;
  if (!granted && perm.canAskAgain) {
    granted = (await Location.requestForegroundPermissionsAsync()).granted;
  }
  if (!granted) return null;
  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
  const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

/** Пошук адреси в Києві. Повертає до 5 варіантів у межах міста. */
export async function searchAddress(query: string): Promise<Destination[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const results = await Location.geocodeAsync(/київ|kyiv|kiev/i.test(q) ? q : `${q}, Київ`);
  const inKyiv = results.filter((r) => inKyivArea(r));
  const out: Destination[] = [];
  for (const r of inKyiv.slice(0, 5)) {
    const label = (await labelFor(r)) ?? q;
    out.push({ label, lat: r.latitude, lng: r.longitude });
  }
  return out;
}

/** Коротка назва місця для попутників: район і вулиця, без номера будинку. */
export async function labelFor(p: LatLng): Promise<string | null> {
  try {
    const [r] = await Location.reverseGeocodeAsync(p);
    if (!r) return null;
    const parts = [r.district ?? r.subregion, r.street].filter(
      (x, i, a): x is string => !!x && a.indexOf(x) === i,
    );
    return parts.length ? parts.join(', ') : (r.name ?? r.city ?? null);
  } catch {
    return null;
  }
}
