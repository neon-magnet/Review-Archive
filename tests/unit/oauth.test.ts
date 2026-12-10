import { describe, expect, it } from "vitest";
import { parseOAuthProviders } from "@/lib/oauth";

describe("parseOAuthProviders", () => {
  it("未設定なら空", () => {
    expect(parseOAuthProviders(undefined)).toEqual([]);
    expect(parseOAuthProviders("")).toEqual([]);
  });
  it("対応プロバイダのみを重複なく返す", () => {
    expect(parseOAuthProviders(" Google, github,unknown,google,__proto__")).toEqual(["google", "github"]);
  });
});
