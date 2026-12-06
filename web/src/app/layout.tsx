import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";

// Rounded, friendly Latin letters and numbers; Chinese falls back to the system font.
const round = Nunito({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-round", display: "swap" });

export const metadata: Metadata = {
  title: "吃好练好",
  description: "两个人的饮食、训练和买菜助手",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "吃好练好", statusBarStyle: "default" },
  icons: { icon: "/icons/favicon-32.png", apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#10151a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className={`h-full antialiased ${round.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
