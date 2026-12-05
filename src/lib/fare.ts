// Орієнтовна ціна таксі. Та сама формула є на сервері (public.fare_for_km),
// тут вона потрібна, щоб показати ціну ще до пошуку попутників.

export type FareConfig = {
  base: number;
  perKm: number;
  min: number;
  roadFactor: number;
  detourFactor: number;
  nightSurge: number;
};

export const DEFAULT_FARE: FareConfig = {
  base: 65,
  perKm: 17,
  min: 120,
  roadFactor: 1.35,
  detourFactor: 1.15,
  nightSurge: 1.3,
};

/** Година за київським часом (0–23). */
export function kyivHour(date: Date): number {
  const h = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Europe/Kyiv',
  }).format(date);
  return Number(h) % 24;
}

export function isNight(date: Date): boolean {
  const h = kyivHour(date);
  return h >= 23 || h < 6;
}

/** Вартість поїздки на відстань km (по прямій), ₴. */
export function fareForKm(km: number, at: Date, c: FareConfig = DEFAULT_FARE): number {
  const raw = (c.base + c.perKm * km * c.roadFactor) * (isNight(at) ? c.nightSurge : 1);
  return Math.max(c.min, Math.round(raw));
}

/** Частка людини, якщо група їде до найдальшої адреси з запасом на заїзди. */
export function shareFor(
  myKm: number,
  farthestKm: number,
  myParty: number,
  totalPeople: number,
  at: Date,
  c: FareConfig = DEFAULT_FARE,
): number {
  if (totalPeople <= 0) return 0;
  const km = Math.max(myKm, farthestKm) * (totalPeople > 1 ? c.detourFactor : 1);
  return Math.round((fareForKm(km, at, c) * myParty) / totalPeople);
}

/** Розподіл фактичної суми між учасниками пропорційно кількості людей. */
export function splitFinal(total: number, parties: number[]): number[] {
  const people = parties.reduce((a, b) => a + b, 0);
  if (people === 0) return parties.map(() => 0);
  return parties.map((p) => Math.round((total * p) / people));
}
