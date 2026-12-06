-- =============================================================================
-- Review Archive: 開発用シードデータ
-- 作品・ユーザーはすべて架空のサンプルです。
-- デモユーザーのパスワードはすべて "password123"
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_user(p_id uuid, p_email text, p_username text, p_display text, p_bio text)
returns void
language plpgsql
as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('password123', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', p_username, 'display_name', p_display),
    now() - interval '400 days', now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), p_id, p_id::text,
    jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  update public.profiles set bio = p_bio, created_at = now() - interval '400 days' where id = p_id;
end;
$$;

select pg_temp.seed_user('11111111-1111-1111-1111-111111111111', 'demo@example.com',  'demo',  'デモユーザー', 'Review Archive のデモアカウントです。SF と群像劇が好き。');
select pg_temp.seed_user('22222222-2222-2222-2222-222222222222', 'aoi@example.com',   'aoi',   '葵',   '漫画とアニメを中心に年間200作品くらい記録しています。');
select pg_temp.seed_user('33333333-3333-3333-3333-333333333333', 'ren@example.com',   'ren',   '蓮',   '映画館に週2で通う映画好き。ミニシアター系多め。');
select pg_temp.seed_user('44444444-4444-4444-4444-444444444444', 'mio@example.com',   'mio',   'みお', 'RPG とインディーゲームが好き。積みゲー消化中。');
select pg_temp.seed_user('55555555-5555-5555-5555-555555555555', 'kaito@example.com', 'kaito', 'カイト', '小説・ミステリー読み。感想は長くなりがち。');

update public.profiles set role = 'admin' where username = 'demo';

-- ---------------------------------------------------------------------------
-- Works（すべて架空の作品）
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_work(
  p_media text, p_title text, p_aliases text[], p_synopsis text, p_release date,
  p_status public.work_status, p_details jsonb, p_creators text[][], p_tags text[],
  p_owner uuid default '11111111-1111-1111-1111-111111111111'
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
  v_cid uuid;
  v_tid uuid;
  i int;
  t text;
begin
  insert into public.works (media_type, title, aliases, synopsis, release_date, status, details, created_by, created_at)
  values (p_media, p_title, p_aliases, p_synopsis, p_release, p_status, p_details, p_owner,
          now() - (random() * interval '300 days'))
  returning id into v_id;

  if p_creators is not null then
    for i in 1 .. array_length(p_creators, 1) loop
      select id into v_cid from public.creators where lower(name) = lower(p_creators[i][1]);
      if v_cid is null then
        insert into public.creators (name) values (p_creators[i][1]) returning id into v_cid;
      end if;
      insert into public.work_creators (work_id, creator_id, role, sort_order)
      values (v_id, v_cid, p_creators[i][2], i) on conflict do nothing;
      v_cid := null;
    end loop;
  end if;

  foreach t in array p_tags loop
    select id into v_tid from public.tags where lower(name) = lower(t);
    if v_tid is null then
      insert into public.tags (name) values (t) returning id into v_tid;
    end if;
    insert into public.work_tags (work_id, tag_id) values (v_id, v_tid) on conflict do nothing;
    v_tid := null;
  end loop;

  return v_id;
end;
$$;

-- 漫画
select pg_temp.seed_work('manga', '星降る図書館の司書', array['Librarian of the Falling Stars', '星司書'],
  '夜ごと星が降り積もる図書館で、星に刻まれた「誰かの記憶」を整理する見習い司書ルカ。ある日、まだ誰の記憶でもない星を拾ったことから、図書館の秘密に触れていく。',
  '2019-04-10', 'completed',
  '{"publisher":"架空書房","magazine":"月刊ファンタジア","volumes":14}',
  array[array['月島ひより','author']], array['ファンタジー','ヒューマンドラマ','完結済み']);
select pg_temp.seed_work('manga', 'ネオン街のラーメン探偵', array['Neon Ramen Detective'],
  '屋台ラーメン店主にして元刑事の大河原。スープの味の変化から事件の匂いを嗅ぎ分け、近未来都市の路地裏の謎を解く。',
  '2021-09-01', 'ongoing',
  '{"publisher":"夜光社","magazine":"週刊ヤングストリート","volumes":9}',
  array[array['黒瀬タクミ','author'], array['間宮サキ','artist']], array['ミステリー','SF','グルメ']);
select pg_temp.seed_work('manga', '放課後マウンテンクラブ', array['After School Mountain Club'],
  '廃部寸前の登山部に入部した4人の女子高生が、地元の低山から始めて北アルプス縦走を目指す青春ストーリー。',
  '2020-06-15', 'completed',
  '{"publisher":"若葉出版","magazine":"コミック青空","volumes":8}',
  array[array['小鳥遊まこ','author']], array['日常','青春','スポーツ']);
select pg_temp.seed_work('manga', '鋼鉄のアルケミア', array['Alchemia of Steel'],
  '錬金術が産業化した大陸で、禁じられた「魂の錬成」の痕跡を追う兄妹の旅。重厚な世界観と緻密なバトルで描くダークファンタジー。',
  '2016-02-20', 'completed',
  '{"publisher":"架空書房","magazine":"月刊ファンタジア","volumes":27}',
  array[array['荒木ジン','author']], array['ファンタジー','バトル','ダーク']);
select pg_temp.seed_work('manga', '君と書く最終回', array['The Last Chapter We Write'],
  '担当編集と新人漫画家。締め切りと打ち切りの危機を乗り越えながら、二人三脚で「最終回」を目指すお仕事ラブコメ。',
  '2023-01-12', 'ongoing',
  '{"publisher":"若葉出版","magazine":"コミック青空","volumes":5}',
  array[array['桜井ユウ','author']], array['ラブコメ','お仕事','青春']);

-- アニメ
select pg_temp.seed_work('anime', '蒼穹のレゾナンス', array['Resonance of the Azure Sky'],
  '空に浮かぶ群島国家で、歌で飛行艇を操る「共鳴士」の少女たち。戦争の影が迫る中、彼女たちは歌の本当の意味を知る。',
  '2022-10-05', 'completed',
  '{"episodes":24,"season":"2022年秋","aired_to":"2023-03-22"}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio'], array['藤原ノゾミ','composer']],
  array['SF','音楽','群像劇','オリジナル']);
