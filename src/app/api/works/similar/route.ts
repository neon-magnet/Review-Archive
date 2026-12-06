import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/data/auth";
import { findSimilarWorks } from "@/lib/data/works";

/** 作品登録フォームの重複候補 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ works: [] }, { status: 401 });
  const title = (request.nextUrl.searchParams.get("title") ?? "").slice(0, 200);
  const category = request.nextUrl.searchParams.get("category") ?? undefined;
  const works = await findSimilarWorks(title, category && /^[a-z_]{2,30}$/.test(category) ? category : undefined);
  return NextResponse.json({ works }, { headers: { "Cache-Control": "private, no-store" } });
}
