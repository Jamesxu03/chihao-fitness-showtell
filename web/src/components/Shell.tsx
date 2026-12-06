"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { Avatar, ToastProvider } from "./ui";

type Me = { me: { initial: string; color: "him" | "her" } };

/** Two pages only: 聊天 and 今日, switched at the top (DESIGN.md §1). */
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [me, setMe] = useState<Me["me"] | null>(null);
  useEffect(() => {
    api<Me>("/api/me").then((r) => setMe(r.me)).catch(() => {});
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  const tab = (href: string, label: string) => {
    const on = path === href;
    return (
      <Link href={href} aria-current={on ? "page" : undefined}
        className={`press flex h-9 min-w-20 items-center justify-center rounded-full px-5 text-[15px] ${on ? "bg-surface font-medium text-text shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-text-2"}`}>
        {label}
      </Link>
    );
  };
  return (
    <ToastProvider>
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
        <header className="safe-top sticky top-0 z-30 bg-bg/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between px-5">
            <span className="w-11" />
            <nav className="flex rounded-full bg-surface-2 p-1">{tab("/", "聊天")}{tab("/today", "今日")}</nav>
            <Link href="/settings" aria-label="设置" className="press flex h-11 w-11 items-center justify-center">
              {me ? <Avatar initial={me.initial} color={me.color} size={32} /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
            </Link>
          </div>
        </header>
        {children}
      </div>
    </ToastProvider>
  );
}
