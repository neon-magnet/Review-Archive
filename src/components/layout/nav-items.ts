import {
  BarChart3,
  Bell,
  Compass,
  Rss,
  ShieldCheck,
  Home,
  Library,
  MessageSquareText,
  Settings,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; requiresAuth?: boolean; adminOnly?: boolean };

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "ホーム", icon: Home },
  { href: "/explore", label: "作品を探す", icon: Compass },
  { href: "/reviews", label: "レビュー", icon: MessageSquareText },
  { href: "/rankings", label: "ランキング", icon: Trophy },
  { href: "/statistics", label: "統計", icon: BarChart3 },
];

export const PERSONAL_NAV: NavItem[] = [
  { href: "/library", label: "マイライブラリ", icon: Library, requiresAuth: true },
  { href: "/feed", label: "フィード", icon: Rss, requiresAuth: true },
  { href: "/notifications", label: "通知", icon: Bell, requiresAuth: true },
  { href: "/profile", label: "マイプロフィール", icon: User, requiresAuth: true },
  { href: "/settings", label: "設定", icon: Settings, requiresAuth: true },
  { href: "/admin", label: "管理画面", icon: ShieldCheck, requiresAuth: true, adminOnly: true },
];

export const MOBILE_NAV: NavItem[] = [
  { href: "/", label: "ホーム", icon: Home },
  { href: "/explore", label: "探す", icon: Compass },
  { href: "/rankings", label: "ランキング", icon: Trophy },
  { href: "/library", label: "ライブラリ", icon: Library, requiresAuth: true },
  { href: "/profile", label: "マイページ", icon: User, requiresAuth: true },
];

/** 現在のパスがナビ項目に該当するか */
export function isActivePath(pathname: string, href: string, profilePath?: string | null): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/profile" && profilePath) return pathname === "/profile" || pathname.startsWith(profilePath);
  return pathname === href || pathname.startsWith(`${href}/`);
}
