/**
 * メディアミックス（作品関係）の表示用ロジック。DB に依存しない純粋関数だけを置く（単体テスト対象）。
 *
 * work_relations の 1 行は「from は to の <type> である」と読む。
 *   例: from = TVアニメ, to = 原作漫画, type = adaptation → 「TVアニメは原作漫画のメディア化」
 */

export const WORK_RELATION_TYPES = ["adaptation", "sequel", "spin_off", "remake", "related"] as const;
export type WorkRelationType = (typeof WORK_RELATION_TYPES)[number];

/** 登録フォームでの説明（「この作品は〇〇の…」） */
export const RELATION_TYPE_LABELS: Record<WorkRelationType, string> = {
  adaptation: "メディア化（アニメ化・映画化・ゲーム化など）",
  sequel: "続編",
  spin_off: "スピンオフ",
  remake: "リメイク",
  related: "関連作品",
};

const MEDIA_ADAPTATION_LABELS: Record<string, string> = {
  manga: "漫画化",
  anime: "アニメ化",
  movie: "映画化",
  game: "ゲーム化",
  novel: "小説化",
};

export type RelationEdge = {
  id: string;
  from_work_id: string;
  to_work_id: string;
  type: WorkRelationType;
  coverage: string | null;
  continuation: string | null;
};

/**
 * ある作品（viewpoint）から見た相手作品の呼び名。
 *   viewpoint が from 側: 相手は「原作」「前作」「本編」「オリジナル版」
 *   viewpoint が to 側  : 相手は「アニメ化」「続編」「スピンオフ」「リメイク」
 */
export function relationLabelFor(edge: Pick<RelationEdge, "from_work_id" | "to_work_id" | "type">, viewpointId: string, otherCategory?: string): string {
  const viewpointIsFrom = edge.from_work_id === viewpointId;
  switch (edge.type) {
    case "adaptation":
      return viewpointIsFrom ? "原作" : (otherCategory && MEDIA_ADAPTATION_LABELS[otherCategory]) || "メディア化";
    case "sequel":
      return viewpointIsFrom ? "前作" : "続編";
    case "spin_off":
      return viewpointIsFrom ? "本編" : "スピンオフ";
    case "remake":
      return viewpointIsFrom ? "オリジナル版" : "リメイク";
    default:
      return "関連作品";
  }
}

/** 関係を 1 文で説明する（「A は B のアニメ化」） */
export function describeRelation(type: WorkRelationType, fromTitle: string, toTitle: string, fromCategory?: string): string {
  const what = type === "adaptation" ? (fromCategory && MEDIA_ADAPTATION_LABELS[fromCategory]) || "メディア化" : RELATION_TYPE_LABELS[type];
  return `「${fromTitle}」は「${toTitle}」の${what}`;
}

export type RatingComparison = {
  relation_id: string;
  from_work_id: string;
  to_work_id: string;
  both_count: number;
  both_from_avg: number | null;
  both_to_avg: number | null;
  from_only_count: number;
  from_only_avg: number | null;
  to_only_count: number;
  to_only_avg: number | null;
};

/** 比較結果の要約文。両方を評価した人が少ない場合は傾向を断定しない */
export function summarizeComparison(c: RatingComparison, fromTitle: string, toTitle: string, minSample = 3): string {
  if (c.both_count === 0) return "両方を評価したユーザーはまだいません";
  if (c.both_from_avg == null || c.both_to_avg == null) return "比較できる評価がありません";
  const diff = Math.round((c.both_to_avg - c.both_from_avg) * 100) / 100;
  const sample = c.both_count < minSample ? `（${c.both_count}人のみのため参考値）` : "";
  if (Math.abs(diff) < 0.5) return `両方を評価した${c.both_count}人の平均はほぼ同じです${sample}`;
  const higher = diff > 0 ? toTitle : fromTitle;
  return `両方を評価した${c.both_count}人は「${higher}」を平均 ${Math.abs(diff).toFixed(1)} 点高く評価しています${sample}`;
}

/** フランチャイズの作品を、起点に近い順・カテゴリ順に並べる */
export function sortFranchiseWorks<T extends { id: string; depth: number; category: string; release_date: string | null }>(works: T[], categoryOrder: string[]): T[] {
  const rank = (c: string) => {
    const i = categoryOrder.indexOf(c);
    return i === -1 ? categoryOrder.length : i;
  };
  return [...works].sort(
    (a, b) => a.depth - b.depth || rank(a.category) - rank(b.category) || (a.release_date ?? "9999").localeCompare(b.release_date ?? "9999") || a.id.localeCompare(b.id),
  );
}
