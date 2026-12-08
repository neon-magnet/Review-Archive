-- =============================================================================
-- Review Archive: 開発用シードデータ（サンプルデータ）
--
-- * 作品・ユーザー・レビューはすべて架空のサンプルです。
-- * 作品には works.is_sample = true を設定し、画面上に「サンプル」バッジを表示します。
--   本番環境では投入しないでください（supabase db push はシードを実行しません）。
-- * デモユーザーのパスワードはすべて "password123"
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_user(p_id uuid, p_email text, p_username text, p_display text, p_bio text,
                                             p_public boolean default true)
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
    now() - interval '800 days', now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), p_id, p_id::text,
    jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  update public.profiles set bio = p_bio, is_public = p_public, created_at = now() - interval '800 days' where id = p_id;
end;
$$;

select pg_temp.seed_user('11111111-1111-1111-1111-111111111111', 'demo@example.com',  'demo',  'デモユーザー', 'Review Archive のデモアカウント（管理者）です。SF と群像劇が好き。');
select pg_temp.seed_user('22222222-2222-2222-2222-222222222222', 'aoi@example.com',   'aoi',   '葵',   '漫画とアニメを中心に年間200作品くらい記録しています。');
select pg_temp.seed_user('33333333-3333-3333-3333-333333333333', 'ren@example.com',   'ren',   '蓮',   '映画館に週2で通う映画好き。ミニシアター系多め。');
select pg_temp.seed_user('44444444-4444-4444-4444-444444444444', 'mio@example.com',   'mio',   'みお', 'RPG とインディーゲームが好き。積みゲー消化中。');
select pg_temp.seed_user('55555555-5555-5555-5555-555555555555', 'kaito@example.com', 'kaito', 'カイト', '小説・ミステリー読み。感想は長くなりがち。');
select pg_temp.seed_user('66666666-6666-6666-6666-666666666666', 'sora@example.com',  'sora',  'そら', 'アニメ・映画を広く浅く。');
select pg_temp.seed_user('77777777-7777-7777-7777-777777777777', 'yuki@example.com',  'yuki',  'ゆき', '積読と積みゲーが趣味です。');
-- 非公開プロフィール（本人と管理者以外はレビュー・ライブラリを閲覧できない）
select pg_temp.seed_user('88888888-8888-8888-8888-888888888888', 'hina@example.com',  'hina',  'ひな', '非公開アカウントのサンプルです。', false);

update public.profiles set role = 'admin' where username = 'demo';

-- ---------------------------------------------------------------------------
-- Works（すべて架空の作品。is_sample = true）
--   p_creators: array[array[name, role], ...]
--   p_genres:   genres.slug の配列
-- ---------------------------------------------------------------------------
create or replace function pg_temp.seed_work(
  p_category text, p_title text, p_original text, p_aliases text[], p_description text, p_release date,
  p_status public.work_status, p_metadata jsonb, p_creators text[][], p_genres text[], p_tags text[]
)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
  v_cid uuid;
  i int;
  t text;
begin
  insert into public.works (category, title, original_title, aliases, description, release_date, status, metadata,
                            is_sample, created_by, created_at)
  values (p_category, p_title, p_original, p_aliases, p_description, p_release, p_status, p_metadata,
          true, '11111111-1111-1111-1111-111111111111',
          now() - (abs(hashtext(p_title)) % 600) * interval '1 day')
  returning id into v_id;

  for i in 1 .. coalesce(array_length(p_creators, 1), 0) loop
    select id into v_cid from public.creators where lower(name) = lower(p_creators[i][1]);
    if v_cid is null then
      insert into public.creators (name) values (p_creators[i][1]) returning id into v_cid;
    end if;
    insert into public.work_creators (work_id, creator_id, role, sort_order)
    values (v_id, v_cid, p_creators[i][2], i) on conflict do nothing;
    v_cid := null;
  end loop;

  insert into public.work_genres (work_id, genre_id)
  select v_id, g.id from public.genres g where g.slug = any (p_genres);

  foreach t in array p_tags loop
    insert into public.work_tags (work_id, tag_id) values (v_id, public.ensure_tag(t)) on conflict do nothing;
  end loop;

  return v_id;
