import { describe, expect, it } from "vitest";
import { mapTmdbMovie, mapTmdbSearch } from "@/lib/external/tmdb";
import { mapAniListMedia, mapAniListSearch } from "@/lib/external/anilist";
import { mapGoogleBooksSearch, mapGoogleBooksVolume } from "@/lib/external/google-books";
import { mapRawgGame, mapRawgSearch } from "@/lib/external/rawg";
import { httpsUrl, normalizeDate, stripHtml, yearOf } from "@/lib/external/http";
import { RateLimiter, TtlCache } from "@/lib/external/cache";
import { providersFor } from "@/lib/external";
import { aniListAnime, aniListManga, googleVolume, rawgGame, tmdbMovie } from "../fixtures/external";

describe("TMDB", () => {
  it("検索結果を共通形式に変換", () => {
    expect(mapTmdbSearch(tmdbMovie)).toMatchObject({
      source: "tmdb",
      external_id: "12345",
      category: "movie",
      title: "架空の映画",
      original_title: "Fictional Movie",
      year: 2021,
      cover_image_url: "https://image.tmdb.org/t/p/w500/poster.jpg",
    });
  });
  it("詳細を作品データに変換（監督・脚本・作曲、キャストは順番通り）", () => {
    const w = mapTmdbMovie(tmdbMovie);
    expect(w.release_date).toBe("2021-07-16");
    expect(w.status).toBe("completed");
    expect(w.description).toBe("あらすじ&説明");
    expect(w.creators).toEqual([
      { name: "監督X", role: "director" },
      { name: "脚本Y", role: "writer" },
      { name: "作曲Z", role: "composer" },
    ]);
    expect(w.metadata).toMatchObject({ runtime: 121, country: "Japan", cast: ["俳優A", "俳優B"] });
    expect(w.tags).toEqual(["SF", "ドラマ"]);
    expect(w.external_url).toBe("https://www.themoviedb.org/movie/12345");
  });
});

describe("AniList", () => {
  it("アニメ: 日本語タイトル優先・別名・放送期間・制作会社", () => {
    expect(mapAniListSearch(aniListAnime, "anime").title).toBe("架空のアニメ");
    const w = mapAniListMedia(aniListAnime, "anime");
    expect(w.original_title).toBe("Kakuu no Anime");
    expect(w.aliases).toEqual(["Kakuu no Anime", "Fictional Anime", "FA"]);
    expect(w.release_date).toBe("2020-04-01");
    expect(w.metadata).toMatchObject({ episodes: 12, season: "2020年春", aired_from: "2020-04-01", aired_to: "2020-06-30" });
    expect(w.creators).toEqual([
      { name: "架空スタジオ", role: "studio" },
      { name: "監督名", role: "director" },
      { name: "Creator", role: "original" },
    ]);
    expect(w.cover_image_url).toBe("https://img.example.com/a.jpg");
    expect(w.description).toBe("第1話\nあらすじ");
  });
  it("漫画: 連載状況と巻数、タイトルの欠損に対応", () => {
    const w = mapAniListMedia(aniListManga as never, "manga");
    expect(w.title).toBe("Kakuu Manga");
    expect(w.status).toBe("ongoing");
    expect(w.metadata).toEqual({ volumes: 5, serialization: "ongoing" });
    expect(w.external_url).toBe("https://anilist.co/manga/888");
  });
});

describe("Google Books", () => {
  it("書籍: 副題・著者・ISBN-13 優先・https 化", () => {
    const s = mapGoogleBooksSearch(googleVolume, "novel");
    expect(s.title).toBe("架空の小説 上巻");
    expect(s.year).toBe(2018);
    expect(s.cover_image_url).toBe("https://books.example.com/t.jpg");
    const w = mapGoogleBooksVolume(googleVolume, "novel");
    expect(w.release_date).toBe("2018-03-01");
    expect(w.metadata).toEqual({ publisher: "架空出版", pages: 352, isbn: "9784000000000" });
    expect(w.creators).toEqual([
      { name: "作家A", role: "author" },
      { name: "作家B", role: "author" },
    ]);
  });
  it("漫画カテゴリではページ数・ISBN を入れない", () => {
    expect(mapGoogleBooksVolume(googleVolume, "manga").metadata).toEqual({ publisher: "架空出版" });
  });
});

describe("RAWG", () => {
  it("ゲーム: プラットフォーム・開発/販売・プレイ時間", () => {
    expect(mapRawgSearch(rawgGame).summary).toBe("PC, Nintendo Switch");
    const w = mapRawgGame(rawgGame);
    expect(w.description).toBe("説明文");
    expect(w.metadata).toEqual({ platforms: ["PC", "Nintendo Switch"], play_time: 35 });
    expect(w.creators).toEqual([
      { name: "開発スタジオ", role: "developer" },
      { name: "販売会社", role: "publisher" },
    ]);
    expect(w.external_url).toBe("https://rawg.io/games/fictional-game");
  });
});

describe("共通ヘルパー", () => {
  it("normalizeDate: 不完全な日付を補完し、不正な日付は null", () => {
    expect(normalizeDate("2020")).toBe("2020-01-01");
    expect(normalizeDate("2020-5")).toBe("2020-05-01");
    expect(normalizeDate("2020-02-30")).toBeNull();
    expect(normalizeDate("unknown")).toBeNull();
    expect(normalizeDate(null)).toBeNull();
  });
  it("yearOf / stripHtml / httpsUrl", () => {
    expect(yearOf("1999-12-31")).toBe(1999);
    expect(yearOf("")).toBeNull();
    expect(stripHtml("<b>a</b><br/>b&nbsp;c", 100)).toBe("a\nb c");
    expect(stripHtml("<p></p>")).toBeNull();
    expect(httpsUrl("http://x.example/a.png")).toBe("https://x.example/a.png");
    expect(httpsUrl("javascript:alert(1)")).toBeNull();
  });
  it("カテゴリごとの外部 API", () => {
    expect(providersFor("movie").map((p) => p.source)).toEqual(["tmdb"]);
    expect(providersFor("anime").map((p) => p.source)).toContain("anilist");
    expect(providersFor("novel").map((p) => p.source)).toContain("google_books");
    expect(providersFor("game").map((p) => p.source)).toEqual(["rawg"]);
    expect(providersFor("unknown")).toEqual([]);
  });
});

describe("TtlCache / RateLimiter", () => {
  it("期限切れのエントリは返さない", () => {
    const c = new TtlCache<number>({ ttlMs: 1000, maxEntries: 10 });
    c.set("a", 1, 0);
    expect(c.get("a", 999)).toBe(1);
    expect(c.get("a", 1000)).toBeUndefined();
  });
  it("上限を超えると最も古く参照されたものから削除（LRU）", () => {
    const c = new TtlCache<number>({ ttlMs: 10_000, maxEntries: 2 });
    c.set("a", 1, 0);
    c.set("b", 2, 0);
    c.get("a", 1);
    c.set("c", 3, 2);
    expect(c.get("b", 3)).toBeUndefined();
    expect(c.get("a", 3)).toBe(1);
    expect(c.size).toBe(2);
  });
  it("ウィンドウ内の上限を超えると拒否し、次のウィンドウでリセット", () => {
    const r = new RateLimiter(2, 1000);
    expect(r.check("k", 0)).toBe(true);
    expect(r.check("k", 1)).toBe(true);
    expect(r.check("k", 2)).toBe(false);
    expect(r.check("other", 2)).toBe(true);
    expect(r.check("k", 1000)).toBe(true);
  });
});
