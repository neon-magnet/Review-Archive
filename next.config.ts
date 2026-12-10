import type { NextConfig } from "next";

/** すべてのレスポンスに付与するセキュリティヘッダー */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // 全ページがログイン状態（Cookie）に依存して動的に描画されるため、
  // Cache Components / Partial Prefetching は無効にしている。
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  /** 旧 URL からの互換リダイレクト */
  async redirects() {
    return [
      { source: "/works", destination: "/explore", permanent: true },
      { source: "/works/:id/review", destination: "/reviews/new?work=:id", permanent: false },
      { source: "/stats", destination: "/statistics", permanent: true },
      { source: "/following", destination: "/feed", permanent: true },
      { source: "/signup", destination: "/register", permanent: true },
    ];
  },
};

export default nextConfig;
