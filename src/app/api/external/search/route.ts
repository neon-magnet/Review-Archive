import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/data/auth";
import { findWorksByExternalIds } from "@/lib/data/works";
import { searchExternal } from "@/lib/external";
import { RateLimiter } from "@/lib/external/cache";
import { sanitizeSearchQuery } from "@/lib/utils";

// 外部 API の利用上限を守るため、ユーザーごとに 1 分 20 回まで
const limiter = new RateLimiter(20, 60_000);

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  if (!limiter.check(user.id)) {
    return NextResponse.json({ error: "検索回数が多すぎます。少し待ってから再度お試しください" }, { status: 429 });
  }

  const category = request.nextUrl.searchParams.get("category") ?? "";
  const q = sanitizeSearchQuery(request.nextUrl.searchParams.get("q") ?? "");
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(category) || q.length < 1) {
    return NextResponse.json({ error: "検索条件が不正です" }, { status: 400 });
  }

  const { results, providers } = await searchExternal(category, q);
  // 既に取り込み済みの作品は既存の作品ページへ案内する（重複登録防止）
  const existing = new Map<string, string>();
  for (const source of new Set(results.map((r) => r.source))) {
    const ids = results.filter((r) => r.source === source).map((r) => r.external_id);
    for (const [extId, workId] of await findWorksByExternalIds(source, ids)) existing.set(`${source}:${extId}`, workId);
  }
  return NextResponse.json(
    {
      results: results.map((r) => ({ ...r, existing_work_id: existing.get(`${r.source}:${r.external_id}`) ?? null })),
      providers,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
