export type LatLng = { latitude: number; longitude: number };

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function kmBetween(a: LatLng, b: LatLng): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function metersLabel(m: number, lang: 'uk' | 'en'): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} ${lang === 'uk' ? 'м' : 'm'}`;
  return `${(m / 1000).toFixed(1).replace('.', lang === 'uk' ? ',' : '.')} ${lang === 'uk' ? 'км' : 'km'}`;
}

/** Центр Києва: запасна точка, коли геолокація недоступна. */
export const KYIV_CENTER: LatLng = { latitude: 50.4501, longitude: 30.5234 };

/** Грубий прямокутник Києва з передмістям: адреси поза ним не приймаємо. */
export function inKyivArea(p: LatLng): boolean {
  return p.latitude > 50.2 && p.latitude < 50.7 && p.longitude > 30.1 && p.longitude < 30.95;
}

/** Регіон карти, що вміщує всі точки. */
export function regionFor(points: LatLng[], pad = 1.6) {
  if (points.length === 0) {
    return { ...KYIV_CENTER, latitudeDelta: 0.12, longitudeDelta: 0.12 };
  }
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.02, (maxLat - minLat) * pad),
    longitudeDelta: Math.max(0.02, (maxLng - minLng) * pad),
  };
}
