-- Which part of Japan each festival is in, for the area filter. One show can be in two.
alter table public.discovery_events add column areas text[] not null default '{}'
  check (areas <@ array['hokkaido_tohoku','kanto','chubu','kansai','chugoku_shikoku','kyushu_okinawa']);

update public.discovery_events e set areas = v.areas::text[] from (values
  ('ARABAKI ROCK FEST.27', '{hokkaido_tohoku}'),
  ('JOIN ALIVE 2027', '{hokkaido_tohoku}'),
  ('FUJI ROCK FESTIVAL ''27', '{chubu}'),
  ('SUMMER SONIC 2027', '{kanto,kansai}'),
  ('ROCK IN JAPAN FESTIVAL 2027', '{kanto}'),
  ('GREENROOM FESTIVAL 2027', '{kanto,kansai}'),
  ('SYNCHRONICITY''27', '{kanto}'),
  ('JAPAN JAM 2027', '{kanto}'),
  ('VIVA LA ROCK 2027', '{kanto}'),
  ('京都大作戦2027（7/3-4・10-11）', '{kansai}'),
  ('MONSTER baSH 2027', '{chugoku_shikoku}')
) as v(title, areas) where e.title = v.title;
