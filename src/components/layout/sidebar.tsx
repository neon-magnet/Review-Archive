"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MAIN_NAV, PERSONAL_NAV, isActivePath, type NavItem } from "./nav-items";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      <Icon className="size-4" />
      {item.label}
    </Link>
  );
}

export function Sidebar({ username, isAdmin = false }: { username: string | null; isAdmin?: boolean }) {
  const pathname = usePathname();
  const profilePath = username ? `/users/${username}` : null;

  return (
    <aside className="fixed top-14 bottom-0 left-0 hidden w-60 flex-col border-r bg-sidebar lg:flex">
      <nav aria-label="メインナビゲーション" className="flex flex-1 flex-col gap-6 overflow-y-auto p-3">
        <div className="grid gap-1">
          {MAIN_NAV.map((item) => (
            <NavLink key={item.href} item={item} active={isActivePath(pathname, item.href)} />
          ))}
        </div>
        <div className="grid gap-1">
          <p className="px-3 pb-1 text-xs font-medium tracking-wider text-muted-foreground/70 uppercase">マイページ</p>
          {PERSONAL_NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => (
            <NavLink key={item.href} item={item} active={isActivePath(pathname, item.href, profilePath)} />
          ))}
        </div>
      </nav>
      {username && (
        <div className="border-t p-3">
          <Button asChild className="w-full">
            <Link href="/works/new">
              <Plus />
              作品を登録
            </Link>
          </Button>
        </div>
      )}
    </aside>
  );
}
