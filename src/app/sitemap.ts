import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSiteUrl, getSupabaseEnv } from "@/lib/env";

// 毎回 DB から生成する（ビルド時に DB へ接続しない）
export const dynamic = "force-dynamic";

const LIMIT = 5000;

/**
 * 公開コンテンツのみのサイトマップ。セッションを持たない匿名クライアントで取得するため、
 * RLS により下書き・非公開レビューや非公開プロフィールは含まれない。
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const { url, key } = getSupabaseEnv();
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const [works, reviews, users] = await Promise.all([
    supabase.from("works").select("id, updated_at").order("updated_at", { ascending: false }).limit(LIMIT),
    supabase.from("reviews").select("id, updated_at").eq("status", "published").order("published_at", { ascending: false }).limit(LIMIT),
    supabase.from("profiles").select("username, updated_at").eq("is_public", true).is("suspended_at", null).limit(LIMIT),
  ]);

  const staticPages: MetadataRoute.Sitemap = ["", "/explore", "/reviews", "/rankings", "/rankings/yearly", "/statistics?tab=community"].map((path) => ({
    url: `${site}${path}`,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.7,
  }));
  return [
    ...staticPages,
    ...(works.data ?? []).map((w) => ({ url: `${site}/works/${w.id}`, lastModified: w.updated_at, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...(reviews.data ?? []).map((r) => ({ url: `${site}/reviews/${r.id}`, lastModified: r.updated_at, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...(users.data ?? []).map((u) => ({ url: `${site}/users/${u.username}`, lastModified: u.updated_at, changeFrequency: "weekly" as const, priority: 0.4 })),
  ];
}
