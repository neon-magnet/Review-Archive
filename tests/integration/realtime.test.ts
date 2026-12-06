/**
 * 通知のリアルタイム配信（Supabase Realtime）の統合テスト。
 * Realtime サービスが起動していない環境ではスキップする。
 */
import { describe, expect, it } from "vitest";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const enabled = Boolean(url && key);

type Client = SupabaseClient<Database>;

async function signIn(email: string): Promise<{ client: Client; userId: string }> {
  const client = createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: "password123" });
  if (error || !data.session) throw error ?? new Error("sign in failed");
  await client.realtime.setAuth(data.session.access_token);
  return { client, userId: data.user.id };
}

/** postgres_changes の購読が DB 側で有効になる（system メッセージを受け取る）まで待つ */
function subscribe(client: Client, targetUserId: string, received: string[]): Promise<RealtimeChannel | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 20_000);
    const channel = client
      .channel(`test-notifications-${targetUserId}-${Math.random()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${targetUserId}` }, (payload) => {
        received.push((payload.new as { title: string | null }).title ?? "");
      })
      .on("system", {}, (message: { extension?: string; status?: string }) => {
        if (message.extension === "postgres_changes" && message.status === "ok") {
          clearTimeout(timer);
          resolve(channel);
        }
      })
      .subscribe();
  });
}

const realtimeAvailable = enabled
  ? await fetch(`${url}/realtime/v1/api/ping`).then((r) => r.status < 500, () => false)
  : false;

describe.skipIf(!realtimeAvailable)("通知のリアルタイム配信", () => {
  it("本人には即時に配信され、他人宛ての通知は購読しても届かない", async () => {
    const [demo, aoi, ren] = await Promise.all(["demo", "aoi", "ren"].map((u) => signIn(`${u}@example.com`)));
    const aoiReceived: string[] = [];
    const snooped: string[] = [];
    const ch1 = await subscribe(aoi.client, aoi.userId, aoiReceived);
    const ch2 = await subscribe(ren.client, aoi.userId, snooped); // ren が aoi 宛てを覗こうとする
    expect(ch1).not.toBeNull();
    expect(ch2).not.toBeNull();

    const title = `リアルタイム通知テスト ${Date.now()}`;
    const { error } = await demo.client.rpc("broadcast_announcement", { p_title: title, p_body: "テスト" });
    expect(error).toBeNull();

    for (let i = 0; i < 50 && !aoiReceived.includes(title); i++) await new Promise((r) => setTimeout(r, 200));
    expect(aoiReceived).toContain(title);
    await new Promise((r) => setTimeout(r, 1000));
    expect(snooped).not.toContain(title);

    await Promise.all([aoi.client.removeAllChannels(), ren.client.removeAllChannels()]);
  }, 60_000);
});
