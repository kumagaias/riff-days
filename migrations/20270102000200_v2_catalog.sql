-- Facts read on the linked pages on 2027-01-01. Empty text means the page did not say.
-- Not availability: dates and rooms must be confirmed on the official page.
insert into public.catalog_studios (country, city, station, name, features, booking_url, source_url, verified_on)
select 'JP', v.city, v.station, v.name, v.features, v.booking, v.source, date '2027-01-01' from (values
  ('東京都渋谷区','恵比寿駅','サウンドスタジオノア恵比寿','バンドスタジオ14部屋','https://www.studionoah.jp/noahweb/webs/chart/ebisu/','https://studionoah.jp/ebisu/'),
  ('東京都豊島区','池袋駅','サウンドスタジオノア池袋','バンドスタジオ10部屋・ギター/ベースのレンタル','https://www.studionoah.jp/noahweb/webs/chart/ikebukuro/','https://studionoah.jp/ikebukuro/'),
  ('東京都武蔵野市','吉祥寺駅','サウンドスタジオノア吉祥寺','レンタル機材・レンタルロッカー','https://www.studionoah.jp/noahweb/webs/chart/kichijoji/','https://studionoah.jp/kichijoji/'),
  ('東京都千代田区','秋葉原駅','サウンドスタジオノア秋葉原','常設ドラムセット','https://www.studionoah.jp/noahweb/webs/chart/akihabara/','https://studionoah.jp/akihabara/'),
  ('','池袋駅','BASS ON TOP 池袋西口店','7スタジオ・24時間営業','https://studi-ol.com/shop/656','https://www.bassontop.co.jp/band/east.php'),
  ('','高田馬場','BASS ON TOP 高田馬場店','11スタジオ・24時間営業','https://studi-ol.com/shop/681','https://www.bassontop.co.jp/band/east.php'),
  ('','天王寺駅','BASS ON TOP 天王寺店','8スタジオ・24時間営業','https://studi-ol.com/shop/675','https://www.bassontop.co.jp/band/west.php'),
  ('','心斎橋駅','BASS ON TOP 心斎橋店','大部屋21帖・5スタジオ','https://studi-ol.com/shop/682','https://www.bassontop.co.jp/band/west.php')
) as v(city, station, name, features, booking, source);

insert into public.discovery_events (country, city, venue, title, kind, start_date, end_date, official_url, verified_on)
select v.country, v.city, v.venue, v.title, 'festival', v.s::date, v.e::date, v.url, date '2027-01-01' from (values
  ('JP','','苗場スキー場','FUJI ROCK FESTIVAL ''27','2027-07-23','2027-07-25','https://www.fujirockfestival.com/'),
  ('JP','東京・大阪','ZOZOマリンスタジアム＆幕張メッセ／万博記念公園','SUMMER SONIC 2027','2027-08-21','2027-08-22','https://www.summersonic.com/'),
  ('JP','千葉市','千葉市蘇我スポーツ公園','ROCK IN JAPAN FESTIVAL 2027','2027-09-11','2027-09-20','https://rijfes.jp/'),
  ('JP','横浜・神戸','横浜赤レンガ倉庫／神戸メリケンパーク','GREENROOM FESTIVAL 2027','2027-05-22','2027-05-30','https://greenroom.jp/'),
  ('JP','東京・渋谷','渋谷の複数会場','SYNCHRONICITY''27','2027-04-10','2027-04-11','https://synchronicity.tv/news/5204/'),
  ('US','','','Coachella Valley Music & Arts Festival','2027-04-09','2027-04-18','https://www.coachella.com/'),
  ('US','Austin','Zilker Park','Austin City Limits Music Festival','2027-10-01','2027-10-10','https://www.aclfestival.com/'),
  ('GB','Reading','Richfield Avenue','Reading Festival','2027-08-26','2027-08-29','https://www.readingfestival.com/'),
  ('GB','','Donington Park','Download Festival','2027-06-09','2027-06-13','https://www.downloadfestival.co.uk/'),
  ('GB','','','Isle of Wight Festival','2027-06-17','2027-06-20','https://www.isleofwightfestival.com/'),
  ('GB','','Worthy Farm','Glastonbury Festival','2027-06-23','2027-06-27','https://www.glastonburyfestivals.co.uk/info/'),
  ('DE','','Nürburgring','Rock am Ring','2027-06-04','2027-06-06','https://www.rock-am-ring.com/'),
  ('DE','Scheeßel','Eichenring','Hurricane Festival','2027-06-18','2027-06-20','https://www.hurricane.de/'),
  ('DE','Neuhausen ob Eck','','Southside Festival','2027-06-18','2027-06-20','https://www.southside.de/'),
  ('CA','','Parc Jean-Drapeau','Osheaga','2027-07-30','2027-08-01','https://www.osheaga.com/')
) as v(country, city, venue, title, s, e, url);