select pg_temp.seed_work('anime', 'となりの妖怪あやかし荘', array['Ayakashi Apartment Next Door'],
  '家賃1万円の格安アパートの住人は全員妖怪だった。新米大家になった大学生と妖怪たちのほのぼの共同生活。',
  '2023-04-07', 'completed',
  '{"episodes":12,"season":"2023年春","aired_to":"2023-06-23"}',
  array[array['山本ちあき','director'], array['アニメーション工房こもれび','studio']],
  array['日常','コメディ','ファンタジー']);
select pg_temp.seed_work('anime', 'ゼロ・フロンティア', array['Zero Frontier'],
  '人類最後の移民船で目覚めた少年は、自分以外の乗員が全員AIに置き換えられていることに気づく。',
  '2024-01-10', 'completed',
  '{"episodes":13,"season":"2024年冬","aired_to":"2024-04-03"}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio']],
  array['SF','サスペンス','オリジナル']);
select pg_temp.seed_work('anime', '星降る図書館の司書（TVアニメ）', array['Librarian of the Falling Stars (TV)'],
  '同名漫画のアニメ化作品。原作の美しい星空の描写を、手描きと3DCGを融合させた映像で表現。',
  '2024-07-03', 'completed',
  '{"episodes":12,"season":"2024年夏","aired_to":"2024-09-25"}',
  array[array['中村ひかる','director'], array['アニメーション工房こもれび','studio'], array['月島ひより','original']],
  array['ファンタジー','ヒューマンドラマ','原作あり']);
select pg_temp.seed_work('anime', 'リングサイド・ブルース', array['Ringside Blues'],
  '引退したボクサーが地方ジムのトレーナーとして再起する。泥臭くも熱いスポーツドラマ。',
  '2025-10-02', 'ongoing',
  '{"episodes":24,"season":"2025年秋"}',
  array[array['岩田リョウ','director'], array['ノースライト','studio']],
  array['スポーツ','ヒューマンドラマ']);

