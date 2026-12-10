import { ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/lib/data/auth";

/** 管理画面。requireAdmin で画面を保護し、各操作は DB 側の is_admin() でも検証する */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-2 text-sm text-amber-300">
        <ShieldCheck className="size-4" />
        管理者メニュー
      </div>
      <AdminNav />
      {children}
    </div>
  );
}
