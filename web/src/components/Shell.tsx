"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { Avatar, ToastProvider } from "./ui";
import { Flame } from "./streak/Flame";
import { DemoBar, type DemoInfo } from "./DemoBar";
import type { Streak } from "@/lib/streak/compute";
import { shell } from "@/lib/i18n/ui/shell";
import { useT } from "./I18n";

type Me = { me: { userId: number; initial: string; color: "him" | "her" }; demo: DemoInfo | null };

/** Tonight (the decision), Chat and Today, switched at the top. `wide` lets a page use a laptop's width. */
export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const path = usePathname();
  const s = useT(shell);
  const [me, setMe] = useState<Me["me"] | null>(null);
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  const [streak, setStreak] = useState<Streak | null>(null);
  useEffect(() => {
    api<Me>("/api/me").then((r) => { setMe(r.me); setDemo(r.demo); }).catch(() => {});
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const load = () => api<{ me: Streak }>("/api/streak").then((r) => { setStreak(r.me); setBadge(r.me); }).catch(() => {});
    load();
    // Chat fires this after a log so the flame in the header lights up at once.
    const onStreak = (e: Event) => { const s = (e as CustomEvent<Streak>).detail; if (s) { setStreak(s); setBadge(s); } else load(); };
    const onVis = () => document.visibilityState === "visible" && load();
    window.addEventListener("streak", onStreak);
    document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("streak", onStreak); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  const tab = (href: string, label: string) => {
    const on = path === href;
    return (
      <Link href={href} aria-current={on ? "page" : undefined}
        className={`press flex h-9 min-w-16 items-center justify-center rounded-xl px-3 text-[15px] sm:px-5 font-extrabold ${on ? "border-2 border-sky bg-sky-soft text-sky" : "text-text-2"}`}>
        {label}
      </Link>
    );
  };
  return (
    <ToastProvider>
      <div className={`mx-auto flex min-h-dvh flex-col ${wide ? "max-w-[1440px]" : "max-w-[480px]"}`}>
        {demo && me && <DemoBar demo={demo} meId={me.userId} />}
        <header className="safe-top sticky top-0 z-30 bg-bg/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between px-5">
            <Link href="/today" aria-label={streak ? s.streakOf(streak.count, streak.litToday) : s.streak} className="press flex h-11 min-w-11 items-center gap-1">
              <Flame size={22} state={streak?.litToday ? "lit" : "unlit"} animate={false} />
              <span className={`num text-[17px] font-black ${streak?.litToday ? "text-flame" : "text-control"}`}>{streak?.count ?? 0}</span>
            </Link>
            <nav className="flex gap-1 rounded-2xl p-1">{tab("/tonight", s.tonight)}{tab("/", s.chat)}{tab("/today", s.today)}</nav>
            <Link href="/settings" aria-label={s.settings} className="press flex h-11 w-11 items-center justify-center">
              {me ? <Avatar initial={me.initial} color={me.color} size={32} /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
            </Link>
          </div>
        </header>
        {children}
      </div>
    </ToastProvider>
  );
}

/** Home-screen icon badge (installed PWA, iOS 16.4+): a dot of "1" until today is lit. */
function setBadge(s: Streak) {
  const n = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  if (s.litToday) n.clearAppBadge?.().catch(() => {});
  else n.setAppBadge?.(1).catch(() => {});
}
