import { formatDelay, formatTime, type Key, type Lang, type Params } from './i18n';
import type { Member, Message, PickupPoint, TrainInfo, Trip, TripDraft } from './types';

/** «23:40» → найближча така година від зараз (сьогодні або завтра). */
export function parseClock(text: string, now = new Date()): Date | null {
  const m = text.trim().match(/^(\d{1,2})[:.\s]?(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const d = new Date(now);
  d.setHours(h, min, 0, 0);
  // Потяг, що «прибув» понад 3 години тому, найімовірніше прибуде завтра
  if (d.getTime() < now.getTime() - 3 * 3600_000) d.setDate(d.getDate() + 1);
  return d;
}

export function trainArrival(train: TrainInfo): Date {
  return new Date(new Date(train.arrival).getTime() + train.delayMin * 60_000);
}

/** Коли група виїжджає за чернеткою. */
export function draftDeparture(draft: TripDraft, now = new Date()): Date {
  if (draft.train && draft.departInMin === null) {
    // 10 хвилин, щоб вийти з потяга й дійти до точки
    return new Date(trainArrival(draft.train).getTime() + 10 * 60_000);
  }
  const mins = Math.max(5, draft.departInMin ?? 15);
  return new Date(now.getTime() + mins * 60_000);
}

export function pointTitle(p: PickupPoint | undefined, lang: Lang) {
  if (!p) return '';
  return lang === 'uk' ? p.name_uk : p.name_en;
}

export function pointMeet(p: PickupPoint | undefined, lang: Lang) {
  if (!p) return '';
  return lang === 'uk' ? p.meet_uk : p.meet_en;
}

export function pointShelter(p: PickupPoint | undefined, lang: Lang): { name: string; meters: number } | null {
  if (!p || !p.shelter_uk || p.shelter_m === null) return null;
  return { name: (lang === 'uk' ? p.shelter_uk : p.shelter_en) ?? p.shelter_uk, meters: p.shelter_m };
}

export function activeMembers(members: Member[]) {
  return members.filter((m) => m.state === 'joined' || m.state === 'arrived');
}

export function peopleCount(members: Member[]) {
  return activeMembers(members).reduce((a, m) => a + m.party, 0);
}

export function memberName(members: Member[], userId: string | null | undefined, fallback = '') {
  return members.find((m) => m.user_id === userId)?.profile?.name || fallback;
}

/** Текст системного повідомлення з коду й параметрів. */
export function systemText(
  msg: Message,
  lang: Lang,
  t: (k: Key, p?: Params) => string,
) {
  const meta = msg.meta ?? {};
  const params: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(meta)) if (typeof v === 'string' || typeof v === 'number') params[k] = v;
  if (typeof meta.depart_at === 'string') params.time = formatTime(meta.depart_at, lang);
  if (typeof meta.eta === 'string') params.time = formatTime(meta.eta, lang);
  if (typeof meta.minutes === 'number') params.minutes = meta.minutes;
  if (!params.car) params.car = '';
  return t(`sys_${msg.body}` as Key, params).replace(/\s+,/g, ',').replace(/ {2,}/g, ' ').trim();
}

export function delayLabel(min: number, lang: Lang) {
  return `+${formatDelay(min, lang)}`;
}

export function statusTitleKey(trip: Trip, people: number) {
  switch (trip.status) {
    case 'ordered':
      return 'roomOrdered' as const;
    case 'riding':
      return 'roomRiding' as const;
    case 'done':
      return 'roomDone' as const;
    case 'cancelled':
      return 'roomCancelled' as const;
    default:
      return people > 1 ? ('roomFound' as const) : ('roomWaiting' as const);
  }
}

export function chatOpen(trip: Trip): boolean {
  if (trip.status === 'cancelled') return false;
  if (trip.status !== 'done') return true;
  return !!trip.finished_at && Date.now() - new Date(trip.finished_at).getTime() < 24 * 3600_000;
}
