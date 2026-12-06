"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Streak } from "@/lib/streak/compute";
import { Button } from "../ui";
import { Flame, Ticker, WeekRow } from "./Flame";

type StreakResp = { me: Streak; couple: Streak | null; partner: { initial: string; color: "him" | "her"; litToday: boolean } | null };

const KEY = "flame-celebrated";
const CONFETTI = ["var(--flame)", "var(--flame-2)", "var(--primary)", "var(--sky)", "var(--grape)", "var(--berry)"];

const LINES = [
  "一顿一顿来，火苗就一直亮着。",
  "今天的份已经到手了。",
  "记下来就算数，不用完美。",
  "又是一天，稳稳的。",
  "小小一步，连起来就很长。",
];
const MILESTONE_LINES: Record<number, string> = {
  3: "三天了，习惯开始成形。",
  7: "整整一周！还赚到一个冻结，漏一天也不怕。",
  14: "两周不间断，已经比大多数人走得远。",
  30: "一个月！这已经是你的日常了。",
  50: "五十天，火苗越烧越旺。",
  100: "一百天。真的很了不起。",
};

/**
 * After a log: if this is the first thing that lit today, show the full-screen flame
 * (grey → lit, counter rolls up, the week's checks draw in). Shown once per day.
 */
export function useStreakCelebration() {
  const [data, setData] = useState<StreakResp | null>(null);
  const check = useCallback(async () => {
    try {
      const r = await api<StreakResp>("/api/streak");
      window.dispatchEvent(new CustomEvent("streak", { detail: r.me }));
      if (r.me.litToday && localStorage.getItem(KEY) !== r.me.today) {
        localStorage.setItem(KEY, r.me.today);
        setData(r);
        navigator.vibrate?.([30, 40, 60]);
      }
    } catch { /* the flame can wait */ }
  }, []);
  const overlay = data ? <StreakCelebration data={data} onDone={() => setData(null)} /> : null;
  return { check, overlay };
}

function StreakCelebration({ data, onDone }: { data: StreakResp; onDone: () => void }) {
  const s = data.me;
  const [leaving, setLeaving] = useState(false);
  const milestone = s.milestone;
  const line = milestone ? (MILESTONE_LINES[milestone] ?? `${milestone} 天里程碑！`) : LINES[s.count % LINES.length];
  const done = () => { setLeaving(true); setTimeout(onDone, 220); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && done();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={`连续 ${s.count} 天`}
      className={`fixed inset-0 z-[60] flex flex-col bg-bg transition-opacity duration-200 ${leaving ? "opacity-0" : "fadein"}`}>
      {milestone && <Confetti />}
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center px-6 pt-[14vh] text-center">
        <div className="relative">
          <Sparkles />
          <div className="ignite"><Flame size={120} state="lit" /></div>
        </div>
        <p className="mt-2 leading-none text-flame">
          <Ticker from={Math.max(0, s.before)} to={s.count} className="text-[88px] font-black" />
        </p>
        <p className="rise mt-1 text-[22px] font-black text-flame" style={{ animationDelay: "500ms" }}>{milestone ? `${milestone} 天里程碑！` : "天连续"}</p>
        <p className="rise mt-3 font-bold text-text-2" style={{ animationDelay: "650ms" }}>{line}</p>

        <div className="rise tile mt-8 w-full p-4" style={{ animationDelay: "780ms" }}>
          <WeekRow week={s.week} celebrate />
          <p className="mt-3 text-caption font-bold text-text-2">
            {s.next ? <>再 <span className="num font-black text-flame">{s.next.inDays}</span> 天到 {s.next.at} 天</> : "已经走得很远了"}
            {s.freezes > 0 && <span className="text-sky"> · 冻结 ×{s.freezes}</span>}
          </p>
        </div>

        {data.couple && data.partner && (
          <p className="rise mt-4 text-caption font-bold text-text-2" style={{ animationDelay: "900ms" }}>
            {data.couple.litToday ? <>两个人一起 <span className="num font-black text-flame">{data.couple.count}</span> 天</> : `${data.partner.initial} 今天还没记，叫一下？`}
          </p>
        )}
      </div>
      <div className="safe-bottom mx-auto w-full max-w-[480px] px-6 pb-4">
        <Button variant="primary" tone="flame" size="lg" className="rise w-full" style={{ animationDelay: "1000ms" }} onClick={done} autoFocus>继续</Button>
      </div>
    </div>
  );
}

/** Four-point stars twinkling around the flame. */
export function Sparkles({ color = "var(--flame-2)" }: { color?: string }) {
  const spots = [[-58, 8, 18], [62, 0, 14], [-40, -46, 12], [48, -52, 20], [-66, 70, 10], [70, 64, 12]];
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {spots.map(([x, y, sz], i) => (
        <svg key={i} viewBox="0 0 24 24" width={sz} height={sz} className="twinkle absolute" style={{ left: x - sz / 2, top: y - sz / 2, ["--d" as string]: `${300 + i * 160}ms` }}>
          <path fill={color} d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" />
        </svg>
      ))}
    </div>
  );
}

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
