import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { RatingComparison, RelationEdge, WorkRelationType } from "@/lib/franchise";
import { toWorkCard } from "./works";
import type { WorkCardData } from "./types";

export type FranchiseWork = WorkCardData & { depth: number };
export type FranchiseRelation = RelationEdge & { created_by: string | null; created_at: string };
export type Franchise = { works: FranchiseWork[]; relations: FranchiseRelation[] };

const RELATION_COLUMNS = "id, from_work_id, to_work_id, type, coverage, continuation, created_by, created_at";

/**
 * 作品が属するシリーズ全体（関係を再帰的にたどった連結成分）。
 * 起点の作品自身も depth = 0 で含む。関係が 1 本もなければ works は起点だけになる。
 */
export const getWorkFranchise = cache(async (workId: string): Promise<Franchise> => {
  const supabase = await createClient();
  const { data: nodes, error } = await supabase.rpc("get_work_franchise", { p_work_id: workId, p_max_depth: 6 });
  if (error) throw new Error(`関連作品の取得に失敗しました: ${error.message}`);
  const ids = (nodes ?? []).map((n) => n.work_id);
  if (ids.length <= 1) return { works: [], relations: [] };

  const depthById = new Map((nodes ?? []).map((n) => [n.work_id, n.depth]));
  const [{ data: works }, { data: relations }] = await Promise.all([
    supabase
      .from("works")
      .select("id, title, category, cover_image_url, release_date, is_sample, stats:work_stats(score_avg, review_count, library_count)")
      .in("id", ids),
    supabase.from("work_relations").select(RELATION_COLUMNS).in("from_work_id", ids).in("to_work_id", ids).order("created_at"),
  ]);

  return {
    works: (works ?? []).map((w) => ({
      ...toWorkCard({ ...w, score_avg: w.stats?.score_avg, review_count: w.stats?.review_count ?? 0, library_count: w.stats?.library_count ?? 0 }),
      depth: depthById.get(w.id) ?? 0,
    })),
    relations: (relations ?? []).map((r) => ({ ...r, type: r.type as WorkRelationType })),
  };
});

/** 関係ごとの「両方を評価した人 / 片方だけの人」の平均点（閲覧者が見られる公開レビューで集計） */
export async function getFranchiseRatingComparison(workId: string): Promise<RatingComparison[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("franchise_rating_comparison", { p_work_id: workId });
  if (error) throw new Error(`評価の比較に失敗しました: ${error.message}`);
  const num = (v: number | string | null) => (v == null ? null : Number(v));
  return (data ?? []).map((r) => ({
    relation_id: r.relation_id,
    from_work_id: r.from_work_id,
    to_work_id: r.to_work_id,
    both_count: r.both_count,
    both_from_avg: num(r.both_from_avg),
    both_to_avg: num(r.both_to_avg),
    from_only_count: r.from_only_count,
    from_only_avg: num(r.from_only_avg),
    to_only_count: r.to_only_count,
    to_only_avg: num(r.to_only_avg),
  }));
}