end;
$$;

-- 漫画
select pg_temp.seed_work('manga', '星降る図書館の司書', null, array['Librarian of the Falling Stars', '星司書'],
  '夜ごと星が降り積もる図書館で、星に刻まれた「誰かの記憶」を整理する見習い司書ルカ。ある日、まだ誰の記憶でもない星を拾ったことから、図書館の秘密に触れていく。',
  '2019-04-10', 'completed',
  '{"publisher":"架空書房","magazine":"月刊ファンタジア","volumes":14,"serialization":"completed"}',
  array[array['月島ひより','author']], array['fantasy','drama'], array['完結済み','泣ける']);
select pg_temp.seed_work('manga', 'ネオン街のラーメン探偵', null, array['Neon Ramen Detective'],
  '屋台ラーメン店主にして元刑事の大河原。スープの味の変化から事件の匂いを嗅ぎ分け、近未来都市の路地裏の謎を解く。',
  '2021-09-01', 'ongoing',
  '{"publisher":"夜光社","magazine":"週刊ヤングストリート","volumes":9,"serialization":"ongoing"}',
  array[array['黒瀬タクミ','author'], array['間宮サキ','artist']], array['mystery','sci-fi'], array['グルメ','バディもの']);
select pg_temp.seed_work('manga', '放課後マウンテンクラブ', null, array['After School Mountain Club'],
  '廃部寸前の登山部に入部した4人の女子高生が、地元の低山から始めて北アルプス縦走を目指す青春ストーリー。',
  '2020-06-15', 'completed',
  '{"publisher":"若葉出版","magazine":"コミック青空","volumes":8,"serialization":"completed"}',
  array[array['小鳥遊まこ','author']], array['slice-of-life','sports'], array['青春','完結済み']);
select pg_temp.seed_work('manga', '鋼鉄のアルケミア', null, array['Alchemia of Steel'],
  '錬金術が産業化した大陸で、禁じられた「魂の錬成」の痕跡を追う兄妹の旅。重厚な世界観と緻密なバトルで描くダークファンタジー。',
  '2016-02-20', 'completed',
  '{"publisher":"架空書房","magazine":"月刊ファンタジア","volumes":27,"serialization":"completed"}',
  array[array['荒木ジン','author']], array['fantasy','action'], array['バトル','ダーク','完結済み']);
select pg_temp.seed_work('manga', '君と書く最終回', null, array['The Last Chapter We Write'],
  '担当編集と新人漫画家。締め切りと打ち切りの危機を乗り越えながら、二人三脚で「最終回」を目指すお仕事ラブコメ。',
  '2026-01-12', 'ongoing',
  '{"publisher":"若葉出版","magazine":"コミック青空","volumes":3,"serialization":"ongoing"}',
  array[array['桜井ユウ','author']], array['romance','comedy'], array['お仕事','青春']);

-- アニメ
select pg_temp.seed_work('anime', '蒼穹のレゾナンス', null, array['Resonance of the Azure Sky'],
  '空に浮かぶ群島国家で、歌で飛行艇を操る「共鳴士」の少女たち。戦争の影が迫る中、彼女たちは歌の本当の意味を知る。',
  '2022-10-05', 'completed',
  '{"episodes":24,"season":"2022年秋","aired_from":"2022-10-05","aired_to":"2023-03-22"}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio'], array['藤原ノゾミ','composer']],
  array['sci-fi','music','drama'], array['群像劇','オリジナル']);
select pg_temp.seed_work('anime', 'となりの妖怪あやかし荘', null, array['Ayakashi Apartment Next Door'],
  '家賃1万円の格安アパートの住人は全員妖怪だった。新米大家になった大学生と妖怪たちのほのぼの共同生活。',
  '2023-04-07', 'completed',
  '{"episodes":12,"season":"2023年春","aired_from":"2023-04-07","aired_to":"2023-06-23"}',
  array[array['山本ちあき','director'], array['アニメーション工房こもれび','studio']],
  array['slice-of-life','comedy','fantasy'], array['癒し']);
