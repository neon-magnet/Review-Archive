import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CurrentUser } from "@/lib/data/types";
import { GlobalSearch } from "./global-search";
import { MobileSearch } from "./mobile-search";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-sm font-black text-primary-foreground">
        R
      </span>
      <span className="hidden sm:inline">Review Archive</span>
    </Link>
  );
}

export function Header({ user, unreadCount }: { user: CurrentUser | null; unreadCount: number }) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 h-14 border-b bg-background/90 backdrop-blur">
      <div className="flex h-full items-center gap-3 px-4 lg:px-6">
        <div className="lg:w-52">
          <Logo />
        </div>
        <Suspense fallback={<div className="hidden max-w-xl flex-1 md:block" />}>
          <GlobalSearch className="hidden max-w-xl flex-1 md:block" />
        </Suspense>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Suspense>
            <MobileSearch />
          </Suspense>
          {user ? (
            <>
              <Button asChild variant="ghost" size="icon" className="lg:hidden" aria-label="作品を登録">
                <Link href="/works/new">
                  <Plus className="size-5" />
                </Link>
              </Button>
              <NotificationBell userId={user.id} initialCount={unreadCount} />
              <UserMenu profile={user.profile} isAdmin={user.isAdmin} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">ログイン</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">新規登録</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
