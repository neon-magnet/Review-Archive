import { describe, expect, it } from "vitest";
import { SPOILER_GATE_LABEL, formatProgressPoint, progressGate } from "@/lib/progress-gate";

const base = { progressPoint: 7, progressUnit: "話", isSpoiler: false, isOwner: false, viewer: null };

describe("progressGate", () => {
  it("閲覧者の進捗より先の時点のレビューは伏せる", () => {
    const r = progressGate({ ...base, viewer: { status: "in_progress", progress_current: 3 } });
    expect(r).toEqual({ hidden: true, reason: "progress", label: "あなたの進捗（3話）より先の内容（7話時点）を含むため伏せています" });
  });

  it("進捗が同じ・先なら表示する（ネタバレ指定がなければ）", () => {
    expect(progressGate({ ...base, viewer: { status: "in_progress", progress_current: 7 } })).toEqual({ hidden: false });
    expect(progressGate({ ...base, viewer: { status: "in_progress", progress_current: 10 } })).toEqual({ hidden: false });
  });

  it("進捗が未記録の途中ユーザー（未視聴・中断・断念）には伏せる", () => {
    for (const status of ["planned", "on_hold", "dropped", "in_progress"] as const) {
      const r = progressGate({ ...base, viewer: { status, progress_current: null } });
      expect(r.hidden && r.reason).toBe("progress");
      expect(r.hidden && r.label).toContain("7話時点");
    }
  });

  it("完了済み・再視聴予定・ライブラリ未登録・未ログインには進捗の判定を適用しない", () => {
    expect(progressGate({ ...base, viewer: { status: "completed", progress_current: 1 } })).toEqual({ hidden: false });
    expect(progressGate({ ...base, viewer: { status: "replanned", progress_current: 1 } })).toEqual({ hidden: false });
    expect(progressGate({ ...base, viewer: null })).toEqual({ hidden: false });
  });

  it("自分のレビューは常に表示する", () => {
    expect(progressGate({ ...base, isSpoiler: true, isOwner: true, viewer: { status: "in_progress", progress_current: 1 } })).toEqual({ hidden: false });
  });

  it("進捗で伏せないときはネタバレ指定で伏せる", () => {
    expect(progressGate({ ...base, isSpoiler: true, viewer: { status: "completed", progress_current: null } })).toEqual({
      hidden: true,
      reason: "spoiler",
      label: SPOILER_GATE_LABEL,
    });
    expect(progressGate({ ...base, progressPoint: null, isSpoiler: true, viewer: null }).hidden).toBe(true);
  });

  it("時点のないレビュー・単位のないカテゴリ（映画）は進捗で伏せない", () => {
    expect(progressGate({ ...base, progressPoint: null, viewer: { status: "in_progress", progress_current: 0 } })).toEqual({ hidden: false });
    expect(progressGate({ ...base, progressUnit: null, viewer: { status: "in_progress", progress_current: 0 } })).toEqual({ hidden: false });
  });
});

describe("formatProgressPoint", () => {
  it("単位を付けて表記し、単位や値がなければ null", () => {
    expect(formatProgressPoint(7, "話")).toBe("7話");
    expect(formatProgressPoint(1200, "ページ")).toBe("1,200ページ");
    expect(formatProgressPoint(null, "巻")).toBeNull();
    expect(formatProgressPoint(3, null)).toBeNull();
  });
});
