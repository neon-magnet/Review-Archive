import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/data/auth";
import { countUnreadNotifications } from "@/lib/data/notifications";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ count: 0 }, { status: 401 });
  const count = await countUnreadNotifications(user.id);
  return NextResponse.json({ count }, { headers: { "Cache-Control": "no-store" } });
}
