/** 外部 API のレスポンス例（実際の API 形式を簡略化した固定データ。架空の作品） */
export const tmdbMovie = {
  id: 12345,
  title: "架空の映画",
  original_title: "Fictional Movie",
  overview: "<p>あらすじ&amp;説明</p>",
  poster_path: "/poster.jpg",
  release_date: "2021-07-16",
  runtime: 121,
  status: "Released",
  genres: [{ id: 1, name: "SF" }, { id: 2, name: "ドラマ" }],
  production_countries: [{ iso_3166_1: "JP", name: "Japan" }],
  credits: {
    cast: [
      { name: "俳優B", order: 1 },
      { name: "俳優A", order: 0 },
    ],
    crew: [
      { name: "監督X", job: "Director" },
      { name: "脚本Y", job: "Screenplay" },
      { name: "作曲Z", job: "Original Music Composer" },
      { name: "撮影W", job: "Director of Photography" },
    ],
  },
};

export const aniListAnime = {
  id: 777,
  siteUrl: "https://anilist.co/anime/777",
  title: { native: "架空のアニメ", romaji: "Kakuu no Anime", english: "Fictional Anime" },
  synonyms: ["Kakuu no Anime", "FA"],
  description: "第1話<br>あらすじ",
  coverImage: { large: "http://img.example.com/a.jpg" },
  startDate: { year: 2020, month: 4, day: null },
  endDate: { year: 2020, month: 6, day: 30 },
  status: "FINISHED",
  episodes: 12,
  season: "SPRING",
  seasonYear: 2020,
  genres: ["Action", "Drama"],
  format: "TV",
  studios: { nodes: [{ name: "架空スタジオ", isAnimationStudio: true }, { name: "配給会社", isAnimationStudio: false }] },
  staff: {
    edges: [
      { role: "Director", node: { name: { full: "Director Name", native: "監督名" } } },
      { role: "Original Creator", node: { name: { full: "Creator", native: null } } },
      { role: "Key Animation (ep 1)", node: { name: { full: "Animator", native: null } } },
    ],
  },
};

export const aniListManga = {
  id: 888,
  title: { native: null, romaji: "Kakuu Manga", english: null },
  status: "RELEASING",
  volumes: 5,
  startDate: { year: 2019, month: null, day: null },
  genres: [],
};

export const googleVolume = {
  id: "vol123",
  volumeInfo: {
    title: "架空の小説",
    subtitle: "上巻",
    authors: ["作家A", "作家B"],
    publisher: "架空出版",
    publishedDate: "2018-03",
    description: "説明",
    pageCount: 352,
    categories: ["Fiction"],
    imageLinks: { thumbnail: "http://books.example.com/t.jpg" },
    industryIdentifiers: [
      { type: "ISBN_10", identifier: "4000000000" },
      { type: "ISBN_13", identifier: "9784000000000" },
    ],
    canonicalVolumeLink: "https://books.google.com/books?id=vol123",
  },
};

export const rawgGame = {
  id: 4242,
  slug: "fictional-game",
  name: "架空のゲーム",
  name_original: "Fictional Game",
  description: "<p>HTML の説明</p>",
  description_raw: "説明文",
  released: "2022-11-18",
  tba: false,
  background_image: "https://media.example.com/g.jpg",
  platforms: [{ platform: { name: "PC" } }, { platform: { name: "Nintendo Switch" } }],
  genres: [{ name: "RPG" }],
  developers: [{ name: "開発スタジオ" }],
  publishers: [{ name: "販売会社" }],
  playtime: 35,
};
