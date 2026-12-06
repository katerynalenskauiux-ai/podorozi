-- Сценарії від імені різних користувачів. Кожна перевірка падає з помилкою, якщо щось не так.
\set ON_ERROR_STOP 1

-- Користувачі: Анна (ж), Олег (ч), Ірина (ж), Марта (ж)
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000000a', '+380000000001'),
  ('00000000-0000-0000-0000-00000000000b', '+380000000002'),
  ('00000000-0000-0000-0000-00000000000c', '+380000000003'),
  ('00000000-0000-0000-0000-00000000000d', '+380000000004');

create or replace function pg_temp.act_as(u text) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', u, false) $$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as
  $$ begin if not coalesce(ok, false) then raise exception 'CHECK FAILED: %', what; end if; end $$;
grant execute on function pg_temp.act_as(text), pg_temp.check(boolean, text) to authenticated;

set role authenticated;

-- 1. Профілі
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
update profiles set name = 'Анна' where id = auth.uid();
update profile_private set gender = 'f', push_token = 'ExponentPushToken[a]', accepted_terms_at = now() where id = auth.uid();
select pg_temp.check((select name from profiles where id = auth.uid()) = 'Анна', 'name saved');
-- рейтинг собі не накрутити
do $$ begin
  update profiles set rating_sum = 999 where id = auth.uid();
  raise exception 'CHECK FAILED: rating update should be denied';
exception when insufficient_privilege then null; end $$;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
update profiles set name = 'Олег' where id = auth.uid();
update profile_private set gender = 'm', push_token = 'ExponentPushToken[b]' where id = auth.uid();
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
update profiles set name = 'Ірина' where id = auth.uid();
update profile_private set gender = 'f', push_token = 'ExponentPushToken[c]' where id = auth.uid();
select pg_temp.act_as('00000000-0000-0000-0000-00000000000d');
update profiles set name = 'Марта' where id = auth.uid();
update profile_private set gender = 'f' where id = auth.uid();
-- чужий приватний профіль не видно
select pg_temp.check((select count(*) from profile_private) = 1, 'only own private profile visible');

-- 2. Анна створює поїздку з вокзалу на Позняки
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
insert into ids values ('t1', create_trip('kyiv-pas', now() + interval '30 minutes', 1,
  'Позняки, вул. Драгоманова', 50.3985, 30.6340, '92', 'Львів → Київ', 290, false));
select pg_temp.check((select status from trips where id = (select v from ids where k = 't1')) = 'open', 'trip open');
select pg_temp.check((select est_total from trips where id = (select v from ids where k = 't1')) > 0, 'estimate computed');
-- другу активну поїздку створити не можна
do $$ begin
  perform create_trip('kyiv-pas', now() + interval '40 minutes', 1, 'Троєщина', 50.51, 30.60);
  raise exception 'CHECK FAILED: second active trip allowed';
exception when raise_exception then
  if sqlerrm like 'CHECK FAILED%' then raise; end if;
end $$;

-- 3. Олег шукає в бік Осокорків і знаходить поїздку Анни
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from trips) = 0, 'non-member cannot see trip');
select pg_temp.check((select count(*) from find_trips('kyiv-pas', 50.3953, 30.6162, now() + interval '35 minutes', 1)) = 1, 'match found');
select pg_temp.check((select my_share from find_trips('kyiv-pas', 50.3953, 30.6162, now() + interval '35 minutes', 1))
  < (select solo_est from find_trips('kyiv-pas', 50.3953, 30.6162, now() + interval '35 minutes', 1)), 'share cheaper than solo');
-- у протилежний бік (Святошин) не підходить
select pg_temp.check((select count(*) from find_trips('kyiv-pas', 50.4580, 30.3900, now() + interval '35 minutes', 1)) = 0, 'opposite direction filtered');
select join_trip((select v from ids where k = 't1'), 1, 'Осокорки', 50.3953, 30.6162);
select pg_temp.check((select count(*) from trip_members where trip_id = (select v from ids where k = 't1')) = 2, 'two members');
insert into messages (trip_id, user_id, body) values ((select v from ids where k = 't1'), auth.uid(), 'Потяг стоїть, буду о 23:35');

-- 4. Ірина з подругою (2 людини) заповнює авто
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select join_trip((select v from ids where k = 't1'), 2, 'Харківський масив', 50.4000, 30.6500);
reset role;
select pg_temp.check((select status from trips where id = (select v from ids where k = 't1')) = 'full', 'trip full at 4 people');
set role authenticated;

-- 5. Марта вже не бачить повної поїздки і не може писати в чат
select pg_temp.act_as('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from find_trips('kyiv-pas', 50.3953, 30.6162, now() + interval '35 minutes', 1)) = 0, 'full trip hidden');
do $$ begin
  insert into messages (trip_id, user_id, body) values ((select v from ids where k = 't1'), auth.uid(), 'спам');
  raise exception 'CHECK FAILED: outsider wrote to chat';
exception when insufficient_privilege then null; end $$;

-- 6. Анна бачить чат, Олег повідомляє про затримку
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from messages where kind = 'text') = 1, 'member reads chat');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select report_delay((select v from ids where k = 't1'), 10);
select pg_temp.check((select count(*) from messages where body = 'delay') = 1, 'delay system message');

