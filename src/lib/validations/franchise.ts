import { z } from "zod";
import { WORK_RELATION_TYPES } from "@/lib/franchise";
import { UUID_RE } from "@/app/actions/types";

const note = z.string().trim().max(100, "100文字以内で入力してください");

/**
 * 作品関係の登録フォーム。direction は「この作品（ページの作品）から見た向き」:
 *   "this_is"  : この作品は相手の <type>（例: このアニメは相手の漫画のメディア化）
 *   "other_is" : 相手はこの作品の <type>（例: 相手のアニメはこの漫画のメディア化）
 */
export const relationFormSchema = z.object({
  other_work_id: z.string().regex(UUID_RE, "作品を選択してください"),
  type: z.enum(WORK_RELATION_TYPES, { error: "関係の種類を選択してください" }),
  direction: z.enum(["this_is", "other_is"]),
  coverage: note,
  continuation: note,
});
export type RelationFormValues = z.input<typeof relationFormSchema>;
