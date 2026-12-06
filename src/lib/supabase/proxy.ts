import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "@/lib/env";

/** ログインが必要なパス */
const PROTECTED_PREFIXES = [
  "/library",
  "/feed",
  "/notifications",
  "/settings",
  "/profile",
  "/works/new",
  "/reviews/new",
  "/admin",
  "/reset-password",
];
const PROTECTED_PATTERNS = [/^\/works\/[^/]+\/edit$/, /^\/reviews\/[^/]+\/edit$/];

export function isProtectedPath(pathname: string): boolean {
  return (
    PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    PROTECTED_PATTERNS.some((re) => re.test(pathname))
  );
}

/**
 * リクエストごとに Supabase のセッション（Cookie）を更新し、
 * 未ログインで保護されたページへアクセスした場合はログイン画面へリダイレクトする。
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        if (headers) {
          for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
        }
      },
    },
  });

  // getClaims() は JWT を検証し、必要に応じてトークンをリフレッシュする
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const { pathname, search } = request.nextUrl;
  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/register")) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}
