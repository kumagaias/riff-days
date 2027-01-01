-- Artist names announced on each festival's official lineup page, read on 2027-01-02. Names only:
-- no photos, logos or descriptions. One name per line; the page is linked for changes.
alter table public.discovery_events add column lineup_url text check (lineup_url ~ '^https://');

update public.discovery_events set artists = 'Enfants
imase
EMNW
ENTH
キタニタツヤ
kurayamisaka
coldrain
コレサワ
sanetii
Sundae May Club
Tele
10-FEET
トップシークレットマン
NELKE
ひとひら
Fear, and Loathing in Las Vegas
HEY-SMITH
ヤバイTシャツ屋さん
yutori
礼賛
LEX
WurtS', lineup_url = 'https://vivalarock.jp/2027/artist/lineup.html', verified_on = '2027-01-02'
  where title = 'VIVA LA ROCK 2027';
update public.discovery_events set artists = '浅井健一
ACIDMAN
eastern youth
171
indigo la End
鬼の右腕
KANA-BOON
川内太鼓
川崎中学校吹奏楽部
奇妙礼太郎BAND
9mm Parabellum Bullet
go!go!vanillas
サニーデイ・サービス
サバシスター
THE BACK HORN
35.7
四星球
w.o.d.
This is LAST
10-FEET x G-FREAK FACTORY
Trooper Salute
西馬音内盆踊り
バチカン市国に愛されたい
ハルカミライ
Hump Back
People In The Box
HINONABE
04 Limited Sazabys
FUJIBASE
藤原美幸
みちのくプロレス
夢弦会
森山直太朗
ヤバイTシャツ屋さん
山中さわお＆ELPIS
Lupintic Six', lineup_url = 'https://arabaki.com/lineup/', verified_on = '2027-01-02'
  where title = 'ARABAKI ROCK FEST.27';