select pg_temp.seed_work('anime', 'ゼロ・フロンティア', null, array['Zero Frontier'],
  '人類最後の移民船で目覚めた少年は、自分以外の乗員が全員AIに置き換えられていることに気づく。',
  '2024-01-10', 'completed',
  '{"episodes":13,"season":"2024年冬","aired_from":"2024-01-10","aired_to":"2024-04-03"}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio']],
  array['sci-fi','suspense'], array['オリジナル','考察']);
select pg_temp.seed_work('anime', '星降る図書館の司書（TVアニメ）', null, array['Librarian of the Falling Stars (TV)'],
  '同名漫画のアニメ化作品。原作の美しい星空の描写を、手描きと3DCGを融合させた映像で表現。',
  '2024-07-03', 'completed',
  '{"episodes":12,"season":"2024年夏","aired_from":"2024-07-03","aired_to":"2024-09-25"}',
  array[array['中村ひかる','director'], array['アニメーション工房こもれび','studio'], array['月島ひより','original']],
  array['fantasy','drama'], array['原作あり','泣ける']);
select pg_temp.seed_work('anime', 'リングサイド・ブルース', null, array['Ringside Blues'],
  '引退したボクサーが地方ジムのトレーナーとして再起する。泥臭くも熱いスポーツドラマ。',
  '2026-04-02', 'ongoing',
  '{"episodes":24,"season":"2026年春","aired_from":"2026-04-02"}',
  array[array['岩田リョウ','director'], array['ノースライト','studio']],
  array['sports','drama'], array['熱血']);

-- 映画
select pg_temp.seed_work('movie', '最後の夏、灯台で', null, array['The Last Summer at the Lighthouse'],
  '閉鎖が決まった離島の灯台。最後の灯台守とその孫が過ごす、ひと夏の静かな物語。',
  '2021-08-06', 'completed',
  '{"runtime":118,"country":"日本","cast":["佐伯修","水野まどか"]}',
  array[array['朝倉ミナト','director']], array['drama'], array['家族','ミニシアター','泣ける']);
select pg_temp.seed_work('movie', 'クロノ・ハイスト', 'Chrono Heist', array[]::text[],
  '時間を10秒だけ巻き戻せる装置を手に入れた窃盗団が、難攻不落の美術館に挑むタイムループ・ケイパー。',
  '2023-03-17', 'completed',
  '{"runtime":131,"country":"アメリカ","cast":["Alex Rivera","Mina Park"]}',
  array[array['Daniel Brooks','director']], array['sci-fi','action'], array['クライム','タイムループ']);
select pg_temp.seed_work('movie', '雨音のワルツ', null, array['Waltz of the Raindrops'],
  '雨の日にだけ開くダンス教室。不器用な中年男性と若き講師が、ワルツを通して人生を取り戻していく。',
  '2022-06-10', 'completed',
  '{"runtime":104,"country":"日本","cast":["高橋誠一","白石あかり"]}',
  array[array['藤堂ゆかり','director']], array['drama','music','romance'], array['大人向け']);
select pg_temp.seed_work('movie', 'ディープ・ブルー・サイレンス', 'Deep Blue Silence', array[]::text[],
  '深海探査基地で起きた通信途絶。救助に向かったチームが見たものは――。密室サスペンスの傑作。',
  '2024-11-22', 'completed',
  '{"runtime":112,"country":"イギリス","cast":["Emma Hale","Tom Okafor"]}',
  array[array['Sarah Whitfield','director']], array['suspense','horror','sci-fi'], array['密室']);
select pg_temp.seed_work('movie', '劇場版 蒼穹のレゾナンス -約束の空-', null, array['Resonance of the Azure Sky: The Movie'],
  'TVシリーズの3年後を描く完全新作劇場版。',
  '2026-08-08', 'completed',
  '{"runtime":125,"country":"日本","cast":[]}',
  array[array['宮下ケイ','director'], array['スタジオ彩雲','studio']], array['sci-fi','music'], array['劇場版']);

