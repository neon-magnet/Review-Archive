import Link from "next/link";

/** 外部データの出典表記を含むフッター */
export function Footer() {
  return (
    <footer className="mt-16 border-t pt-6 pb-4 text-xs leading-relaxed text-muted-foreground">
      <nav aria-label="フッター" className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/explore" className="hover:text-foreground">作品を探す</Link>
        <Link href="/rankings" className="hover:text-foreground">ランキング</Link>
        <Link href="/rankings/yearly" className="hover:text-foreground">年間ベスト</Link>
        <Link href="/statistics?tab=community" className="hover:text-foreground">コミュニティ統計</Link>
      </nav>
      <p>
        「サンプル」表示のある作品はデモ用の架空データで、実在の作品ではありません。
      </p>
      <p>
        外部から取り込んだ作品情報の出典: TMDB / AniList / Google Books / RAWG。
        This product uses the TMDB API but is not endorsed or certified by TMDB.
        各作品ページに取得元へのリンクを表示しています。
      </p>
      <p className="mt-2">© Review Archive</p>
    </footer>
  );
}
