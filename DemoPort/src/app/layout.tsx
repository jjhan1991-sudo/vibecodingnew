import type { Metadata } from "next";
import { Geist_Mono, Noto_Sans_KR } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { profile } from "@/lib/profile";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const description = `${profile.name} — ${profile.tagline}. 바이브코딩, 에이전틱 코딩, Python, SwiftUI를 배우고 있습니다.`;

export const metadata: Metadata = {
  title: `${profile.name} | 개발자 프로필`,
  description,
  openGraph: {
    title: `${profile.name} | 개발자 프로필`,
    description,
    type: "website",
    locale: "ko_KR",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main id="top" className="flex-1">
          {children}
        </main>
        <footer className="border-t py-6 text-center text-xs text-muted-foreground">
          © 2026 {profile.name}. Built with Next.js &amp; Claude Code.
        </footer>
      </body>
    </html>
  );
}