-- ゲーム（開発会社・発売元は制作者として登録）
select pg_temp.seed_work('game', 'エーテル・クロニクル', null, array['Aether Chronicle'],
  '空中大陸を巡るオープンワールドRPG。天候と時間で変化する生態系と、選択で分岐する重厚なストーリー。',
  '2022-11-18', 'completed',
  '{"platforms":["PC","PS5","Switch"],"players":"1人","play_time":80}',
  array[array['ルミナスワークス','developer'], array['ステラパブリッシング','publisher'], array['佐藤ケンジ','director']],
  array['rpg','fantasy','adventure'], array['オープンワールド']);
select pg_temp.seed_work('game', 'ピクセル農園ものがたり', null, array['Pixel Farm Story'],
  '祖父の残した荒れた農園を立て直すスローライフ・シミュレーション。季節ごとのイベントと住民との交流が魅力。',
  '2021-03-25', 'completed',
  '{"platforms":["PC","Switch","iOS","Android"],"players":"1〜4人","play_time":60}',
  array[array['Tiny Acorn Games','developer'], array['Tiny Acorn Games','publisher']],
  array['simulation','slice-of-life'], array['スローライフ','インディー']);
select pg_temp.seed_work('game', 'ネオン・ローグ', 'Neon Rogue', array[]::text[],
  'サイバーパンク都市を舞台にした高難度ローグライクアクション。死ぬたびに街の構造が変わる。',
  '2023-08-30', 'completed',
  '{"platforms":["PC","PS5","Xbox"],"players":"1人","play_time":40}',
  array[array['Glitch Garden','developer'], array['Night Owl Publishing','publisher']],
  array['action','sci-fi'], array['ローグライク','インディー','高難度']);
select pg_temp.seed_work('game', '迷宮探偵カナエ', null, array['Labyrinth Detective Kanae'],
  '館に閉じ込められた探偵が、証拠を集めて推理する本格ミステリーアドベンチャー。全5章。',
  '2024-05-16', 'completed',
  '{"platforms":["Switch","PC"],"players":"1人","play_time":25}',
  array[array['夜更かし堂','developer'], array['夜更かし堂','publisher'], array['神崎ゆう','director']],
  array['mystery','adventure'], array['推理']);
select pg_temp.seed_work('game', 'スターダスト・リーグ', 'Stardust League', array[]::text[],
  '5対5の宇宙船チーム対戦ゲーム。基本プレイ無料で、シーズンごとに新機体が追加される。',
  '2026-02-14', 'ongoing',
  '{"platforms":["PC","PS5"],"players":"1〜10人（オンライン）"}',
  array[array['Orbit Nine','developer'], array['Orbit Nine','publisher']],
  array['action','sci-fi'], array['対戦','オンライン']);

-- 小説
select pg_temp.seed_work('novel', '硝子の街の殺人', null, array['Murder in the Glass City'],
  'すべての建物がガラスでできた実験都市で起きた密室殺人。見えているのに見えない真相とは。',
  '2018-10-20', 'completed',
  '{"publisher":"文鳥社","pages":412,"series":"硝子の街シリーズ 第1作"}',
  array[array['氷室礼','author']], array['mystery'], array['本格','密室']);
select pg_temp.seed_work('novel', '千年樹の約束', null, array['Promise of the Thousand-Year Tree'],
  '千年に一度だけ花を咲かせる樹を巡り、時代を超えて紡がれる三つの恋の物語。',
  '2020-03-05', 'completed',
  '{"publisher":"若葉出版","pages":356}',
  array[array['春野しずく','author']], array['romance','fantasy','drama'], array['泣ける']);
select pg_temp.seed_work('novel', '異世界の図書委員は本を守りたい', null, array['Isekai Library Committee'],
  '異世界に転生した図書委員が、焚書が進む王国で本を守るため奮闘するライトファンタジー。',
  '2021-07-25', 'ongoing',
  '{"publisher":"夜光社","pages":304,"series":"夜光ノベルズ 全7巻（刊行中）"}',
  array[array['雪村トオル','author'], array['ミカゲ','artist']], array['fantasy','comedy'], array['異世界','ライトノベル']);
select pg_temp.seed_work('novel', '火星の庭師', null, array['The Gardener of Mars'],
  'テラフォーミング初期の火星で、たった一人で植物を育てる庭師ロボットの百年。',
  '2023-09-14', 'completed',
  '{"publisher":"文鳥社","pages":288}',
  array[array['蒼井ハル','author']], array['sci-fi','drama'], array['ロボット']);
