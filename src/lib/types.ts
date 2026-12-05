export type Gender = 'f' | 'm' | 'x';

export type PickupPoint = {
  id: string;
  name_uk: string;
  name_en: string;
  kind: 'station' | 'metro';
  bank: 'left' | 'right';
  lat: number;
  lng: number;
  meet_uk: string;
  meet_en: string;
  shelter_uk: string | null;
  shelter_en: string | null;
  shelter_m: number | null;
  sort: number;
};

export type Profile = {
  id: string;
  name: string;
  avatar_url: string | null;
  rating_sum: number;
  rating_count: number;
  trips_done: number;
  created_at: string;
};

export type PrivateProfile = {
  id: string;
  gender: Gender | null;
  women_only: boolean;
  lang: 'uk' | 'en';
  push_token: string | null;
  notify: boolean;
  saved_total: number;
  accepted_terms_at: string | null;
};

export type TripStatus = 'open' | 'full' | 'ordered' | 'riding' | 'done' | 'cancelled';

export type Trip = {
  id: string;
  owner_id: string | null;
  pickup_id: string;
  depart_at: string;
  train_no: string | null;
  train_route: string | null;
  train_delay_min: number;
  women_only: boolean;
  seats_total: number;
  status: TripStatus;
  organizer_id: string | null;
  taxi_service: string | null;
  taxi_plate: string | null;
  taxi_car: string | null;
  taxi_eta: string | null;
  taxi_shot_path: string | null;
  pay_note: string | null;
  est_total: number;
  final_fare: number | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
};

export type MemberState = 'joined' | 'arrived' | 'left' | 'removed';

export type Member = {
  trip_id: string;
  user_id: string;
  party: number;
  dest_label: string;
  state: MemberState;
  est_share: number;
  solo_est: number;
  final_share: number | null;
  paid: boolean;
  joined_at: string;
  last_read_at: string;
  profile: Pick<Profile, 'id' | 'name' | 'avatar_url' | 'rating_sum' | 'rating_count' | 'trips_done'> | null;
};

export type Message = {
  id: number;
  trip_id: string;
  user_id: string | null;
  kind: 'text' | 'system';
  body: string;
  meta: Record<string, unknown>;
  created_at: string;
};

export type MatchRow = {
  trip_id: string;
  depart_at: string;
  lead_label: string | null;
  people: number;
  seats_left: number;
  detour_min: number;
  my_share: number;
  solo_est: number;
  women_only: boolean;
  train_no: string | null;
  avatars: { name: string; avatar_url: string | null }[];
};

export type Destination = { label: string; lat: number; lng: number };

export type TrainInfo = {
  no: string;
  route: string;
  /** Прибуття за розкладом, ISO */
  arrival: string;
  delayMin: number;
};

export type TripDraft = {
  pickupId: string | null;
  dest: Destination | null;
  party: number;
  train: TrainInfo | null;
  /** Хвилин від «зараз»; null — після прибуття потяга */
  departInMin: number | null;
  womenOnly: boolean;
};

export const ACTIVE_STATUSES: TripStatus[] = ['open', 'full', 'ordered', 'riding'];
export const isActiveMember = (m: Pick<Member, 'state'>) => m.state === 'joined' || m.state === 'arrived';
