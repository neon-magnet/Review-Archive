import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // ログインが必要なページ・個人のページ・API は検索エンジンの対象外
      disallow: ["/api/", "/admin", "/settings", "/library", "/notifications", "/feed", "/profile", "/works/new", "/reviews/new", "/*/edit", "/account-deleted"],
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
