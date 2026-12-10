"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** オフライン時に画面上部へ通知を表示する */
export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-14 z-50 flex items-center justify-center gap-2 bg-amber-500/90 px-4 py-1.5 text-sm text-black">
      <WifiOff className="size-4" />
      オフラインです。接続が回復するまで保存や読み込みができません。
    </div>
  );
}
