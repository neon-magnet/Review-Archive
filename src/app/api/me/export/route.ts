import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/data/auth";
import { getMyDataExport, getMyLibraryForExport, getMyReviewsForExport } from "@/lib/data/export";
import { toCsv } from "@/lib/csv";

/**
 * 本人のデータのダウンロード。
 *   ?format=json（既定）: アカウント・レビュー・ライブラリ・お気に入り・コメント・フォローなど一式
 *   ?format=csv&type=reviews | library: 表計算ソフト向け
 * 本人のセッションで RLS の範囲内のデータだけを返す。
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });

  const format = request.nextUrl.searchParams.get("format") ?? "json";
  const type = request.nextUrl.searchParams.get("type");
  const date = new Date().toISOString().slice(0, 10);
  const base = `review-archive-${user.profile.username}-${date}`;
  const headers = (filename: string, contentType: string) => ({
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  });

  if (format === "json") {
    const data = await getMyDataExport(user.id, user.email ?? null);
    return new NextResponse(JSON.stringify(data, null, 2), { headers: headers(`${base}.json`, "application/json; charset=utf-8") });
  }

  if (format === "csv" && type === "reviews") {
    const rows = await getMyReviewsForExport(user.id);
    const csv = toCsv(rows, [
      { header: "作品", value: (r) => r.work?.title },
      { header: "カテゴリ", value: (r) => r.work?.category },
      { header: "総合評価", value: (r) => r.overall_score },
      { header: "タイトル", value: (r) => r.title },
      { header: "本文", value: (r) => r.body },
      { header: "観点別評価", value: (r) => Object.entries(r.scores).map(([k, v]) => `${k}:${v}`) },
      { header: "タグ", value: (r) => r.tags },
      { header: "ネタバレ", value: (r) => (r.is_spoiler ? "あり" : "") },
      { header: "感想の時点", value: (r) => r.progress_point ?? "" },
      { header: "公開状態", value: (r) => r.status },
      { header: "いいね数", value: (r) => r.like_count },
      { header: "公開日時", value: (r) => r.published_at },
      { header: "作成日時", value: (r) => r.created_at },
      { header: "更新日時", value: (r) => r.updated_at },
      { header: "作品ID", value: (r) => r.work?.id },
    ]);
    return new NextResponse(csv, { headers: headers(`${base}-reviews.csv`, "text/csv; charset=utf-8") });
  }

  if (format === "csv" && type === "library") {
    const rows = await getMyLibraryForExport(user.id);
    const csv = toCsv(rows, [
      { header: "作品", value: (r) => r.work?.title },
      { header: "カテゴリ", value: (r) => r.work?.category },
      { header: "ステータス", value: (r) => r.status },
      { header: "進捗(%)", value: (r) => r.progress_percent },
      { header: "進捗(現在)", value: (r) => r.progress_current },
      { header: "進捗(全体)", value: (r) => r.progress_total },
      { header: "開始日", value: (r) => r.started_at },
      { header: "完了日", value: (r) => r.completed_at },
      { header: "回数", value: (r) => r.consumption_count },
      { header: "メモ", value: (r) => r.personal_note },
      { header: "追加日時", value: (r) => r.created_at },
      { header: "更新日時", value: (r) => r.updated_at },
      { header: "作品ID", value: (r) => r.work_id },
    ]);
    return new NextResponse(csv, { headers: headers(`${base}-library.csv`, "text/csv; charset=utf-8") });
  }

  return NextResponse.json({ error: "format は json、または csv（type=reviews / library）を指定してください" }, { status: 400 });
}