select pg_temp.seed_work('novel', '深夜二時の喫茶店', null, array['The 2AM Café'],
  '深夜二時にだけ開く喫茶店を訪れる、眠れない人々の短編連作集。',
  '2026-02-02', 'completed',
  '{"publisher":"若葉出版","pages":240}',
  array[array['春野しずく','author']], array['slice-of-life','drama'], array['短編集','癒し']);

-- ---------------------------------------------------------------------------
-- Reviews / Library / Follows / Likes / Comments（決定的な擬似乱数で生成）
-- ---------------------------------------------------------------------------
do $$
declare
  v_users uuid[] := array[
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
    '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444',
    '55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666',
    '77777777-7777-7777-7777-777777777777', '88888888-8888-8888-8888-888888888888']::uuid[];
  v_titles text[] := array[
    '期待以上の傑作', '何度でも見返したい', '世界観が素晴らしい', '後半の展開に震えた',
    '好みは分かれるかも', 'キャラクターが魅力的', '静かに心に残る', 'もう少し尺が欲しかった',
    '名作の風格', '気軽に楽しめる'];
  v_bodies text[] := array[
    E'## 良かったところ\n\n序盤はゆっくりとした立ち上がりですが、**中盤以降の伏線回収**が見事でした。登場人物それぞれの選択に説得力があり、最後まで目が離せませんでした。',
    E'映像（絵）の美しさがまず印象的。テーマは重めですが、ところどころに挟まるユーモアのおかげで重くなりすぎず、バランスが良かったです。\n\n- 色彩設計\n- 音楽の入り方\n- 間の取り方',
    E'設定の作り込みが細かく、読み（観）返すたびに新しい発見があります。説明しすぎない語り口も好み。\n\n> 「見えているものだけが真実じゃない」\n\nこの台詞がずっと残っています。',
    E'正直、前評判ほどではなかったかな…という印象。ただ一部のシーンは間違いなく名シーンで、そこだけでも体験する価値はあります。',
    E'主人公の成長物語として王道ながら丁寧。サブキャラクターのエピソードがどれも良く、群像劇としても楽しめました。\n\n終盤で||師匠が実は生きていた||展開には驚きました。',
    E'テンポが良く一気に楽しめました。難しいことを考えずに楽しめるエンタメとして満点。',
    E'音楽・演出が作品の雰囲気にぴったり。終盤のある場面では思わず泣いてしまいました。',
    E'細部まで丁寧に作られているのが伝わってくる作品。**万人向けではない**けれど、刺さる人には深く刺さると思います。'];
  v_aspects text[] := array['story', 'character', 'world', 'visual', 'sound'];
  v_review_tags text[] := array['泣ける', '考察', '神作画', '名台詞', '初心者向け', '一気見'];
  v_work record;
  v_user uuid;
  v_idx int := 0;
  v_score int;
  v_at timestamptz;
  v_review uuid;
  v_statuses public.library_status[] := array['planned','in_progress','on_hold','replanned','dropped','planned']::public.library_status[];
  v_st public.library_status;
