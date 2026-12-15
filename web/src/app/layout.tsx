import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { LangProvider } from "@/components/I18n";
import { getLang } from "@/lib/i18n/server";
import "./globals.css";

// The rounded face from the Figma file. next/font downloads it at build time and serves it
// from this app, so the page makes no request to Google.
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

// Static, so the shell can be prerendered. LangProvider sets the Chinese title in Chinese mode.
export const metadata: Metadata = {
  title: "Eat well, train well",
  description: "Food, training and grocery helper for two people",
  // English by default, like the title; LangProvider switches both to Chinese in Chinese mode.
  manifest: "/manifest.en.webmanifest",
  appleWebApp: { capable: true, title: "Eat well, train well", statusBarStyle: "default" },
  icons: { icon: "/icons/favicon-32.png", apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

/** Reads the language cookie per request, so it sits inside Suspense (cacheComponents). */
async function WithLang({ children }: { children: ReactNode }) {
  return <LangProvider lang={await getLang()}>{children}</LangProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Suspense>
          <WithLang>{children}</WithLang>
        </Suspense>
      </body>
    </html>
  );
}
