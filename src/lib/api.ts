import * as ImagePicker from 'expo-image-picker';

import { functionUrl, supabase } from './supabase';
import type {
  Destination,
  MatchRow,
  Member,
  Message,
  PickupPoint,
  PrivateProfile,
  Profile,
  Trip,
} from './types';

const MEMBER_SELECT =
  'trip_id,user_id,party,dest_label,state,est_share,solo_est,final_share,paid,joined_at,last_read_at,' +
  'profile:profiles(id,name,avatar_url,rating_sum,rating_count,trips_done)';

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

// ── Профіль ─────────────────────────────────────────────
export async function fetchProfiles(userId: string) {
  const [pub, priv] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('profile_private').select('*').eq('id', userId).maybeSingle(),
  ]);
  return { profile: check(pub) as Profile | null, priv: check(priv) as PrivateProfile | null };
}

export async function updateProfile(userId: string, patch: Partial<Pick<Profile, 'name' | 'avatar_url'>>) {
  check(await supabase.from('profiles').update(patch).eq('id', userId));
}

export async function updatePrivate(
  userId: string,
  patch: Partial<Pick<PrivateProfile, 'gender' | 'women_only' | 'lang' | 'push_token' | 'notify' | 'accepted_terms_at'>>,
) {
  check(await supabase.from('profile_private').update(patch).eq('id', userId));
}

async function uriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  return await res.arrayBuffer();
}

/** Вибір фото з галереї. Повертає локальний uri або null. */
export async function pickImage(square: boolean): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: square,
    aspect: square ? [1, 1] : undefined,
    quality: 0.7,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  return res.assets[0].uri;
}

