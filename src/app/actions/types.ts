export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function zodFieldErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** PostgREST / Postgres のエラーをユーザー向けメッセージに変換 */
export function dbErrorMessage(error: { code?: string; message: string } | null | undefined, fallback = "処理に失敗しました"): string {
  if (!error) return fallback;
  switch (error.code) {
    case "23505":
      return "既に登録されています";
    case "42501":
      return "この操作を行う権限がありません";
    case "23503":
      return "関連するデータが見つかりません";
    case "23514":
      return "入力内容が制約を満たしていません";
    case "PGRST301":
    case "PGRST303":
      return "ログインの有効期限が切れました。再度ログインしてください";
    default:
      return fallback;
  }
}