-- 7. Ірина замовляє таксі, Олег уже не може стати організатором
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select claim_organizer((select v from ids where k = 't1'));
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform claim_organizer((select v from ids where k = 't1'));
  raise exception 'CHECK FAILED: double organizer';
exception when raise_exception then
  if sqlerrm like 'CHECK FAILED%' then raise; end if;
end $$;
select set_arrived((select v from ids where k = 't1'));
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
select set_taxi((select v from ids where k = 't1'), 'Uklon', 'аа 6984 вк', 'Білий Mazda 6', 5, null, 'monobank: банка в чаті');
select pg_temp.check((select taxi_plate from trips where id = (select v from ids where k = 't1')) = 'АА 6984 ВК', 'plate upper-cased');
select start_ride((select v from ids where k = 't1'));
select finish_trip((select v from ids where k = 't1'), 400);
select pg_temp.check((select final_share from trip_members where trip_id = (select v from ids where k = 't1') and user_id = auth.uid()) = 200, 'Ірина pays for two: 200');
select pg_temp.check((select paid from trip_members where trip_id = (select v from ids where k = 't1') and user_id = auth.uid()), 'organizer marked paid');

-- 8. Олег позначає оплату, оцінює Ірину
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select final_share from trip_members where trip_id = (select v from ids where k = 't1') and user_id = auth.uid()) = 100, 'Олег pays 100');
select mark_paid((select v from ids where k = 't1'));
select rate_member((select v from ids where k = 't1'), '00000000-0000-0000-0000-00000000000c', 5);
select pg_temp.check((select rating_count from profiles where id = '00000000-0000-0000-0000-00000000000c') = 1, 'rating counted');
select pg_temp.check((select saved_total from profile_private where id = auth.uid()) > 0, 'savings recorded');
select pg_temp.check((select trips_done from profiles where id = auth.uid()) = 1, 'trips_done incremented');

-- 9. Блокування: Анна блокує Олега, нова поїздка Олега їй не показується
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
insert into ids values ('t2', create_trip('m-dnipro', now() + interval '20 minutes', 1, 'Лівобережна', 50.4517, 30.5980));
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from find_trips('m-dnipro', 50.4558, 30.6125, now() + interval '20 minutes', 1)) = 1, 'visible before block');
select block_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from find_trips('m-dnipro', 50.4558, 30.6125, now() + interval '20 minutes', 1)) = 0, 'hidden after block');
select unblock_user('00000000-0000-0000-0000-00000000000b');
select report_user('00000000-0000-0000-0000-00000000000b', 'rude', 'тест скарги', null, null);
select pg_temp.check((select count(*) from reports) = 1, 'report stored');

-- 10. «Лише з жінками»: Марта вмикає режим і не бачить поїздку з Олегом
select pg_temp.act_as('00000000-0000-0000-0000-00000000000d');
update profile_private set women_only = true where id = auth.uid();
select pg_temp.check((select count(*) from find_trips('m-dnipro', 50.4558, 30.6125, now() + interval '20 minutes', 1)) = 0, 'women-only hides mixed trip');
insert into ids values ('t3', create_trip('m-vydubychi', now() + interval '20 minutes', 1, 'Осокорки', 50.3953, 30.6162, null, null, 0, true));
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from find_trips('m-vydubychi', 50.3940, 30.6044, now() + interval '20 minutes', 1)) = 0, 'man cannot see women-only trip');
do $$ begin
  perform join_trip((select v from ids where k = 't3'), 1, 'Славутич', 50.3940, 30.6044);
  raise exception 'CHECK FAILED: man joined women-only trip';
exception when raise_exception then
  if sqlerrm like 'CHECK FAILED%' then raise; end if;
end $$;

-- 11. Власник іде — поїздка переходить до наступного учасника
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select join_trip((select v from ids where k = 't2'), 1, 'Дарниця', 50.4558, 30.6125);
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select leave_trip((select v from ids where k = 't2'));
reset role;
select pg_temp.check((select owner_id from trips where id = (select v from ids where k = 't2')) = '00000000-0000-0000-0000-00000000000a', 'ownership transferred');
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select cancel_trip((select v from ids where k = 't2'));

-- 12. Видалення акаунта: активні поїздки закриваються
select pg_temp.act_as('00000000-0000-0000-0000-00000000000d');
select prepare_account_deletion();
reset role;
select pg_temp.check((select status from trips where id = (select v from ids where k = 't3')) = 'cancelled', 'trip closed on account deletion');

-- 13. Push-сповіщення сформовані для інших учасників
select pg_temp.check((select count(*) from net.calls) > 0, 'push calls queued');
select pg_temp.check(not exists (select 1 from net.calls c, jsonb_array_elements(c.body) e
  where e ->> 'to' = 'ExponentPushToken[b]' and e ->> 'body' like 'Олег:%'), 'author not notified about own message');

select pg_temp.check(not exists (select 1 from net.calls c, jsonb_array_elements(c.body) e
  where e ->> 'to' = 'ExponentPushToken[b]' and e ->> 'body' like 'Олег приєднується%'), 'actor not notified about own action');

-- 14. Прибирання працює
select purge_old_chats();
