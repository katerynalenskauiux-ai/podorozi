-- Точки збору. Координати приблизні (вхід / станція). Перед релізом перевірте на карті
-- і за потреби додайте нові рядки (наприклад, вокзал Київ-Дарниця).
-- Укриття вказано лише там, де воно точно є (підземна станція метро).
insert into public.pickup_points
  (id, name_uk, name_en, kind, bank, lat, lng, meet_uk, meet_en, shelter_uk, shelter_en, shelter_m, sort)
values
  ('kyiv-pas', 'Київ-Пасажирський', 'Kyiv-Pasazhyrskyi', 'station', 'right', 50.4407, 30.4888,
   'Центральний вхід, біля табло', 'Main entrance, by the departure board',
   'Станція метро «Вокзальна»', 'Vokzalna metro station', 150, 1),
  ('kyiv-pas-south', 'Південний вокзал', 'South Terminal', 'station', 'right', 50.4390, 30.4826,
   'Вихід до площі, біля кас', 'Exit to the square, by the ticket offices',
   null, null, null, 2),
  ('m-dnipro', 'Дніпро', 'Dnipro', 'metro', 'right', 50.4412, 30.5594,
   'Біля виходу з метро на набережну', 'By the metro exit to the embankment',
   null, null, null, 3),
  ('m-hidropark', 'Гідропарк', 'Hidropark', 'metro', 'left', 50.4458, 30.5770,
   'Біля виходу з метро', 'By the metro exit',
   null, null, null, 4),
  ('m-livoberezhna', 'Лівобережна', 'Livoberezhna', 'metro', 'left', 50.4517, 30.5980,
   'Біля виходу до Броварського проспекту', 'By the exit to Brovarskyi Ave',
   null, null, null, 5),
  ('m-darnytsia', 'Дарниця', 'Darnytsia', 'metro', 'left', 50.4558, 30.6125,
   'Біля виходу з метро', 'By the metro exit',
   null, null, null, 6),
  ('m-vydubychi', 'Видубичі', 'Vydubychi', 'metro', 'right', 50.4022, 30.5602,
   'Біля автостанції', 'By the bus station',
   null, null, null, 7),
  ('m-osokorky', 'Осокорки', 'Osokorky', 'metro', 'left', 50.3953, 30.6162,
   'Біля виходу з метро', 'By the metro exit',
   null, null, null, 8),
  ('m-pochaina', 'Почайна', 'Pochaina', 'metro', 'right', 50.4859, 30.4977,
   'Біля виходу з метро', 'By the metro exit',
   null, null, null, 9)
on conflict (id) do update set
  name_uk = excluded.name_uk, name_en = excluded.name_en, lat = excluded.lat, lng = excluded.lng,
  meet_uk = excluded.meet_uk, meet_en = excluded.meet_en, shelter_uk = excluded.shelter_uk,
  shelter_en = excluded.shelter_en, shelter_m = excluded.shelter_m, sort = excluded.sort;
