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

/** Tonight (the decision), Chat, Today and Activity (the record), switched at the top. `wide` lets a page use a laptop's width. */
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
        className={`press flex h-11 items-center justify-center border-b-2 px-2 text-[14px] sm:min-w-16 sm:px-4 sm:text-[15px] ${on ? "border-text font-semibold text-text" : "border-transparent text-text-2 hover:text-text"}`}>
        {label}
      </Link>
    );
  };
  return (
    <ToastProvider lift={path === "/"}>
      {/* The demo bar and the header span the window on every page; only the page below them is narrow or wide. */}
      <div className="flex min-h-dvh flex-col">
        {demo && me && <DemoBar demo={demo} meId={me.userId} />}
        <header className="safe-top sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-1 px-3 sm:px-5 lg:px-8">
            <Link href="/today" aria-label={streak ? s.streakOf(streak.count, streak.litToday) : s.streak} className="press flex h-11 min-w-11 items-center gap-1">
              <Flame size={18} state={streak?.litToday ? "lit" : "unlit"} />
              <span className={`num text-[15px] font-semibold ${streak?.litToday ? "text-text" : "text-text-2"}`}>{streak?.count ?? 0}</span>
            </Link>
            {/* Four places at most: the decision, the chat, the day, and the record. */}
            <nav className="flex gap-0.5 sm:gap-2">{tab("/tonight", s.tonight)}{tab("/", s.chat)}{tab("/today", s.today)}{tab("/activity", s.activity)}</nav>
            <Link href="/settings" aria-label={s.settings} className="press flex h-11 w-11 items-center justify-center">
              {me ? <Avatar initial={me.initial} color={me.color} size={32} /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
            </Link>
          </div>
        </header>
        <div className={`mx-auto flex w-full flex-1 flex-col ${wide ? "max-w-[1440px]" : "max-w-[480px] lg:max-w-[600px]"}`}>{children}</div>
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
