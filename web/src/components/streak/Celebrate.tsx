"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Streak } from "@/lib/streak/compute";
import { Button } from "../ui";
import { Flame, Ticker, WeekRow } from "./Flame";
import { streak as S } from "@/lib/i18n/ui/streak";
import { useT } from "../I18n";

export type StreakResp = { me: Streak; couple: Streak | null; partner: { initial: string; color: "him" | "her"; litToday: boolean } | null; demo?: boolean };

const KEY = "flame-celebrated";
const CONFETTI = ["var(--primary)", "var(--success)", "var(--warning)", "var(--him)", "var(--her)", "var(--text-2)"];

/**
 * Whether to show the full-screen flame after a log: the first thing that lit today, once a
 * day, and never in the public demo (DESIGN.md v3: the demo is for reading one decision).
 */
export function shouldCelebrate(r: Pick<StreakResp, "me" | "demo">, shownOn: string | null): boolean {
  return !r.demo && r.me.litToday && shownOn !== r.me.today;
}

/**
 * After a log: if this is the first thing that lit today, show the full-screen flame
 * (counter rolls up, the week's checks draw in). Real app only; not in the demo.
 */
export function useStreakCelebration() {
  const [data, setData] = useState<StreakResp | null>(null);
  const check = useCallback(async () => {
    try {
      const r = await api<StreakResp>("/api/streak");
      window.dispatchEvent(new CustomEvent("streak", { detail: r.me }));
      if (shouldCelebrate(r, localStorage.getItem(KEY))) {
        localStorage.setItem(KEY, r.me.today);
        setData(r);
        navigator.vibrate?.([30, 40, 60]);
      }
    } catch { /* the flame can wait */ }
  }, []);
  const overlay = data ? <StreakCelebration data={data} onDone={() => setData(null)} /> : null;
  return { check, overlay };
}

export function StreakCelebration({ data, onDone }: { data: StreakResp; onDone: () => void }) {
  const s = data.me;
  const L = useT(S);
  const [leaving, setLeaving] = useState(false);
  const milestone = s.milestone;
  const line = milestone ? (L.milestones[milestone] ?? L.milestone(milestone)) : L.lines[s.count % L.lines.length];
  const [nb, na] = s.next ? L.toNext(s.next.inDays, s.next.at) : ["", ""];
  const done = () => { setLeaving(true); setTimeout(onDone, 220); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && done();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={L.streakOf(s.count)}
      className={`fixed inset-0 z-[60] flex flex-col bg-bg transition-opacity duration-200 ${leaving ? "opacity-0" : "fadein"}`}>
      {milestone && <Confetti />}
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center px-6 pt-[14vh] text-center">
        <Flame size={72} state="lit" />
        <p className="mt-2 leading-none">
          <Ticker from={Math.max(0, s.before)} to={s.count} className="text-display font-semibold" />
        </p>
        <p className="rise mt-1 text-title font-semibold" style={{ animationDelay: "300ms" }}>{milestone ? L.milestone(milestone) : L.dayStreak}</p>
        <p className="rise mt-3 text-text-2" style={{ animationDelay: "400ms" }}>{line}</p>

        <div className="rise tile mt-8 w-full p-4" style={{ animationDelay: "500ms" }}>
          <WeekRow week={s.week} celebrate />
          <p className="mt-3 text-caption text-text-2">
            {s.next ? <>{nb}<span className="num font-semibold text-text">{s.next.inDays}</span>{na}</> : L.farAlready}
            {s.freezes > 0 && <span> · {L.freezes(s.freezes)}</span>}
          </p>
        </div>

        {data.couple && data.partner && (
          <p className="rise mt-4 text-caption text-text-2" style={{ animationDelay: "600ms" }}>
            {data.couple.litToday ? <>{L.together(data.couple.count)[0]}<span className="num font-semibold text-text">{data.couple.count}</span>{L.together(data.couple.count)[1]}</> : L.partnerNotYet(data.partner.initial)}
          </p>
        )}
      </div>
      <div className="safe-bottom mx-auto w-full max-w-[480px] px-6 pb-4">
        <Button variant="primary" size="lg" className="rise w-full" style={{ animationDelay: "600ms" }} onClick={done} autoFocus>{L.continue}</Button>
      </div>
    </div>
  );
}

/** Real app only, on a milestone day. Never on the demo path. */
export function Confetti({ n = 36 }: { n?: number }) {
  const [bits] = useState(() => Array.from({ length: n }, (_, i) => ({
    left: Math.random() * 100, dx: (Math.random() - 0.5) * 160, rot: 360 + Math.random() * 540,
    t: 2.2 + Math.random() * 1.4, d: Math.random() * 600, c: CONFETTI[i % CONFETTI.length], round: i % 3 === 0,
  })));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <span key={i} className="confetti" style={{
          left: `${b.left}%`, background: b.c, borderRadius: b.round ? 999 : 3, width: b.round ? 10 : 8, height: b.round ? 10 : 14,
          ["--dx" as string]: `${b.dx}px`, ["--rot" as string]: `${b.rot}deg`, ["--t" as string]: `${b.t}s`, ["--d" as string]: `${b.d}ms`,
        }} />
      ))}
    </div>
  );
}
