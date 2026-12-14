"use client";
import { useEffect, useState } from "react";
import type { DayState } from "@/lib/streak/compute";
import { streak as S } from "@/lib/i18n/ui/streak";
import { useT } from "../I18n";

/**
 * Our flame: three flat layers (outer, inner, core), no gradients. Lit = warm and
 * gently flickering; unlit = grey; frozen = icy blue.
 */
export function Flame({ size = 48, state = "lit", animate = true, className = "" }: { size?: number; state?: "lit" | "unlit" | "frozen"; animate?: boolean; className?: string }) {
  const c = state === "lit"
    ? { outer: "var(--flame)", inner: "var(--flame-2)", core: "#fff4cc" }
    : state === "frozen"
      ? { outer: "var(--sky)", inner: "#9fd4fb", core: "#e8f5ff" }
      : { outer: "var(--control)", inner: "var(--line)", core: "var(--surface-2)" };
  return (
    <svg viewBox="0 0 64 80" width={size} height={size * 1.25} className={`${state === "lit" && animate ? "flicker" : ""} ${className}`} aria-hidden>
      <path fill={c.outer} d="M32 3c8 14 25 25 25 47 0 16-11 27-25 27S7 66 7 50c0-12 6-20 12-27 1 8 4 13 9 15-3-13-1-24 4-35z" />
      <path fill={c.inner} d="M32 33c5 8 13 13 13 23 0 8-6 14-13 14s-13-6-13-14c0-6 4-10 7-13 1 4 3 6 6 7-1-5-1-11 0-17z" />
      <ellipse fill={c.core} cx="32" cy="60" rx="6" ry="7" />
    </svg>
  );
}

/** Mon..Sun circles: lit = orange with a drawn check, frozen = blue, today = dashed ring. */
export function WeekRow({ week, celebrate = false }: { week: { day: string; state: DayState }[]; celebrate?: boolean }) {
  const s = useT(S);
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label={s.thisWeek}>
      {week.map((d, i) => (
        <li key={d.day} className="flex flex-col items-center gap-1">
          <span className={`text-caption font-extrabold ${d.state === "today" || (celebrate && d.state === "lit" && i === week.findLastIndex((x) => x.state === "lit")) ? "text-flame" : "text-text-2"}`}>{s.weekdays[i]}</span>
          <DayDot state={d.state} delay={celebrate ? 120 + i * 70 : 0} />
        </li>
      ))}
    </ol>
  );
}

function DayDot({ state, delay }: { state: DayState; delay: number }) {
  const s = useT(S);
  const base = "flex h-9 w-9 items-center justify-center rounded-full";
  if (state === "lit") {
    return (
      <span className={`${base} bg-flame text-white ${delay ? "pop" : ""}`} style={{ animationDelay: `${delay}ms` }}>
        <svg viewBox="0 0 24 24" width="18" height="18" className="draw" style={{ ["--d" as string]: `${delay + 180}ms` }} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
    );
  }
  if (state === "frozen") {
    return (
      <span className={`${base} bg-sky text-white`} title={s.usedFreeze}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" /></svg>
      </span>
    );
  }
  if (state === "today") return <span className={`${base} border-[3px] border-dashed border-flame bg-flame-soft`} />;
  if (state === "missed") return <span className={`${base} bg-surface-2`}><span className="h-1.5 w-1.5 rounded-full bg-control" /></span>;
  return <span className={`${base} border-2 border-line`} />;
}

/** Rolls the number up from `from` to `to` (Duolingo-style ticker). */
export function Ticker({ from, to, className = "" }: { from: number; to: number; className?: string }) {
  const [rolled, setRolled] = useState(from === to);
  useEffect(() => {
    if (from === to) return;
    const t = setTimeout(() => setRolled(true), 450);
    return () => clearTimeout(t);
  }, [from, to]);
  if (from === to || !rolled) {
    return <span className={`num inline-block ${className}`}>{from}</span>;
  }
  return (
    <span className={`num relative inline-grid overflow-hidden ${className}`}>
      <span className="tick-out col-start-1 row-start-1" aria-hidden>{from}</span>
      <span className="tick-in col-start-1 row-start-1">{to}</span>
    </span>
  );
}

/** Freeze count as small ice cubes. */
export function Freezes({ n }: { n: number }) {
  const s = useT(S);
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-1 text-caption font-extrabold text-sky" title={s.freezeTip}>
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" /></svg>
      {s.freezes(n)}
    </span>
  );
}
