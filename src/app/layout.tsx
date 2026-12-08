import type { Metadata, Viewport } from "next";
import { getSiteUrl } from "@/lib/env";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Footer } from "@/components/layout/footer";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { getCurrentUser } from "@/lib/data/auth";
import { countUnreadNotifications } from "@/lib/data/notifications";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const DESCRIPTION = "好きな作品を記録する。評価する。誰かの感想に出会う。漫画・アニメ・映画・ゲーム・小説のレビューコミュニティ。";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { default: "Review Archive", template: "%s | Review Archive" },
  description: DESCRIPTION,
  applicationName: "Review Archive",
  openGraph: { type: "website", siteName: "Review Archive", locale: "ja_JP", title: "Review Archive", description: DESCRIPTION },
  twitter: { card: "summary" },
};

export const viewport: Viewport = {
  themeColor: "#121216",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const unreadCount = user ? await countUnreadNotifications(user.id) : 0;

  return (
    <html lang="ja" className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Providers>
          <Header user={user} unreadCount={unreadCount} />
          <OfflineBanner />
          <Sidebar username={user?.profile.username ?? null} isAdmin={user?.isAdmin ?? false} />
          <main className="min-h-dvh pt-14 pb-20 lg:pb-0 lg:pl-60">
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
              <a href="#main" className="sr-only focus:not-sr-only">本文へスキップ</a>
              <div id="main">{children}</div>
              <Footer />
            </div>
          </main>
          <BottomNav username={user?.profile.username ?? null} />
        </Providers>
      </body>
    </html>
  );
}
