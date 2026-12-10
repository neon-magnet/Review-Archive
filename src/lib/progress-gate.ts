/**
 * 進捗連動のネタバレ回避。サーバー側で使う純粋関数（単体テスト対象）。
 *
 * ルール:
 *   1. 自分のレビューは常に表示する
 *   2. 閲覧者がその作品をライブラリに入れていて、まだ「完了」していない場合（planned / in_progress / on_hold / dropped）、
 *      レビューの時点（progress_point）が閲覧者の進捗（progress_current、未記録は 0）より先なら伏せる
 *   3. それ以外は従来どおり、ネタバレ指定（is_spoiler）のレビューを伏せる
 *   完了済み・再視聴予定（replanned）の閲覧者、ライブラリに入れていない閲覧者、未ログインの閲覧者にはルール 2 を適用しない
 */
import type { LibraryStatus } from "@/lib/constants";

export type ViewerProgress = { status: LibraryStatus; progress_current: number | null };

export type GateResult = { hidden: false } | { hidden: true; reason: "progress" | "spoiler"; label: string };

const NOT_FINISHED: ReadonlySet<LibraryStatus> = new Set<LibraryStatus>(["planned", "in_progress", "on_hold", "dropped"]);

export const SPOILER_GATE_LABEL = "このレビューにはネタバレが含まれます";

/** 「7話」「3巻」のような表記。単位のないカテゴリ（映画など）は null */
export function formatProgressPoint(point: number | null | undefined, unit: string | null | undefined): string | null {
  if (point == null || !unit) return null;
  return `${point.toLocaleString("ja-JP")}${unit}`;
}

export function progressGate(input: {
  progressPoint: number | null;
  progressUnit: string | null;
  isSpoiler: boolean;
  isOwner: boolean;
  viewer: ViewerProgress | null;
}): GateResult {
  const { progressPoint, progressUnit, isSpoiler, isOwner, viewer } = input;
  if (isOwner) return { hidden: false };

  if (progressPoint != null && progressUnit && viewer && NOT_FINISHED.has(viewer.status)) {
    const current = viewer.progress_current ?? 0;
    if (progressPoint > current) {
      const at = formatProgressPoint(progressPoint, progressUnit);
      const label =
        current > 0
          ? `あなたの進捗（${formatProgressPoint(current, progressUnit)}）より先の内容（${at}時点）を含むため伏せています`
          : `${at}時点の感想です。あなたの進捗がまだ記録されていないため伏せています`;
      return { hidden: true, reason: "progress", label };
    }
  }
  if (isSpoiler) return { hidden: true, reason: "spoiler", label: SPOILER_GATE_LABEL };
  return { hidden: false };
}