-- 映画
select pg_temp.seed_work('movie', '最後の夏、灯台で', array['The Last Summer at the Lighthouse'],
  '閉鎖が決まった離島の灯台。最後の灯台守とその孫が過ごす、ひと夏の静かな物語。',
  '2021-08-06', 'completed',
  '{"runtime":118,"country":"日本","cast":["佐伯修","水野まどか"]}',
  array[array['朝倉ミナト','director']], array['ヒューマンドラマ','家族','ミニシアター']);
select pg_temp.seed_work('movie', 'クロノ・ハイスト', array['Chrono Heist'],
  '時間を10秒だけ巻き戻せる装置を手に入れた窃盗団が、難攻不落の美術館に挑むタイムループ・ケイパー。',
  '2023-03-17', 'completed',
  '{"runtime":131,"country":"アメリカ","cast":["Alex Rivera","Mina Park"]}',
  array[array['Daniel Brooks','director']], array['SF','アクション','クライム']);
select pg_temp.seed_work('movie', '雨音のワルツ', array['Waltz of the Raindrops'],
  '雨の日にだけ開くダンス教室。不器用な中年男性と若き講師が、ワルツを通して人生を取り戻していく。',
  '2022-06-10', 'completed',
  '{"runtime":104,"country":"日本","cast":["高橋誠一","白石あかり"]}',
  array[array['藤堂ゆかり','director']], array['ヒューマンドラマ','音楽','ロマンス']);
select pg_temp.seed_work('movie', 'ディープ・ブルー・サイレンス', array['Deep Blue Silence'],
  '深海探査基地で起きた通信途絶。救助に向かったチームが見たものは――。密室サスペンスの傑作。',
  '2024-11-22', 'completed',
  '{"runtime":112,"country":"イギリス","cast":["Emma Hale","Tom Okafor"]}',
  array[array['Sarah Whitfield','director']], array['サスペンス','ホラー','SF']);
select pg_temp.seed_work('movie', '劇場版 蒼穹のレゾナンス -約束の空-', array['Resonance of the Azure Sky: The Movie'],
  'TVシリーズの3年後を描く完全新作劇場版。',
  '2025-08-08', 'completed',
  '{"runtime":125,"country":"日本","cast":[]}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio']], array['SF','音楽','劇場版']);

-- ゲーム
select pg_temp.seed_work('game', 'エーテル・クロニクル', array['Aether Chronicle'],
  '空中大陸を巡るオープンワールドRPG。天候と時間で変化する生態系と、選択で分岐する重厚なストーリー。',
  '2022-11-18', 'completed',
  '{"platforms":["PC","PS5","Switch"],"game_genre":"オープンワールドRPG","play_time":80}',
  array[array['ルミナスワークス','developer'], array['佐藤ケンジ','director']],
  array['RPG','ファンタジー','オープンワールド']);
select pg_temp.seed_work('game', 'ピクセル農園ものがたり', array['Pixel Farm Story'],
  '祖父の残した荒れた農園を立て直すスローライフ・シミュレーション。季節ごとのイベントと住民との交流が魅力。',
  '2021-03-25', 'completed',
  '{"platforms":["PC","Switch","iOS","Android"],"game_genre":"シミュレーション","play_time":60}',
  array[array['Tiny Acorn Games','developer']], array['スローライフ','シミュレーション','インディー']);
select pg_temp.seed_work('game', 'ネオン・ローグ', array['Neon Rogue'],
  'サイバーパンク都市を舞台にした高難度ローグライクアクション。死ぬたびに街の構造が変わる。',
  '2023-08-30', 'completed',
  '{"platforms":["PC","PS5","Xbox"],"game_genre":"ローグライク","play_time":40}',
  array[array['Glitch Garden','developer']], array['アクション','ローグライク','インディー','SF']);
select pg_temp.seed_work('game', '迷宮探偵カナエ', array['Labyrinth Detective Kanae'],
  '館に閉じ込められた探偵が、証拠を集めて推理する本格ミステリーアドベンチャー。全5章。',
  '2024-05-16', 'completed',
  '{"platforms":["Switch","PC"],"game_genre":"アドベンチャー","play_time":25}',
  array[array['夜更かし堂','developer'], array['神崎ゆう','director']], array['ミステリー','アドベンチャー']);