begin
  for v_work in select id, category, release_date from public.works order by title loop
    v_idx := v_idx + 1;
    for i in 1 .. array_length(v_users, 1) loop
      v_user := v_users[i];
      -- 公開日時は過去約 2 年に分散（年間ランキング・統計の確認用）。発売日より前にはしない
      v_at := now() - ((v_idx * 29 + i * 47) % 700) * interval '1 day' - (i * interval '1 hour');
      if v_work.release_date is not null and v_at < v_work.release_date + i then
        v_at := least(now() - interval '1 hour', (v_work.release_date + i * 3)::timestamptz + interval '12 hours');
      end if;
      -- 一部の作品は直近に活動を集中させる（急上昇ランキングの確認用）
      if v_idx % 6 = 0 then
        v_at := now() - (i % 6) * interval '1 day' - (i * interval '1 hour');
      end if;
      if (abs(hashtext(v_work.category || i::text || v_idx::text)) % 10) < 6 then
        v_score := 3 + abs(hashtext(i::text || v_idx::text || 'score')) % 8;
        insert into public.reviews (work_id, user_id, overall_score, title, body, is_spoiler, status, published_at, created_at)
        values (
          v_work.id, v_user, v_score,
          v_titles[1 + ((v_idx + i) % array_length(v_titles, 1))],
          v_bodies[1 + ((v_idx * 3 + i) % array_length(v_bodies, 1))],
          ((v_idx + i) % 7 = 0),
          'published', v_at, v_at
        )
        returning id into v_review;

        -- 項目別評価（一部の項目のみ評価。未評価の項目は行を作らない）
        insert into public.review_scores (review_id, aspect, score)
        select v_review, a, greatest(0, least(10, v_score + (abs(hashtext(a || v_review::text)) % 5) - 2))
        from unnest(v_aspects) a
        where abs(hashtext(a || v_idx::text || i::text)) % 3 <> 0;

        insert into public.review_tags (review_id, tag_id)
        select v_review, public.ensure_tag(v_review_tags[1 + (v_idx + i) % array_length(v_review_tags, 1)])
        where (v_idx + i) % 3 = 0;

        insert into public.library_items (user_id, work_id, status, started_at, completed_at, consumption_count,
                                          progress_current, progress_total, created_at, updated_at)
        values (v_user, v_work.id, 'completed', (v_at - interval '20 days')::date, (v_at at time zone 'Asia/Tokyo')::date,
                1 + (v_idx + i) % 2,
                case v_work.category when 'game' then 20 + v_idx % 40 end,
                case v_work.category when 'game' then 80 end,
                v_at - interval '20 days', v_at);

        if v_score >= 9 then
          insert into public.favorites (user_id, work_id, created_at) values (v_user, v_work.id, v_at);
        end if;
      elsif ((v_idx + i) % 2) = 0 then
        v_st := v_statuses[1 + ((v_idx + i) % array_length(v_statuses, 1))];
        insert into public.library_items (user_id, work_id, status, started_at, progress_percent, created_at, updated_at)
        values (v_user, v_work.id, v_st,
                case when v_st in ('in_progress', 'on_hold', 'dropped') then (v_at - interval '10 days')::date end,
                case when v_st = 'in_progress' then 10 + (v_idx * 7) % 80 end,
                v_at, v_at);
      end if;
    end loop;
  end loop;

  -- 下書きのサンプル（本人のみ閲覧可）
  insert into public.reviews (work_id, user_id, title, body, status)
  select w.id, v_users[1], '書きかけの感想', E'まだ途中まで。\n\n- 1巻の引きが強い', 'draft'
  from public.works w
  where not exists (select 1 from public.reviews r where r.work_id = w.id and r.user_id = v_users[1])
  order by w.title limit 1;

  -- シードで日時を過去にしたため updated_at を揃える（「編集済み」表示を避ける）
  update public.reviews set updated_at = created_at;
  -- アクティビティ履歴の日時をライブラリの更新日時に揃える
  update public.activity_logs a set created_at = l.updated_at
    from public.library_items l where l.user_id = a.user_id and l.work_id = a.work_id;

  -- follows
  insert into public.follows (follower_id, following_id) values
    (v_users[1], v_users[2]), (v_users[1], v_users[3]), (v_users[1], v_users[5]),
    (v_users[2], v_users[1]), (v_users[2], v_users[4]), (v_users[2], v_users[6]),
    (v_users[3], v_users[1]), (v_users[3], v_users[2]),
    (v_users[4], v_users[2]), (v_users[4], v_users[5]),
    (v_users[5], v_users[1]), (v_users[5], v_users[3]),
    (v_users[6], v_users[1]), (v_users[7], v_users[1]), (v_users[8], v_users[1]);

  -- likes（自分以外の公開レビューに）
  insert into public.review_likes (review_id, user_id, created_at)
  select r.id, u.uid, r.published_at + interval '3 hours'
  from public.reviews r
  cross join unnest(v_users) as u(uid)
  where r.status = 'published' and u.uid <> r.user_id
    and (abs(hashtext(r.id::text || u.uid::text)) % 3) = 0;

  -- comments（一部に返信）
  insert into public.comments (review_id, user_id, body, created_at)
  select r.id, u.uid,
         (array['わかります！自分も同じところで泣きました。',
                '読んでみたくなりました。ライブラリに追加します。',
                '鋭い考察ですね。その視点はなかったです。',
                '後半の展開、本当に良かったですよね。'])[1 + abs(hashtext(r.id::text || u.uid::text)) % 4],
         r.published_at + interval '6 hours'
  from public.reviews r
  cross join unnest(v_users) as u(uid)
  where r.status = 'published' and u.uid <> r.user_id
    and (abs(hashtext(u.uid::text || r.id::text)) % 6) = 0;

  insert into public.comments (review_id, user_id, parent_id, body, created_at)
  select c.review_id, r.user_id, c.id, 'ありがとうございます！ぜひ感想を聞かせてください。', c.created_at + interval '2 hours'
  from public.comments c join public.reviews r on r.id = c.review_id
  where abs(hashtext(c.id::text)) % 3 = 0;

  update public.comments set updated_at = created_at;

  -- 通知: 日時を元の操作に揃え、デモユーザーの最新数件のみ未読に
  update public.notifications n set created_at = coalesce(
    (select c.created_at from public.comments c where c.id = n.comment_id),
    (select l.created_at from public.review_likes l where l.review_id = n.review_id and l.user_id = n.actor_id),
    n.created_at);
  update public.notifications set read_at = now();
  update public.notifications set read_at = null
   where id in (select id from public.notifications where user_id = v_users[1] order by created_at desc limit 3);
