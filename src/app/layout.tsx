import { RSS_ALTERNATE, SITE_OPEN_GRAPH } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import {
  IBM_Plex_Mono,
  Noto_Sans_KR,
  Noto_Serif_KR,
  Source_Serif_4,
} from "next/font/google";
import { NavigationProgress } from "@/components/navigation-progress";
import { Providers } from "@/components/providers";
import { SiteAnalytics } from "@/components/site-analytics";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getSiteIntro } from "@/lib/site-settings";
import "./globals.css";

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

// Korean glyphs: next/font splits the file by unicode-range, so no Korean subset is needed.
const notoSerifKr = Noto_Serif_KR({
  variable: "--font-noto-serif-kr",
  weight: ["400", "600", "700"],
  preload: false,
});

const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const intro = await getSiteIntro();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
    description: intro,
    alternates: { types: RSS_ALTERNATE },
    openGraph: { ...SITE_OPEN_GRAPH, title: SITE_NAME, description: intro },
    twitter: { card: "summary_large_image" },
    ...(process.env.GOOGLE_SITE_VERIFICATION
      ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
      : {}),
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      // Smooth scrolling is for in-page links (the table of contents); route changes jump.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${sourceSerif.variable} ${notoSerifKr.variable} ${notoSansKr.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NavigationProgress />
        <Providers>{children}</Providers>
        <SiteAnalytics />
      </body>
    </html>
  );
}
