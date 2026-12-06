import {
  BarChart3,
  Compass,
  Home,
  Library,
  MessageSquareText,
  Settings,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; requiresAuth?: boolean };

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "ホーム", icon: Home },
  { href: "/works", label: "作品を探す", icon: Compass },
  { href: "/reviews", label: "レビュー", icon: MessageSquareText },
  { href: "/rankings", label: "ランキング", icon: Trophy },
];

export const PERSONAL_NAV: NavItem[] = [
  { href: "/library", label: "マイライブラリ", icon: Library, requiresAuth: true },
  { href: "/stats", label: "統計・分析", icon: BarChart3, requiresAuth: true },
  { href: "/following", label: "フォロー中", icon: Users, requiresAuth: true },
  { href: "/profile", label: "マイプロフィール", icon: User, requiresAuth: true },
  { href: "/settings", label: "設定", icon: Settings, requiresAuth: true },
];

export const MOBILE_NAV: NavItem[] = [
  { href: "/", label: "ホーム", icon: Home },
  { href: "/works", label: "探す", icon: Compass },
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
