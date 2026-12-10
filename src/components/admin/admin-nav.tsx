"use client";

import { usePathname } from "next/navigation";
import { TabLinks } from "@/components/layout/tab-links";

const ITEMS = [
  { href: "/admin", label: "概要" },
  { href: "/admin/users", label: "ユーザー" },
  { href: "/admin/reports", label: "通報" },
  { href: "/admin/tags", label: "タグ" },
  { href: "/admin/works", label: "作品の統合" },
];

export function AdminNav() {
  const pathname = usePathname();
  return <TabLinks label="管理メニュー" items={ITEMS.map((i) => ({ ...i, active: i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href) }))} />;
}