export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const body = await uriToArrayBuffer(uri);
  check(await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg', upsert: true }));
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

export async function uploadTaxiShot(tripId: string, uri: string): Promise<string> {
  const path = `${tripId}/shot-${Date.now()}.jpg`;
  const body = await uriToArrayBuffer(uri);
  check(await supabase.storage.from('taxi').upload(path, body, { contentType: 'image/jpeg' }));
  return path;
}

export async function taxiShotUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('taxi').createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

export async function deleteAccount() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(await functionUrl('delete-account'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? 'delete_failed');
  await supabase.auth.signOut();
}

// ── Довідники ───────────────────────────────────────────
export async function fetchPickupPoints(): Promise<PickupPoint[]> {
  return check(await supabase.from('pickup_points').select('*').order('sort')) as PickupPoint[];
}

export async function fetchDemand(): Promise<Record<string, number>> {
  const rows = check(await supabase.rpc('pickup_demand')) as { pickup_id: string; people: number }[];
  return Object.fromEntries((rows ?? []).map((r) => [r.pickup_id, r.people]));
}

export type AlertState = { known: boolean; active?: boolean; partial?: boolean };
export async function fetchAirAlert(): Promise<AlertState> {
  try {
    const res = await fetch(await functionUrl('air-alert'));
    if (!res.ok) return { known: false };
    return (await res.json()) as AlertState;
  } catch {
    return { known: false };
  }
}

// ── Поїздки ─────────────────────────────────────────────
export async function findTrips(pickupId: string, dest: Destination, departAt: Date, party: number) {
  return check(
    await supabase.rpc('find_trips', {
      p_pickup: pickupId,
      p_lat: dest.lat,
      p_lng: dest.lng,
      p_depart: departAt.toISOString(),
      p_party: party,
    }),
  ) as MatchRow[];
}

export async function createTrip(args: {
  pickupId: string;
  departAt: Date;
  party: number;
  dest: Destination;
  trainNo?: string | null;
  trainRoute?: string | null;
  trainDelay?: number;
  womenOnly: boolean;
}): Promise<string> {
  return check(
    await supabase.rpc('create_trip', {
      p_pickup: args.pickupId,
      p_depart: args.departAt.toISOString(),
      p_party: args.party,
      p_label: args.dest.label,
      p_lat: args.dest.lat,
      p_lng: args.dest.lng,
      p_train_no: args.trainNo ?? null,
      p_train_route: args.trainRoute ?? null,
      p_train_delay: args.trainDelay ?? 0,
      p_women_only: args.womenOnly,
    }),
  ) as string;
}

export async function joinTrip(tripId: string, party: number, dest: Destination) {
  check(
    await supabase.rpc('join_trip', {
      p_trip: tripId,
      p_party: party,
      p_label: dest.label,
      p_lat: dest.lat,
      p_lng: dest.lng,
    }),
  );
}

const rpc = async (fn: string, args: Record<string, unknown>) => {
  check(await supabase.rpc(fn, args));
};

export const leaveTrip = (id: string) => rpc('leave_trip', { p_trip: id });
export const cancelTrip = (id: string) => rpc('cancel_trip', { p_trip: id });
export const removeMember = (id: string, userId: string) => rpc('remove_member', { p_trip: id, p_user: userId });
export const reportDelay = (id: string, minutes: number) => rpc('report_delay', { p_trip: id, p_minutes: minutes });
export const setArrived = (id: string) => rpc('set_arrived', { p_trip: id });
export const claimOrganizer = (id: string) => rpc('claim_organizer', { p_trip: id });
export const releaseOrganizer = (id: string) => rpc('release_organizer', { p_trip: id });
export const startRide = (id: string) => rpc('start_ride', { p_trip: id });
export const finishTrip = (id: string, fare: number) => rpc('finish_trip', { p_trip: id, p_final_fare: fare });
export const markPaid = (id: string) => rpc('mark_paid', { p_trip: id });
export const markRead = (id: string) => rpc('mark_read', { p_trip: id });
export const rateMember = (id: string, to: string, stars: number) =>
  rpc('rate_member', { p_trip: id, p_to: to, p_stars: stars });
export const blockUser = (userId: string) => rpc('block_user', { p_target: userId });
export const unblockUser = (userId: string) => rpc('unblock_user', { p_target: userId });
export const reportUser = (
  target: string,
  reason: string,
  details?: string,
  tripId?: string | null,
  messageId?: number | null,
) =>
  rpc('report_user', {
    p_target: target,
    p_reason: reason,
    p_details: details ?? null,
    p_trip: tripId ?? null,
    p_message: messageId ?? null,
  });

export async function setTaxi(args: {
  tripId: string;
  service: string;
  plate: string;
  car: string;
  etaMin: number;
  shotPath: string | null;
  payNote: string;
}) {
  await rpc('set_taxi', {
    p_trip: args.tripId,
    p_service: args.service,
    p_plate: args.plate,
    p_car: args.car,
    p_eta_min: args.etaMin,
    p_shot_path: args.shotPath,
    p_pay_note: args.payNote,
  });
}

export async function fetchTrip(id: string): Promise<{ trip: Trip; members: Member[] }> {
  const [t, m] = await Promise.all([
    supabase.from('trips').select('*').eq('id', id).single(),
    supabase.from('trip_members').select(MEMBER_SELECT).eq('trip_id', id).order('joined_at'),
  ]);
  return { trip: check(t) as Trip, members: check(m) as unknown as Member[] };
}

export async function fetchMessages(tripId: string): Promise<Message[]> {
  return check(
    await supabase.from('messages').select('*').eq('trip_id', tripId).order('created_at').limit(500),
  ) as Message[];
}

export async function sendMessage(tripId: string, userId: string, body: string) {
  check(await supabase.from('messages').insert({ trip_id: tripId, user_id: userId, body: body.trim() }));
}

/** Мої поїздки: активна й минулі, з останнім повідомленням і непрочитаними. */
export type MyTrip = {
  trip: Trip;
  me: Member;
  others: Member[];
  last: Message | null;
  unread: number;
};

export async function fetchMyTrips(userId: string): Promise<MyTrip[]> {
  const mine = check(
    await supabase
      .from('trip_members')
      .select('trip_id')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })
      .limit(30),
  ) as { trip_id: string }[];
  const ids = mine.map((r) => r.trip_id);
  if (ids.length === 0) return [];
  const [trips, members, msgs] = await Promise.all([
    supabase.from('trips').select('*').in('id', ids),
    supabase.from('trip_members').select(MEMBER_SELECT).in('trip_id', ids),
    supabase.from('messages').select('*').in('trip_id', ids).order('created_at', { ascending: false }).limit(300),
  ]);
  const tripRows = check(trips) as Trip[];
  const memberRows = check(members) as unknown as Member[];
  const msgRows = check(msgs) as Message[];
  return ids
    .map((id): MyTrip | null => {
      const trip = tripRows.find((t) => t.id === id);
      const me = memberRows.find((m) => m.trip_id === id && m.user_id === userId);
      if (!trip || !me) return null;
      const tripMsgs = msgRows.filter((m) => m.trip_id === id);
      return {
        trip,
        me,
        others: memberRows.filter((m) => m.trip_id === id && m.user_id !== userId),
        last: tripMsgs[0] ?? null,
        unread: tripMsgs.filter((m) => m.user_id !== userId && m.created_at > me.last_read_at).length,
      };
    })
    .filter((x): x is MyTrip => x !== null);
}

export async function fetchMember(userId: string): Promise<Profile | null> {
  return check(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()) as Profile | null;
}

export async function fetchBlocked(): Promise<Profile[]> {
  const rows = check(await supabase.from('blocks').select('blocked_id')) as { blocked_id: string }[];
  if (rows.length === 0) return [];
  return check(
    await supabase.from('profiles').select('*').in('id', rows.map((r) => r.blocked_id)),
  ) as Profile[];
}

export async function myRatings(tripId: string): Promise<Record<string, number>> {
  const rows = check(await supabase.from('ratings').select('to_id,stars').eq('trip_id', tripId)) as {
    to_id: string;
    stars: number;
  }[];
  return Object.fromEntries(rows.map((r) => [r.to_id, r.stars]));
}
