import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Preloader } from "@/components/motion/preloader";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { CustomCursor } from "@/components/motion/custom-cursor";
import { getSiteUrl } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "MNTA — Game & Software Development Studio, Surabaya",
    template: "%s — MNTA",
  },
  description:
    "Game and software development studio based in Surabaya, Indonesia. Building PC games, web applications, and internal tools.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "MNTA",
    title: "MNTA — Game & Software Development Studio, Surabaya",
    description:
      "Game and software development studio based in Surabaya, Indonesia. Building PC games, web applications, and internal tools.",
  },
  twitter: {
    card: "summary_large_image",
    title: "MNTA — Game & Software Development Studio, Surabaya",
    description:
      "Game and software development studio based in Surabaya, Indonesia.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[2px] focus:border focus:border-[var(--fg)] focus:bg-[var(--bg)] focus:px-3 focus:py-2 focus:text-xs"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <Suspense fallback={null}>
            <Preloader />
            <SmoothScroll />
            <CustomCursor />
          </Suspense>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
