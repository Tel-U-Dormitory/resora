import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/site-footer";
import { PageTransition } from "@/components/site/page-transition";
import { SmoothScroll } from "@/components/site/smooth-scroll";
import { PhotoParallax } from "@/components/site/photo-parallax";
import { SiteHeader } from "@/components/site/site-header";
import { publicSiteUrl } from "@/features/site-content/site-url";
import "./globals.css";

// Font di-host sendiri, jadi build tidak bergantung pada Google Fonts.
const sans = localFont({
  src: "../assets/fonts/figtree-latin-wght-normal.woff2",
  variable: "--font-sans",
  weight: "300 900",
  display: "swap",
});
const display = localFont({
  src: "../assets/fonts/anton-latin-400-normal.woff2",
  variable: "--font-display",
  weight: "400",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  // Read after a request arrives so one image can serve staging/production
  // origins without freezing NEXT_PUBLIC_* values at build time.
  await connection();
  const siteUrl = publicSiteUrl(process.env.SITE_URL ?? (process.env.NODE_ENV !== "production" ? process.env.NEXT_PUBLIC_SITE_URL : undefined), process.env.NODE_ENV);
  return {
  metadataBase: siteUrl,
  title: { default: "Telkom University Dormitory", template: "%s | Telkom University Dormitory" },
  description: "Informasi kehidupan asrama, kegiatan, berita, dan profil Senior Resident Telkom University Dormitory.",
  openGraph: { type: "website", locale: "id_ID", siteName: "Telkom University Dormitory" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#e1112b" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${sans.variable} ${display.variable}`} data-scroll-behavior="smooth" data-tone="dark">
      <body>
        <a className="skip-link" href="#konten">Lewati ke konten</a>
        <SmoothScroll />
        <PhotoParallax />
        <SiteHeader />
        <PageTransition>{children}</PageTransition>
        <SiteFooter />
      </body>
    </html>
  );
}
