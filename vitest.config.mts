import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // server-only はテスト環境（node）では空モジュールに置き換える
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          // ローカル Supabase（npx supabase start）+ seed が必要
          testTimeout: 20_000,
          // .env.local の Supabase 接続情報を読み込む
          env: loadEnv("test", process.cwd(), "NEXT_PUBLIC_"),
          fileParallelism: false,
        },
      },
    ],
  },
});