end;
$$;

-- 運営からのお知らせ（サンプル）
insert into public.notifications (user_id, type, title, body, link, read_at)
select id, 'system', 'Review Archive へようこそ',
       'これは開発用シードデータのお知らせです。作品・ユーザー・レビューはすべて架空のサンプルです。', '/explore', now()
from public.profiles;

-- 作品の編集履歴（初期版）。seed は save_work を経由しないため直接記録する
insert into public.work_revisions (work_id, editor_id, action, snapshot, created_at)
select w.id, w.created_by, 'create', public.work_snapshot(w.id), w.created_at
from public.works w
where not exists (select 1 from public.work_revisions r where r.work_id = w.id);

-- メディアミックスの作品関係（サンプル）: 「from は to の <type>」
insert into public.work_relations (from_work_id, to_work_id, type, coverage, continuation, created_by)
select a.id, m.id, 'adaptation', '原作1〜5巻に相当（全12話）', '続きは原作6巻から', a.created_by
from public.works a, public.works m
where a.title = '星降る図書館の司書（TVアニメ）' and m.title = '星降る図書館の司書';
insert into public.work_relations (from_work_id, to_work_id, type, coverage, continuation, created_by)
select f.id, t.id, 'sequel', 'TVシリーズ最終話（第24話）の後の物語', null, f.created_by
from public.works f, public.works t
where f.title = '劇場版 蒼穹のレゾナンス -約束の空-' and t.title = '蒼穹のレゾナンス';

-- 進捗連動のネタバレ回避（サンプル）: 途中時点の感想と、視聴途中のユーザー
update public.reviews r set progress_point = v.point
from (values ('hina', '星降る図書館の司書（TVアニメ）', 10), ('yuki', '星降る図書館の司書（TVアニメ）', 4),
             ('ren', '星降る図書館の司書', 3), ('sora', '蒼穹のレゾナンス', 12)) as v(username, title, point),
     public.profiles p, public.works w
where p.username = v.username and w.title = v.title and r.user_id = p.id and r.work_id = w.id;
-- kaito は TVアニメを 3 話まで視聴中（3 話より先の時点の感想は伏せて表示される）
insert into public.library_items (user_id, work_id, status, progress_current, progress_total)
select p.id, w.id, 'in_progress', 3, 12
from public.profiles p, public.works w
where p.username = 'kaito' and w.title = '星降る図書館の司書（TVアニメ）'
on conflict (user_id, work_id) do update set status = 'in_progress', progress_current = 3, progress_total = 12, completed_at = null;
