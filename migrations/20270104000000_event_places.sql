-- Approximate venue positions (latitude, longitude), for sorting by distance in the browser.
alter table public.discovery_events add column places jsonb not null default '[]';

update public.discovery_events e set places = v.places::jsonb from (values
  ('FUJI ROCK FESTIVAL ''27', '[[36.79,138.78]]'),
  ('SUMMER SONIC 2027', '[[35.65,140.03],[34.81,135.53]]'),
  ('ROCK IN JAPAN FESTIVAL 2027', '[[35.57,140.12]]'),
  ('GREENROOM FESTIVAL 2027', '[[35.45,139.64],[34.68,135.19]]'),
  ('SYNCHRONICITY''27', '[[35.66,139.7]]'),
  ('ARABAKI ROCK FEST.27', '[[38.19,140.68]]'),
  ('京都大作戦2027（7/3-4・10-11）', '[[34.87,135.8]]'),
  ('Coachella Valley Music & Arts Festival', '[[33.68,-116.24]]'),
  ('Austin City Limits Music Festival', '[[30.27,-97.77]]'),
  ('Reading Festival', '[[51.47,-0.99]]'),
  ('Download Festival', '[[52.83,-1.38]]'),
  ('Isle of Wight Festival', '[[50.7,-1.29]]'),
  ('Glastonbury Festival', '[[51.16,-2.59]]'),
  ('Rock am Ring', '[[50.34,6.94]]'),
  ('Hurricane Festival', '[[53.17,9.5]]'),
  ('Southside Festival', '[[47.97,8.9]]'),
  ('Osheaga', '[[45.51,-73.53]]'),
  ('Golden Plains Nineteen', '[[-37.84,144.08]]'),
  ('WOMADelaide 2027', '[[-34.92,138.61]]'),
  ('Calgary Folk Music Festival', '[[51.06,-114.07]]'),
  ('Festival d''été de Québec', '[[46.81,-71.21]]'),
  ('Winnipeg Folk Festival', '[[50.03,-96.88]]'),
  ('Festival International de Jazz de Montréal', '[[45.51,-73.57]]')
) as v(title, places) where e.title = v.title;

-- Studios: the position of the station each one is listed under.
alter table public.catalog_studios add column places jsonb not null default '[]';

update public.catalog_studios s set places = v.places::jsonb from (values
  ('サウンドスタジオノア恵比寿', '[[35.647,139.71]]'),
  ('サウンドスタジオノア池袋', '[[35.73,139.711]]'),
  ('サウンドスタジオノア吉祥寺', '[[35.703,139.58]]'),
  ('サウンドスタジオノア秋葉原', '[[35.698,139.773]]'),
  ('BASS ON TOP 池袋西口店', '[[35.731,139.709]]'),
  ('BASS ON TOP 高田馬場店', '[[35.713,139.704]]'),
  ('BASS ON TOP 天王寺店', '[[34.646,135.514]]'),
  ('BASS ON TOP 心斎橋店', '[[34.675,135.501]]')
) as v(name, places) where s.name = v.name;
