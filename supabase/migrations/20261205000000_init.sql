-- poDorozi · схема бази даних
-- Запускається командою `supabase db push` (див. docs/RELEASE.md).

create extension if not exists pg_net with schema extensions;

-- Права для API Supabase (на випадок, якщо в проєкті вимкнено автоматичний доступ до нових таблиць).
-- Що саме можна читати й змінювати, далі обмежують правила RLS і окремі revoke.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- Налаштування тарифу для орієнтовної ціни (можна міняти без релізу)
-- ─────────────────────────────────────────────────────────────
create table public.app_config (
  id boolean primary key default true check (id),
  fare_base int not null default 65,          -- ₴ подача
  fare_per_km int not null default 17,        -- ₴ за км дорогою
  fare_min int not null default 120,          -- ₴ мінімальна поїздка
  road_factor numeric not null default 1.35,  -- пряма → дорога
  detour_factor numeric not null default 1.15,-- запас на заїзди до кількох адрес
  night_surge numeric not null default 1.3,   -- 23:00–06:00 за Києвом
  match_window_min int not null default 45,   -- ± хвилин до виїзду для збігу
  max_angle_deg int not null default 50,      -- наскільки напрямки можуть розходитися
  near_dest_km numeric not null default 3     -- або пункти призначення ближче за це
);
insert into public.app_config default values;
alter table public.app_config enable row level security;
create policy "config readable" on public.app_config for select using (true);

-- ─────────────────────────────────────────────────────────────
-- Точки збору
-- ─────────────────────────────────────────────────────────────
create table public.pickup_points (
  id text primary key,
  name_uk text not null,
  name_en text not null,
  kind text not null check (kind in ('station', 'metro')),
  bank text not null check (bank in ('left', 'right')),
  lat double precision not null,
  lng double precision not null,
  meet_uk text not null,
  meet_en text not null,
  shelter_uk text,          -- null: застосунок радить шукати укриття в «Київ Цифровий»
  shelter_en text,
  shelter_m int,
  sort int not null default 0,
  active boolean not null default true
);
alter table public.pickup_points enable row level security;
create policy "points readable" on public.pickup_points for select using (active);

-- ─────────────────────────────────────────────────────────────
-- Профілі: публічна частина (бачать попутники) і приватна (лише власник)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  avatar_url text,
  rating_sum int not null default 0,
  rating_count int not null default 0,
  trips_done int not null default 0,
  created_at timestamptz not null default now()
);