select pg_temp.seed_work('game', 'スターダスト・リーグ', array['Stardust League'],
  '5対5の宇宙船チーム対戦ゲーム。基本プレイ無料で、シーズンごとに新機体が追加される。',
  '2025-02-14', 'ongoing',
  '{"platforms":["PC","PS5"],"game_genre":"対戦アクション"}',
  array[array['Orbit Nine','developer']], array['対戦','SF','オンライン']);

-- 小説
select pg_temp.seed_work('novel', '硝子の街の殺人', array['Murder in the Glass City'],
  'すべての建物がガラスでできた実験都市で起きた密室殺人。見えているのに見えない真相とは。',
  '2018-10-20', 'completed',
  '{"publisher":"文鳥社","pages":412,"volumes":1,"isbn":"978-4-0000-0001-1"}',
  array[array['氷室礼','author']], array['ミステリー','本格','密室']);
select pg_temp.seed_work('novel', '千年樹の約束', array['Promise of the Thousand-Year Tree'],
  '千年に一度だけ花を咲かせる樹を巡り、時代を超えて紡がれる三つの恋の物語。',
  '2020-03-05', 'completed',
  '{"publisher":"若葉出版","pages":356,"volumes":1}',
  array[array['春野しずく','author']], array['ロマンス','ファンタジー','ヒューマンドラマ']);
select pg_temp.seed_work('novel', '異世界の図書委員は本を守りたい', array['Isekai Library Committee'],
  '異世界に転生した図書委員が、焚書が進む王国で本を守るため奮闘するライトファンタジー。',
  '2021-07-25', 'ongoing',
  '{"publisher":"夜光社","label":"夜光ノベルズ","volumes":7}',
  array[array['雪村トオル','author'], array['ミカゲ','artist']], array['ファンタジー','異世界','ライトノベル']);
select pg_temp.seed_work('novel', '火星の庭師', array['The Gardener of Mars'],
  'テラフォーミング初期の火星で、たった一人で植物を育てる庭師ロボットの百年。',
  '2023-09-14', 'completed',
  '{"publisher":"文鳥社","pages":288,"volumes":1}',
  array[array['蒼井ハル','author']], array['SF','ヒューマンドラマ']);
select pg_temp.seed_work('novel', '深夜二時の喫茶店', array['The 2AM Café'],
  '深夜二時にだけ開く喫茶店を訪れる、眠れない人々の短編連作集。',
  '2024-02-02', 'completed',
  '{"publisher":"若葉出版","pages":240,"volumes":1}',
  array[array['春野しずく','author']], array['日常','短編集','ヒューマンドラマ']);

-- ---------------------------------------------------------------------------
-- Reviews / Library / Follows / Likes / Comments
-- ---------------------------------------------------------------------------
do $$
declare
  v_users uuid[] := array[
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333',
    '44444444-4444-4444-4444-444444444444',
    '55555555-5555-5555-5555-555555555555']::uuid[];
  v_titles text[] := array[
    '期待以上の傑作', '何度でも見返したい', '世界観が素晴らしい', '後半の展開に震えた',
    '好みは分かれるかも', 'キャラクターが魅力的', '静かに心に残る', 'もう少し尺が欲しかった',
    '名作の風格', '気軽に楽しめる'];
  v_bodies text[] := array[
    '序盤はゆっくりとした立ち上がりですが、中盤以降の伏線回収が見事でした。登場人物それぞれの選択に説得力があり、最後まで目が離せませんでした。',
    '映像（絵）の美しさがまず印象的。テーマは重めですが、ところどころに挟まるユーモアのおかげで重くなりすぎず、バランスが良かったです。',
    '設定の作り込みが細かく、読み（観）返すたびに新しい発見があります。説明しすぎない語り口も好み。',
    '正直、前評判ほどではなかったかな…という印象。ただ一部のシーンは間違いなく名シーンで、そこだけでも体験する価値はあります。',
    '主人公の成長物語として王道ながら丁寧。サブキャラクターのエピソードがどれも良く、群像劇としても楽しめました。',
    'テンポが良く一気に楽しめました。難しいことを考えずに楽しめるエンタメとして満点。',
    '音楽・演出が作品の雰囲気にぴったり。終盤のある場面では思わず泣いてしまいました。',
    '細部まで丁寧に作られているのが伝わってくる作品。万人向けではないけれど、刺さる人には深く刺さると思います。'];
  v_work record;
  v_user uuid;
  v_idx int := 0;
  v_rating int;
  v_statuses public.library_status[] := array['planned','in_progress','completed','on_hold','dropped']::public.library_status[];
