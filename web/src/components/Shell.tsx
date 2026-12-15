"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { api } from "@/lib/client";
import { Avatar, ToastProvider } from "./ui";
import { Flame } from "./streak/Flame";
import { ClayChat, ClayLog, ClayPot, ClayToday } from "./clay/Clay";
import { usePressFeedback } from "./press";
import { DemoBar, type DemoInfo } from "./DemoBar";
import { VIEWER_EVENT, ViewAs } from "./ViewAs";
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
  usePressFeedback();
  useEffect(() => {
    const who = () => api<Me>("/api/me").then((r) => { setMe(r.me); setDemo(r.demo); }).catch(() => {});
    who();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const load = () => api<{ me: Streak }>("/api/streak").then((r) => { setStreak(r.me); setBadge(r.me); }).catch(() => {});
    load();
    // Chat fires this after a log so the flame in the header lights up at once.
    const onStreak = (e: Event) => { const s = (e as CustomEvent<Streak>).detail; if (s) { setStreak(s); setBadge(s); } else load(); };
    const onVis = () => document.visibilityState === "visible" && load();
    // "View as" changed the session: the header follows without a reload.
    const onViewer = () => { who(); load(); };
    window.addEventListener("streak", onStreak);
    window.addEventListener(VIEWER_EVENT, onViewer);
    document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("streak", onStreak); window.removeEventListener(VIEWER_EVENT, onViewer); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  /**
   * The four places are also the page title: the one you are on is written large with its
   * icon, as in the Figma header, and the others sit next to it as quiet links. From 1024 px
   * every place shows its icon; on a phone only the current one does, so the row fits.
   * The pot is drawn with air around it, so it is set larger than the other three.
   */
  const tab = (href: string, label: string, Icon: typeof ClayPot, big: number, small: number) => {
    const on = path === href;
    return (
      <Link href={href} aria-current={on ? "page" : undefined}
        className={`clay-host press flex h-11 items-center gap-1.5 whitespace-nowrap lg:gap-2 ${on
          ? "text-[19px] font-black leading-6 tracking-[-0.02em] text-text lg:text-[24px] lg:leading-[30px]"
          : "text-[14px] font-extrabold text-text-2 hover:text-text lg:text-[15px]"}`}>
        <Icon size={on ? big : small} className={on ? "max-lg:!h-8 max-lg:!w-8" : "max-lg:hidden"} />
        {label}
      </Link>
    );
  };
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider lift={path === "/"}>
        {/* The demo bar and the header span the window on every page; only the page below them is narrow or wide. */}
        <div className="flex min-h-dvh flex-col">
          {demo && me && <DemoBar demo={demo} meId={me.userId} />}
          <header className="safe-top sticky top-0 z-30 bg-bg/95 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 px-4 lg:h-[72px] lg:px-6">
              {/* Four places at most: the decision, the chat, the day, and the record. */}
              <nav className="flex min-w-0 items-center gap-3 sm:gap-5 lg:gap-7">{tab("/tonight", s.tonight, ClayPot, 54, 34)}{tab("/", s.chat, ClayChat, 40, 26)}{tab("/today", s.today, ClayToday, 42, 27)}{tab("/activity", s.activity, ClayLog, 40, 26)}</nav>
              {demo && me ? (
                // In the demo the header's right side is the viewer switch. On a phone it sits in the demo bar.
                <ViewAs demo={demo} meId={me.userId} className="max-lg:hidden" />
              ) : (
                <span className="flex items-center gap-1">
                  <Link href="/today" aria-label={streak ? s.streakOf(streak.count, streak.litToday) : s.streak} className="press flex h-11 min-w-11 items-center justify-center gap-1">
                    <Flame size={18} state={streak?.litToday ? "lit" : "unlit"} />
                    <span className={`num text-[15px] font-extrabold ${streak?.litToday ? "text-text" : "text-text-2"}`}>{streak?.count ?? 0}</span>
                  </Link>
                  <Link href="/settings" aria-label={s.settings} className="press flex h-11 w-11 items-center justify-center">
                    {me ? <Avatar initial={me.initial} color={me.color} size={32} /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
                  </Link>
                </span>
              )}
            </div>
          </header>
          <div className={`mx-auto flex w-full flex-1 flex-col ${wide ? "max-w-[1200px]" : "max-w-[480px] lg:max-w-[600px]"}`}>{children}</div>
        </div>
      </ToastProvider>
    </MotionConfig>
  );
}

/** Home-screen icon badge (installed PWA, iOS 16.4+): a dot of "1" until today is lit. */
function setBadge(s: Streak) {
  const n = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  if (s.litToday) n.clearAppBadge?.().catch(() => {});
  else n.setAppBadge?.(1).catch(() => {});
}
