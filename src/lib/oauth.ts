/**
 * OAuth ログインの対応プロバイダ。
 * 有効化するプロバイダは環境変数 AUTH_OAUTH_PROVIDERS（カンマ区切り）で指定する。
 * クライアント ID / シークレットは Supabase 側（ダッシュボードまたは supabase/config.toml の
 * env() 参照）に設定し、このアプリのコードやクライアントには一切渡さない。
 */
export const OAUTH_PROVIDERS = {
  google: "Google",
  github: "GitHub",
  discord: "Discord",
  twitter: "X (Twitter)",
  apple: "Apple",
} as const;

export type OAuthProvider = keyof typeof OAUTH_PROVIDERS;

export function isOAuthProvider(value: string): value is OAuthProvider {
  return Object.hasOwn(OAUTH_PROVIDERS, value);
}

export function parseOAuthProviders(raw: string | undefined): OAuthProvider[] {
  const list = (raw ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(isOAuthProvider);
  return [...new Set(list)];
}

export function getEnabledOAuthProviders(): OAuthProvider[] {
  return parseOAuthProviders(process.env.AUTH_OAUTH_PROVIDERS);
}