begin
  for v_work in select id, media_type from public.works order by title loop
    v_idx := v_idx + 1;
    for i in 1 .. 5 loop
      v_user := v_users[i];
      -- 作品ごと・ユーザーごとに決定的にレビュー有無を決める
      if (abs(hashtext(v_work.media_type || i::text || v_idx::text)) % 10) < 6 then
        v_rating := 4 + abs(hashtext(i::text || v_idx::text || 'rating')) % 7;
        insert into public.reviews (work_id, user_id, rating, title, body, has_spoilers, created_at)
        values (
          v_work.id, v_user, v_rating,
          v_titles[1 + ((v_idx + i) % array_length(v_titles, 1))],
          v_bodies[1 + ((v_idx * 3 + i) % array_length(v_bodies, 1))],
          ((v_idx + i) % 7 = 0),
          now() - ((v_idx * 11 + i * 17) % 330) * interval '1 day' - (i * interval '1 hour')
        );
        update public.library_entries
          set is_favorite = (v_rating >= 9),
              finished_on = (now() - ((v_idx * 11 + i * 17) % 330) * interval '1 day')::date,
              progress = case v_work.media_type when 'game' then 30 + (v_idx % 50) else null end
          where user_id = v_user and work_id = v_work.id;
      elsif ((v_idx + i) % 2) = 0 then
        insert into public.library_entries (user_id, work_id, status, progress)
        values (v_user, v_work.id, v_statuses[1 + ((v_idx + i) % 5)],
                case when v_statuses[1 + ((v_idx + i) % 5)] = 'in_progress' then 1 + (v_idx % 6) end)
        on conflict do nothing;
      end if;
    end loop;
  end loop;

  -- シードで created_at を過去日付にしたため updated_at も揃える（「編集済み」表示を避ける）
  update public.reviews set updated_at = created_at;

  -- library_entries.updated_at / created_at をレビュー日時に合わせる
  update public.library_entries le
     set created_at = r.created_at, updated_at = r.created_at
    from public.reviews r
   where r.user_id = le.user_id and r.work_id = le.work_id;

  -- follows
  insert into public.follows (follower_id, following_id) values
    (v_users[1], v_users[2]), (v_users[1], v_users[3]), (v_users[1], v_users[5]),
    (v_users[2], v_users[1]), (v_users[2], v_users[4]),
    (v_users[3], v_users[1]), (v_users[3], v_users[2]),
    (v_users[4], v_users[2]), (v_users[4], v_users[5]),
    (v_users[5], v_users[1]), (v_users[5], v_users[3]);

  -- likes（自分以外のレビューに）
  insert into public.review_likes (review_id, user_id)
  select r.id, u.uid
  from public.reviews r
  cross join unnest(v_users) as u(uid)
  where u.uid <> r.user_id
    and (abs(hashtext(r.id::text || u.uid::text)) % 3) = 0;

  -- comments
  insert into public.review_comments (review_id, user_id, body, created_at)
  select r.id, u.uid,
         (array['わかります！自分も同じところで泣きました。',
                '読んでみたくなりました。ライブラリに追加します。',
                '鋭い考察ですね。その視点はなかったです。',
                '後半の展開、本当に良かったですよね。'])[1 + abs(hashtext(r.id::text || u.uid::text)) % 4],
         r.created_at + interval '6 hours'
  from public.reviews r
  cross join unnest(v_users) as u(uid)
  where u.uid <> r.user_id
    and (abs(hashtext(u.uid::text || r.id::text)) % 6) = 0;

  -- シード由来の通知は既読にしておき、最新の数件だけ未読に
  update public.notifications set is_read = true;
  update public.notifications set is_read = false
   where id in (select id from public.notifications
                 where recipient_id = v_users[1]
                 order by created_at desc limit 3);
end;
$$;
