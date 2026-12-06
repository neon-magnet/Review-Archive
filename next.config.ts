import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 全ページがログイン状態（Cookie）に依存して動的に描画されるため、
  // Cache Components / Partial Prefetching は無効にしている。
  cacheComponents: false,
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
};

export default nextConfig;