create table public.profile_private (
  id uuid primary key references auth.users (id) on delete cascade,
  gender text check (gender in ('f', 'm', 'x')),
  women_only boolean not null default false,
  lang text not null default 'uk' check (lang in ('uk', 'en')),
  push_token text,
  notify boolean not null default true,
  saved_total int not null default 0,
  accepted_terms_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;

create policy "profiles readable by users" on public.profiles
  for select to authenticated using (true);
create policy "own profile insert" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "own private select" on public.profile_private
  for select to authenticated using (id = auth.uid());
create policy "own private insert" on public.profile_private
  for insert to authenticated with check (id = auth.uid());
create policy "own private update" on public.profile_private
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Рейтинг і лічильники змінюються лише сервером
revoke update on public.profiles from authenticated;
grant update (name, avatar_url) on public.profiles to authenticated;
revoke update on public.profile_private from authenticated;
grant update (gender, women_only, lang, push_token, notify, accepted_terms_at)
  on public.profile_private to authenticated;

-- Профіль створюється автоматично при реєстрації
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.profile_private (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Поїздки
-- ─────────────────────────────────────────────────────────────
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  pickup_id text not null references public.pickup_points (id),
  depart_at timestamptz not null,
  train_no text check (char_length(train_no) <= 12),
  train_route text check (char_length(train_route) <= 60),
  train_delay_min int not null default 0 check (train_delay_min between 0 and 900),
  women_only boolean not null default false,
  seats_total smallint not null default 4 check (seats_total between 2 and 4),
  status text not null default 'open'
    check (status in ('open', 'full', 'ordered', 'riding', 'done', 'cancelled')),
  organizer_id uuid references public.profiles (id) on delete set null,
  taxi_service text check (char_length(taxi_service) <= 20),
  taxi_plate text check (char_length(taxi_plate) <= 16),
  taxi_car text check (char_length(taxi_car) <= 40),
  taxi_eta timestamptz,
  taxi_shot_path text,
  pay_note text check (char_length(pay_note) <= 200),
  est_total int not null default 0,
  final_fare int check (final_fare between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index trips_match_idx on public.trips (pickup_id, status, depart_at);

create table public.trip_members (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  party smallint not null default 1 check (party between 1 and 3),
  dest_label text not null check (char_length(dest_label) between 1 and 80),
  state text not null default 'joined' check (state in ('joined', 'arrived', 'left', 'removed')),
  est_share int not null default 0,
  solo_est int not null default 0,
  final_share int,
  paid boolean not null default false,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_members_user_idx on public.trip_members (user_id, state);

-- Точні координати адрес. Клієнт їх не читає: лише серверні функції
create table public.trip_member_geo (
  trip_id uuid not null,
  user_id uuid not null,
  lat double precision not null,
  lng double precision not null,
  primary key (trip_id, user_id),
  foreign key (trip_id, user_id) references public.trip_members (trip_id, user_id) on delete cascade
);
alter table public.trip_member_geo enable row level security;

create table public.messages (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'system')),
  body text not null default '' check (char_length(body) <= 1000),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index messages_trip_idx on public.messages (trip_id, created_at);

create table public.ratings (
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (trip_id, from_id, to_id),
  check (from_id <> to_id)
);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references auth.users (id) on delete set null,
  target_id uuid references auth.users (id) on delete set null,
  trip_id uuid references public.trips (id) on delete set null,
  message_id bigint references public.messages (id) on delete set null,
  reason text not null check (reason in ('rude', 'unsafe', 'no_show', 'spam', 'fake', 'other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'new' check (status in ('new', 'reviewed', 'actioned')),
  created_at timestamptz not null default now()
);

create table public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.messages enable row level security;
alter table public.ratings enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- ─────────────────────────────────────────────────────────────
-- Допоміжні функції
-- ─────────────────────────────────────────────────────────────
create or replace function public.is_member(p_trip uuid, p_active_only boolean default false)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from trip_members m
    where m.trip_id = p_trip and m.user_id = auth.uid()
      and (not p_active_only or m.state in ('joined', 'arrived'))
  );
$$;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.km_between(lat1 double precision, lng1 double precision,
                                             lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

create or replace function public.bearing_deg(lat1 double precision, lng1 double precision,
                                              lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select mod((degrees(atan2(
    sin(radians(lng2 - lng1)) * cos(radians(lat2)),
    cos(radians(lat1)) * sin(radians(lat2)) -
    sin(radians(lat1)) * cos(radians(lat2)) * cos(radians(lng2 - lng1))
  )) + 360)::numeric, 360)::double precision;
$$;

create or replace function public.angle_diff(a double precision, b double precision)
returns double precision language sql immutable as $$
  select least(abs(a - b), 360 - abs(a - b));
$$;

-- Орієнтовна вартість поїздки, ₴. Та сама формула є в src/lib/fare.ts
create or replace function public.fare_for_km(p_km double precision, p_at timestamptz)
returns int language sql stable as $$
  select greatest(c.fare_min,
    round((c.fare_base + c.fare_per_km * p_km * c.road_factor) *
      case when extract(hour from p_at at time zone 'Europe/Kyiv') >= 23
             or extract(hour from p_at at time zone 'Europe/Kyiv') < 6
           then c.night_surge else 1 end))::int
  from app_config c;
$$;

create or replace function public.active_trip_of(p_user uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select t.id from trips t join trip_members m on m.trip_id = t.id
  where m.user_id = p_user and m.state in ('joined', 'arrived')
    and t.status in ('open', 'full', 'ordered', 'riding')
  order by t.created_at desc limit 1;
$$;

create or replace function public.member_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(name, ''), 'poDorozi') from profiles where id = p_user;
$$;

create or replace function public.sys_msg(p_trip uuid, p_code text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into messages (trip_id, user_id, kind, body, meta)
  values (p_trip, null, 'system', p_code,
          p_meta || case when auth.uid() is null then '{}'::jsonb
                         else jsonb_build_object('by', auth.uid()) end);
$$;

-- Перерахунок часток: найдальша адреса × запас на заїзди, ділимо на людей
create or replace function public.recalc_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t trips%rowtype;
  p pickup_points%rowtype;
  v_people int;
  v_far double precision;
  v_total int;
  c app_config%rowtype;
begin
  select * into t from trips where id = p_trip;
  select * into p from pickup_points where id = t.pickup_id;
  select * into c from app_config;
  select coalesce(sum(m.party), 0), coalesce(max(km_between(p.lat, p.lng, g.lat, g.lng)), 0)
    into v_people, v_far
    from trip_members m join trip_member_geo g using (trip_id, user_id)
    where m.trip_id = p_trip and m.state in ('joined', 'arrived');
  if v_people = 0 then return; end if;
  v_total := fare_for_km(v_far * case when v_people > 1 then c.detour_factor else 1 end, t.depart_at);
  update trips set est_total = v_total, updated_at = now(),
    status = case
      when status = 'open' and v_people >= seats_total then 'full'
      when status = 'full' and v_people < seats_total then 'open'
      else status end
    where id = p_trip;
  update trip_members m set
    est_share = round(v_total::numeric * m.party / v_people)::int,
    solo_est = fare_for_km(km_between(p.lat, p.lng, g.lat, g.lng), t.depart_at)
  from trip_member_geo g
  where m.trip_id = p_trip and m.state in ('joined', 'arrived')
    and g.trip_id = m.trip_id and g.user_id = m.user_id;
end $$;

-- Чи може користувач їхати в цій поїздці (режим «лише з жінками» і блокування)
create or replace function public.can_ride_with(p_trip uuid, p_user uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_gender text;
  v_women_only boolean;
  v_trip_women boolean;
begin
  select gender, women_only into v_gender, v_women_only from profile_private where id = p_user;
  select women_only into v_trip_women from trips where id = p_trip;
  if v_trip_women and coalesce(v_gender, '') <> 'f' then return false; end if;
  if v_women_only and exists (
    select 1 from trip_members m join profile_private pp on pp.id = m.user_id
    where m.trip_id = p_trip and m.state in ('joined', 'arrived') and coalesce(pp.gender, '') <> 'f'
  ) then return false; end if;
  if exists (
    select 1 from trip_members m
    where m.trip_id = p_trip and m.state in ('joined', 'arrived') and is_blocked_between(m.user_id, p_user)
  ) then return false; end if;
  return true;
end $$;

-- ─────────────────────────────────────────────────────────────
-- RLS для поїздок і чату
-- ─────────────────────────────────────────────────────────────
create policy "members see trip" on public.trips
  for select to authenticated using (is_member(id));

create policy "members see members" on public.trip_members
  for select to authenticated using (is_member(trip_id));

create policy "members read chat" on public.messages
  for select to authenticated using (
    is_member(trip_id)
    and (user_id is null or not exists (
      select 1 from blocks b where b.blocker_id = auth.uid() and b.blocked_id = messages.user_id))
  );
create policy "active members write chat" on public.messages
  for insert to authenticated with check (
    kind = 'text' and user_id = auth.uid() and char_length(trim(body)) > 0
    and is_member(trip_id, true)
    and exists (
      select 1 from trips t where t.id = trip_id
        and (t.status <> 'done' or t.finished_at > now() - interval '24 hours')
        and t.status <> 'cancelled')
  );

create policy "own ratings" on public.ratings for select to authenticated using (from_id = auth.uid());
create policy "own blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "own reports" on public.reports for select to authenticated using (reporter_id = auth.uid());

-- ─────────────────────────────────────────────────────────────
-- RPC: пошук, створення, приєднання
-- ─────────────────────────────────────────────────────────────
create or replace function public.find_trips(
  p_pickup text, p_lat double precision, p_lng double precision,
  p_depart timestamptz, p_party int default 1
) returns table (
  trip_id uuid, depart_at timestamptz, lead_label text, people int, seats_left int,
  detour_min int, my_share int, solo_est int, women_only boolean, train_no text,
  avatars jsonb
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  p pickup_points%rowtype;
  c app_config%rowtype;
  v_me uuid := auth.uid();
  v_my_bearing double precision;
  v_my_km double precision;
begin
  if v_me is null then raise exception 'auth required'; end if;
  select * into p from pickup_points where id = p_pickup;
  if not found then raise exception 'unknown pickup'; end if;
  select * into c from app_config;
  v_my_bearing := bearing_deg(p.lat, p.lng, p_lat, p_lng);
  v_my_km := km_between(p.lat, p.lng, p_lat, p_lng);

  return query
  with cand as (
    select t.*,
      (select coalesce(sum(m.party), 0) from trip_members m
        where m.trip_id = t.id and m.state in ('joined', 'arrived'))::int as ppl,
      (select min(km_between(g.lat, g.lng, p_lat, p_lng))
        from trip_members m join trip_member_geo g using (trip_id, user_id)
        where m.trip_id = t.id and m.state in ('joined', 'arrived')) as near_km,
      (select min(angle_diff(bearing_deg(p.lat, p.lng, g.lat, g.lng), v_my_bearing))
        from trip_members m join trip_member_geo g using (trip_id, user_id)
        where m.trip_id = t.id and m.state in ('joined', 'arrived')) as ang,
      (select max(km_between(p.lat, p.lng, g.lat, g.lng))
        from trip_members m join trip_member_geo g using (trip_id, user_id)
        where m.trip_id = t.id and m.state in ('joined', 'arrived')) as far_km
    from trips t
    where t.pickup_id = p_pickup
      and t.status = 'open'
      and abs(extract(epoch from (t.depart_at - p_depart))) <= c.match_window_min * 60
      and t.depart_at > now() - interval '30 minutes'
      and not exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = v_me
                        and m.state in ('joined', 'arrived', 'removed'))
      and can_ride_with(t.id, v_me)
  )
  select cand.id, cand.depart_at,
    (select m.dest_label from trip_members m where m.trip_id = cand.id and m.user_id = cand.owner_id),
    cand.ppl, (cand.seats_total - cand.ppl)::int,
    greatest(0, round(cand.near_km * 2.5))::int,
    round(fare_for_km(greatest(cand.far_km, v_my_km) * c.detour_factor, cand.depart_at)::numeric
      * p_party / (cand.ppl + p_party))::int,
    fare_for_km(v_my_km, cand.depart_at),
    cand.women_only, cand.train_no,
    (select coalesce(jsonb_agg(jsonb_build_object('name', pr.name, 'avatar_url', pr.avatar_url)
       order by m.joined_at), '[]'::jsonb)
       from trip_members m join profiles pr on pr.id = m.user_id
       where m.trip_id = cand.id and m.state in ('joined', 'arrived'))
  from cand
  where cand.ppl + p_party <= cand.seats_total
    and (cand.ang <= c.max_angle_deg or cand.near_km <= c.near_dest_km)
  order by cand.near_km asc, abs(extract(epoch from (cand.depart_at - p_depart))) asc
  limit 20;
end $$;

create or replace function public.create_trip(
  p_pickup text, p_depart timestamptz, p_party int,
  p_label text, p_lat double precision, p_lng double precision,
  p_train_no text default null, p_train_route text default null, p_train_delay int default 0,
  p_women_only boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_gender text;
begin
  if v_me is null then raise exception 'auth required'; end if;
  if active_trip_of(v_me) is not null then raise exception 'already_in_trip'; end if;
  if p_depart < now() - interval '15 minutes' or p_depart > now() + interval '2 days' then
    raise exception 'bad_time';
  end if;
  if p_women_only then
    select gender into v_gender from profile_private where id = v_me;
    if coalesce(v_gender, '') <> 'f' then raise exception 'women_only_requires_f'; end if;
  end if;
  insert into trips (owner_id, pickup_id, depart_at, train_no, train_route, train_delay_min, women_only)
  values (v_me, p_pickup, p_depart, nullif(trim(p_train_no), ''), nullif(trim(p_train_route), ''),
          greatest(0, coalesce(p_train_delay, 0)), coalesce(p_women_only, false))
  returning id into v_id;
  insert into trip_members (trip_id, user_id, party, dest_label)
  values (v_id, v_me, greatest(1, least(3, p_party)), trim(p_label));
  insert into trip_member_geo (trip_id, user_id, lat, lng) values (v_id, v_me, p_lat, p_lng);
  perform recalc_trip(v_id);
  perform sys_msg(v_id, 'created', jsonb_build_object('name', member_name(v_me)));
  return v_id;
end $$;

create or replace function public.join_trip(
  p_trip uuid, p_party int, p_label text, p_lat double precision, p_lng double precision
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  t trips%rowtype;
  v_people int;
begin
  if v_me is null then raise exception 'auth required'; end if;
  select * into t from trips where id = p_trip for update;
  if not found then raise exception 'not_found'; end if;
  if t.status <> 'open' then raise exception 'trip_closed'; end if;
  if active_trip_of(v_me) is not null then raise exception 'already_in_trip'; end if;
  if exists (select 1 from trip_members where trip_id = p_trip and user_id = v_me and state = 'removed') then
    raise exception 'removed';
  end if;
  if not can_ride_with(p_trip, v_me) then raise exception 'not_allowed'; end if;
  select coalesce(sum(party), 0) into v_people from trip_members
    where trip_id = p_trip and state in ('joined', 'arrived');
  if v_people + p_party > t.seats_total then raise exception 'no_seats'; end if;
  insert into trip_members (trip_id, user_id, party, dest_label, state, joined_at, last_read_at)
  values (p_trip, v_me, greatest(1, least(3, p_party)), trim(p_label), 'joined', now(), now())
  on conflict (trip_id, user_id) do update set
    party = excluded.party, dest_label = excluded.dest_label,
    state = 'joined', joined_at = now(), paid = false, final_share = null;
  insert into trip_member_geo (trip_id, user_id, lat, lng) values (p_trip, v_me, p_lat, p_lng)
  on conflict (trip_id, user_id) do update set lat = excluded.lat, lng = excluded.lng;
  perform recalc_trip(p_trip);
  perform sys_msg(p_trip, 'joined', jsonb_build_object('name', member_name(v_me), 'party', p_party));
end $$;

create or replace function public.leave_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  t trips%rowtype;
  v_next uuid;
begin
  select * into t from trips where id = p_trip for update;
  if not found or not is_member(p_trip, true) then raise exception 'not_member'; end if;
  if t.status in ('riding', 'done', 'cancelled') then raise exception 'cannot_leave_now'; end if;
  update trip_members set state = 'left' where trip_id = p_trip and user_id = v_me;
  perform sys_msg(p_trip, 'left', jsonb_build_object('name', member_name(v_me)));

  if t.organizer_id = v_me then
    update trips set organizer_id = null, status = 'open', taxi_service = null, taxi_plate = null,
      taxi_car = null, taxi_eta = null, taxi_shot_path = null
      where id = p_trip;
    perform sys_msg(p_trip, 'organizer_released', jsonb_build_object('name', member_name(v_me)));
  end if;

  if t.owner_id = v_me then
    select user_id into v_next from trip_members
      where trip_id = p_trip and state in ('joined', 'arrived') order by joined_at limit 1;
    if v_next is null then
      update trips set status = 'cancelled', updated_at = now() where id = p_trip;
      return;
    end if;
    update trips set owner_id = v_next where id = p_trip;
    perform sys_msg(p_trip, 'owner_changed', jsonb_build_object('name', member_name(v_next)));
  end if;
  perform recalc_trip(p_trip);
end $$;

create or replace function public.remove_member(p_trip uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t trips%rowtype;
begin
  select * into t from trips where id = p_trip for update;
  if t.owner_id is distinct from auth.uid() then raise exception 'owner_only'; end if;
  if p_user = auth.uid() then raise exception 'use_leave'; end if;
  if t.status not in ('open', 'full', 'ordered') then raise exception 'cannot_remove_now'; end if;
  update trip_members set state = 'removed' where trip_id = p_trip and user_id = p_user
    and state in ('joined', 'arrived');
  if not found then raise exception 'not_member'; end if;
  if t.organizer_id = p_user then
    update trips set organizer_id = null, status = 'open' where id = p_trip;
  end if;
  perform sys_msg(p_trip, 'removed', jsonb_build_object('name', member_name(p_user)));
  perform recalc_trip(p_trip);
end $$;

-- Затримка потяга: група їде пізніше на ту саму кількість хвилин
create or replace function public.report_delay(p_trip uuid, p_minutes int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t trips%rowtype;
begin
  if not is_member(p_trip, true) then raise exception 'not_member'; end if;
  if p_minutes = 0 or abs(p_minutes) > 300 then raise exception 'bad_minutes'; end if;
  update trips set depart_at = depart_at + make_interval(mins => p_minutes),
    train_delay_min = greatest(0, train_delay_min + p_minutes), updated_at = now()
    where id = p_trip and status in ('open', 'full', 'ordered')
    returning * into t;
  if not found then raise exception 'cannot_change_now'; end if;
  perform sys_msg(p_trip, 'delay', jsonb_build_object(
    'name', member_name(auth.uid()), 'minutes', p_minutes, 'depart_at', t.depart_at));
  perform recalc_trip(p_trip);
  return t.depart_at;
end $$;

create or replace function public.set_arrived(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update trip_members set state = 'arrived'
    where trip_id = p_trip and user_id = auth.uid() and state = 'joined';
  if found then
    perform sys_msg(p_trip, 'arrived', jsonb_build_object('name', member_name(auth.uid())));
  end if;
end $$;

create or replace function public.claim_organizer(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_member(p_trip, true) then raise exception 'not_member'; end if;
  update trips set organizer_id = auth.uid(), updated_at = now()
    where id = p_trip and organizer_id is null and status in ('open', 'full');
  if not found then raise exception 'organizer_taken'; end if;
  perform sys_msg(p_trip, 'organizer', jsonb_build_object('name', member_name(auth.uid())));
end $$;

create or replace function public.release_organizer(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update trips set organizer_id = null, status = case when status = 'ordered' then 'open' else status end,
    taxi_service = null, taxi_plate = null, taxi_car = null, taxi_eta = null, taxi_shot_path = null,
    updated_at = now()
    where id = p_trip and organizer_id = auth.uid() and status in ('open', 'full', 'ordered');
  if not found then raise exception 'not_organizer'; end if;
  perform sys_msg(p_trip, 'organizer_released', jsonb_build_object('name', member_name(auth.uid())));
  perform recalc_trip(p_trip);
end $$;

create or replace function public.set_taxi(
  p_trip uuid, p_service text, p_plate text, p_car text, p_eta_min int,
  p_shot_path text default null, p_pay_note text default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_eta timestamptz := now() + make_interval(mins => greatest(0, least(120, p_eta_min)));
begin
  if char_length(trim(coalesce(p_plate, ''))) < 4 then raise exception 'plate_required'; end if;
  update trips set status = 'ordered', taxi_service = trim(p_service), taxi_plate = upper(trim(p_plate)),
    taxi_car = nullif(trim(p_car), ''), taxi_eta = v_eta, taxi_shot_path = p_shot_path,
    pay_note = nullif(trim(p_pay_note), ''), updated_at = now()
    where id = p_trip and organizer_id = auth.uid() and status in ('open', 'full', 'ordered');
  if not found then raise exception 'not_organizer'; end if;
  perform sys_msg(p_trip, 'taxi', jsonb_build_object(
    'name', member_name(auth.uid()), 'service', p_service, 'plate', upper(trim(p_plate)),
    'car', p_car, 'eta', v_eta));
end $$;

create or replace function public.start_ride(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_member(p_trip, true) then raise exception 'not_member'; end if;
  update trips set status = 'riding', updated_at = now()
    where id = p_trip and status in ('ordered', 'full', 'open')
      and (organizer_id = auth.uid() or owner_id = auth.uid());
  if not found then raise exception 'cannot_start'; end if;
  perform sys_msg(p_trip, 'riding', jsonb_build_object('name', member_name(auth.uid())));
end $$;

-- Завершення: ділимо фактичну суму пропорційно кількості людей
create or replace function public.finish_trip(p_trip uuid, p_final_fare int)
returns void language plpgsql security definer set search_path = public as $$
declare
  t trips%rowtype;
  v_people int;
begin
  select * into t from trips where id = p_trip for update;
  if not found or not is_member(p_trip, true) then raise exception 'not_member'; end if;
  if t.status not in ('ordered', 'riding', 'full', 'open') then raise exception 'cannot_finish'; end if;
  if auth.uid() is distinct from coalesce(t.organizer_id, t.owner_id) then raise exception 'organizer_only'; end if;
  if p_final_fare is null or p_final_fare < 0 or p_final_fare > 100000 then raise exception 'bad_fare'; end if;
  select coalesce(sum(party), 0) into v_people from trip_members
    where trip_id = p_trip and state in ('joined', 'arrived');
  update trips set status = 'done', final_fare = p_final_fare, finished_at = now(), updated_at = now()
    where id = p_trip;
  update trip_members set final_share = round(p_final_fare::numeric * party / greatest(v_people, 1))::int,
    paid = (user_id = auth.uid())
    where trip_id = p_trip and state in ('joined', 'arrived');
  update profiles pr set trips_done = trips_done + 1
    from trip_members m where m.trip_id = p_trip and m.user_id = pr.id and m.state in ('joined', 'arrived');
  update profile_private pp set saved_total = saved_total + greatest(0, m.solo_est - m.final_share)
    from trip_members m where m.trip_id = p_trip and m.user_id = pp.id and m.state in ('joined', 'arrived');
  perform sys_msg(p_trip, 'done', jsonb_build_object('fare', p_final_fare, 'people', v_people));
end $$;

create or replace function public.mark_paid(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update trip_members set paid = true
    where trip_id = p_trip and user_id = auth.uid() and final_share is not null and not paid;
  if found then
    perform sys_msg(p_trip, 'paid', jsonb_build_object('name', member_name(auth.uid())));
  end if;
end $$;

create or replace function public.cancel_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update trips set status = 'cancelled', updated_at = now()
    where id = p_trip and owner_id = auth.uid() and status in ('open', 'full', 'ordered');
  if not found then raise exception 'cannot_cancel'; end if;
  perform sys_msg(p_trip, 'cancelled', jsonb_build_object('name', member_name(auth.uid())));
end $$;

create or replace function public.mark_read(p_trip uuid)
returns void language sql security definer set search_path = public as $$
  update trip_members set last_read_at = now() where trip_id = p_trip and user_id = auth.uid();
$$;

create or replace function public.rate_member(p_trip uuid, p_to uuid, p_stars int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from trips where id = p_trip and status = 'done') then raise exception 'not_done'; end if;
  if not exists (select 1 from trip_members where trip_id = p_trip and user_id = auth.uid() and state in ('joined','arrived'))
     or not exists (select 1 from trip_members where trip_id = p_trip and user_id = p_to and state in ('joined','arrived'))
  then raise exception 'not_member'; end if;
  insert into ratings (trip_id, from_id, to_id, stars) values (p_trip, auth.uid(), p_to, p_stars)
  on conflict (trip_id, from_id, to_id) do update set stars = excluded.stars;
  update profiles set
    rating_sum = (select coalesce(sum(stars), 0) from ratings where to_id = p_to),
    rating_count = (select count(*) from ratings where to_id = p_to)
    where id = p_to;
end $$;

create or replace function public.report_user(
  p_target uuid, p_reason text, p_details text default null,
  p_trip uuid default null, p_message bigint default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  insert into reports (reporter_id, target_id, trip_id, message_id, reason, details)
  values (auth.uid(), p_target, p_trip, p_message, p_reason, nullif(trim(p_details), ''));
end $$;

create or replace function public.block_user(p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into blocks (blocker_id, blocked_id) values (auth.uid(), p_target) on conflict do nothing;
end $$;

create or replace function public.unblock_user(p_target uuid)
returns void language sql security definer set search_path = public as $$
  delete from blocks where blocker_id = auth.uid() and blocked_id = p_target;
$$;

-- Перед видаленням акаунта: вийти з активних поїздок
create or replace function public.prepare_account_deletion()
returns void language plpgsql security definer set search_path = public as $$
declare v_trip uuid;
begin
  for v_trip in select m.trip_id from trip_members m join trips t on t.id = m.trip_id
    where m.user_id = auth.uid() and m.state in ('joined', 'arrived')
      and t.status in ('open', 'full', 'ordered')
  loop
    perform leave_trip(v_trip);
  end loop;
end $$;

-- Скільки людей зараз шукають попутників на кожній точці (для карти)
create or replace function public.pickup_demand()
returns table (pickup_id text, people int) language sql stable security definer set search_path = public as $$
  select t.pickup_id, coalesce(sum(m.party), 0)::int
  from trips t join trip_members m on m.trip_id = t.id and m.state in ('joined', 'arrived')
  where t.status in ('open', 'full') and t.depart_at between now() - interval '30 minutes' and now() + interval '3 hours'
  group by t.pickup_id;
$$;

-- Хто може викликати RPC
revoke execute on all functions in schema public from anon, public;
grant execute on all functions in schema public to service_role;
grant execute on function
  public.find_trips(text, double precision, double precision, timestamptz, int),
  public.create_trip(text, timestamptz, int, text, double precision, double precision, text, text, int, boolean),
  public.join_trip(uuid, int, text, double precision, double precision),
  public.leave_trip(uuid), public.remove_member(uuid, uuid), public.report_delay(uuid, int),
  public.set_arrived(uuid), public.claim_organizer(uuid), public.release_organizer(uuid),
  public.set_taxi(uuid, text, text, text, int, text, text), public.start_ride(uuid),
  public.finish_trip(uuid, int), public.mark_paid(uuid), public.cancel_trip(uuid),
  public.mark_read(uuid), public.rate_member(uuid, uuid, int),
  public.report_user(uuid, text, text, uuid, bigint), public.block_user(uuid), public.unblock_user(uuid),
  public.prepare_account_deletion(), public.pickup_demand(), public.is_member(uuid, boolean)
to authenticated;

-- Realtime: чат, склад групи і статус поїздки оновлюються наживо
alter publication supabase_realtime add table public.messages, public.trip_members, public.trips;

-- ─────────────────────────────────────────────────────────────
-- Push-сповіщення через Expo (без окремого сервера)
-- ─────────────────────────────────────────────────────────────
create or replace function public.push_text(p_lang text, p_code text, p_meta jsonb, p_body text, p_author text)
returns text language plpgsql immutable as $$
declare n text := coalesce(p_meta ->> 'name', '');
begin
  if p_code is null then return p_author || ': ' || left(p_body, 120); end if;
  if p_lang = 'en' then
    return case p_code
      when 'joined' then n || ' joined your trip'
      when 'left' then n || ' left the trip'
      when 'delay' then 'Train delayed. Departure moved by ' || (p_meta ->> 'minutes') || ' min'
      when 'organizer' then n || ' will order the taxi'
      when 'taxi' then 'Taxi ordered: ' || coalesce(p_meta ->> 'plate', '')
      when 'riding' then 'The ride has started'
      when 'done' then 'Trip finished. Check your share and rate fellow passengers'
      when 'cancelled' then 'The trip was cancelled'
      when 'removed' then n || ' was removed from the trip'
      else null end;
  end if;
  return case p_code
    when 'joined' then n || ' приєднується до поїздки'
    when 'left' then n || ' покидає поїздку'
    when 'delay' then 'Потяг затримується. Виїзд зсунуто на ' || (p_meta ->> 'minutes') || ' хв'
    when 'organizer' then n || ' замовить таксі'
    when 'taxi' then 'Таксі замовлено: ' || coalesce(p_meta ->> 'plate', '')
    when 'riding' then 'Поїздку розпочато'
    when 'done' then 'Поїздку завершено. Перевірте свою частку й оцініть попутників'
    when 'cancelled' then 'Поїздку скасовано'
    when 'removed' then n || ' більше не в поїздці'
    else null end;
end $$;

create or replace function public.notify_trip_message()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  v_payload jsonb;
  v_author text := coalesce(member_name(new.user_id), 'poDorozi');
begin
  select jsonb_agg(jsonb_build_object(
      'to', pp.push_token,
      'title', 'poDorozi',
      'body', push_text(pp.lang, case when new.kind = 'system' then new.body end, new.meta, new.body, v_author),
      'sound', 'default',
      'data', jsonb_build_object('trip_id', new.trip_id)))
    into v_payload
  from trip_members m
  join profile_private pp on pp.id = m.user_id
  where m.trip_id = new.trip_id
    and m.state in ('joined', 'arrived')
    and m.user_id is distinct from coalesce(new.user_id, (new.meta ->> 'by')::uuid)
    and pp.notify and pp.push_token is not null
    and (new.user_id is null or not is_blocked_between(m.user_id, new.user_id))
    and push_text(pp.lang, case when new.kind = 'system' then new.body end, new.meta, new.body, v_author) is not null;

  if v_payload is not null and jsonb_array_length(v_payload) > 0 then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
      body := v_payload);
  end if;
  return new;
end $$;

create trigger messages_push after insert on public.messages
  for each row execute function public.notify_trip_message();

-- ─────────────────────────────────────────────────────────────
-- Файли: фото профілю (публічні) і скріншоти таксі (лише для учасників)
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('taxi', 'taxi', false)
  on conflict (id) do nothing;

create policy "avatar upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "taxi shot upload by member" on storage.objects for insert to authenticated
  with check (bucket_id = 'taxi' and public.is_member(((storage.foldername(name))[1])::uuid, true));
create policy "taxi shot read by member" on storage.objects for select to authenticated
  using (bucket_id = 'taxi' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ─────────────────────────────────────────────────────────────
-- Прибирання: старі чати видаляємо через 30 днів (запускати щодня, див. README)
-- ─────────────────────────────────────────────────────────────
create or replace function public.purge_old_chats()
returns void language sql security definer set search_path = public as $$
  delete from messages m using trips t
  where m.trip_id = t.id and t.status in ('done', 'cancelled')
    and coalesce(t.finished_at, t.updated_at) < now() - interval '30 days';
  update trips set status = 'cancelled', updated_at = now()
  where status in ('open', 'full') and depart_at < now() - interval '6 hours';
  update trips set status = 'done', finished_at = now(), updated_at = now()
  where status in ('ordered', 'riding') and depart_at < now() - interval '12 hours';
$$;
