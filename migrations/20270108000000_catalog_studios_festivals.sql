-- Facts (name, ward, station, room count) read on each chain's official page on 2027-01-02.
-- No descriptions, photos or logos are copied. Positions are approximate, those of the station.
insert into public.catalog_studios (country, city, station, name, features, booking_url, source_url, places, verified_on)
select 'JP', v.city, v.station, v.name, v.features, v.url, v.url, v.places::jsonb, date '2027-01-02' from (values
  ('東京都港区','赤坂駅','サウンドスタジオノア赤坂','','https://studionoah.jp/akasaka/','[[35.672,139.736]]'),
  ('東京都豊島区','高田馬場駅','サウンドスタジオノア高田馬場','','https://studionoah.jp/baba/','[[35.713,139.704]]'),
  ('東京都品川区','不動前駅','サウンドスタジオノア目黒不動前','','https://studionoah.jp/fudomae/','[[35.626,139.713]]'),
  ('東京都目黒区','学芸大学駅','サウンドスタジオノア学芸大','','https://studionoah.jp/gakudai/','[[35.629,139.685]]'),
  ('東京都中央区','銀座駅','サウンドスタジオノア銀座','','https://studionoah.jp/ginza/','[[35.672,139.765]]'),
  ('東京都渋谷区','原宿駅','サウンドスタジオノア原宿','','https://studionoah.jp/harajuku/','[[35.67,139.703]]'),
  ('東京都渋谷区','初台駅','サウンドスタジオノア初台','','https://studionoah.jp/hatsudai/','[[35.681,139.686]]'),
  ('東京都目黒区','池尻大橋駅','サウンドスタジオノア池尻大橋','','https://studionoah.jp/ikejiri/','[[35.651,139.684]]'),
  ('東京都目黒区','自由が丘駅','サウンドスタジオノア自由が丘','','https://studionoah.jp/jiyugaoka/','[[35.607,139.669]]'),
  ('東京都世田谷区','駒沢大学駅','サウンドスタジオノア駒沢','','https://studionoah.jp/komazawa/','[[35.633,139.661]]'),
  ('京都府京都市','河原町','サウンドスタジオノア四条河原町','','https://studionoah.jp/kyoto/','[[35.004,135.768]]'),
  ('東京都目黒区','中目黒駅','サウンドスタジオノア中目黒','','https://studionoah.jp/nakameguro/','[[35.644,139.699]]'),
  ('東京都中野区','中野駅','サウンドスタジオノア中野','','https://studionoah.jp/nakano/','[[35.706,139.666]]'),
  ('東京都中野区','野方駅','サウンドスタジオノア野方','','https://studionoah.jp/nogata/','[[35.72,139.653]]'),
  ('東京都千代田区','御茶ノ水駅','サウンドスタジオノア御茶ノ水','','https://studionoah.jp/ochanomizu/','[[35.7,139.765]]'),
  ('東京都世田谷区','三軒茶屋駅','サウンドスタジオノア三軒茶屋','','https://studionoah.jp/sancha/','[[35.644,139.67]]'),
  ('東京都渋谷区','渋谷駅','サウンドスタジオノア渋谷本店','','https://studionoah.jp/shibuya/','[[35.658,139.702]]'),
  ('東京都世田谷区','下北沢駅','サウンドスタジオノア下北沢','','https://studionoah.jp/shimokita/','[[35.661,139.667]]'),
  ('東京都新宿区','新宿駅','サウンドスタジオノア新宿','','https://studionoah.jp/shinjuku/','[[35.69,139.7]]'),
  ('東京都目黒区','都立大学駅','サウンドスタジオノア都立大','','https://studionoah.jp/toritsudai/','[[35.618,139.676]]'),
  ('東京都渋谷区','北参道駅','サウンドスタジオノア代々木','','https://studionoah.jp/yoyogi/','[[35.678,139.706]]'),
  ('東京都千代田区','秋葉原駅','BASS ON TOP 秋葉原昭和通り口店','8スタジオ','https://www.bassontop.co.jp/band/akihabara/','[[35.698,139.773]]'),
  ('大阪府大阪市北区','梅田駅','BASS ON TOP 大阪梅田店','8スタジオ・24時間営業','https://www.bassontop.co.jp/band/umeda/','[[34.704,135.5]]'),
  ('大阪府大阪市中央区','心斎橋駅','BASS ON TOP アメ村店','10スタジオ','https://www.bassontop.co.jp/band/amemura/','[[34.675,135.501]]'),
  ('大阪府大阪市浪速区','難波駅','BASS ON TOP なんば店','5スタジオ','https://www.bassontop.co.jp/band/namba/','[[34.664,135.501]]'),
  ('大阪府大阪市中央区','心斎橋駅','BASS ON TOP 東心斎橋店','6スタジオ','https://www.bassontop.co.jp/band/higashishinsaibashi/','[[34.675,135.501]]'),
  ('大阪府大阪市城東区','京橋駅','BASS ON TOP 京橋店','4スタジオ','https://www.bassontop.co.jp/band/kyobashi/','[[34.697,135.534]]'),
  ('大阪府堺市中区','深井駅','BASS ON TOP 堺 深井駅前店','4スタジオ','https://www.bassontop.co.jp/band/fukai/','[[34.529,135.497]]'),
  ('兵庫県神戸市中央区','三宮駅','BASS ON TOP 神戸三宮店','9スタジオ','https://www.bassontop.co.jp/band/sannomiya/','[[34.695,135.195]]'),
  ('兵庫県尼崎市','尼崎駅','BASS ON TOP 尼崎店','5スタジオ','https://www.bassontop.co.jp/band/amagasaki/','[[34.718,135.418]]'),
  ('兵庫県西宮市','甲東園駅','BASS ON TOP 西宮甲東園店','5スタジオ','https://www.bassontop.co.jp/band/kotoen/','[[34.76,135.355]]')
) as v(city, station, name, features, url, places);

insert into public.discovery_events (country, city, venue, title, kind, start_date, end_date, official_url, places, verified_on)
select 'JP', v.city, v.venue, v.title, 'festival', v.s::date, v.e::date, v.url, v.places::jsonb, date '2027-01-02' from (values
  ('千葉市','千葉市蘇我スポーツ公園','JAPAN JAM 2027','2027-05-01','2027-05-04','https://japanjam.jp/','[[35.57,140.12]]'),
  ('さいたま市','GMOアリーナさいたま','VIVA LA ROCK 2027','2027-05-02','2027-05-05','https://vivalarock.jp/2027/','[[35.89,139.63]]'),
  ('岩見沢市','','JOIN ALIVE 2027','2027-07-17','2027-07-18','https://www.joinalive.jp/','[[43.19,141.78]]')
) as v(city, venue, title, s, e, url, places);
