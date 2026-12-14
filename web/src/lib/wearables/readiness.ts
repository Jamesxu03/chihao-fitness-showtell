import type { Readiness } from "../training/program";
import { dict, t, type Lang } from "../i18n";

const s = dict({
  en: {
    good: (r: number) => `Recovery ${r}%: train as planned`,
    ok: (r: number) => `Recovery ${r}%: train as normal, don't chase heavier weights`,
    low: (r: number) => `Recovery only ${r}%: go lighter today`,
    hrv: "HRV is low",
    rhr: "resting heart rate is high",
    sleep: (h: string) => `only ${h} h of sleep`,
    notesLow: (notes: string[]) => cap(notes.join(", ")) + ": go lighter today",
    notesOk: (notes: string[]) => cap(notes.join(", ")) + ": train as normal, don't chase heavier weights",
    fine: "Feeling good: train as planned",
  },
  zh: {
    good: (r) => `恢复 ${r}%，按计划练`,
    ok: (r) => `恢复 ${r}%，正常练，别冲重量`,
    low: (r) => `恢复只有 ${r}%，今天轻一点`,
    hrv: "心率变异性偏低",
    rhr: "静息心率偏高",
    sleep: (h) => `只睡了 ${h} 小时`,
    notesLow: (notes) => `${notes.join("，")}，今天轻一点`,
    notesOk: (notes) => `${notes.join("，")}，正常练，别冲重量`,
    fine: "状态不错，按计划练",
  },
});
function cap(x: string) { return x.charAt(0).toUpperCase() + x.slice(1); }

export type WearableDay = {
  day: string;
  source: string;
  recovery: number | null;
  hrv: number | null;
  rhr: number | null;
  sleepHours: number | null;
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Readiness for today.
 * - WHOOP: recovery % (green ≥ 67, yellow 34–66, red < 33) — WHOOP's own bands.
 * - Apple Health (Garmin syncs HRV, resting HR and sleep there): compare today
 *   with the person's own 7-day baseline.
 * - Nothing connected: unknown, and we never show a made-up number.
 */
export function readiness(today: WearableDay | undefined, history: WearableDay[], lang: Lang = "zh"): Readiness {
  if (!today) return { level: "unknown", text: "" };
  const w = t(s, lang);
  if (today.recovery != null) {
    const r = today.recovery;
    if (r >= 67) return { level: "good", text: w.good(Math.round(r)) };
    if (r >= 34) return { level: "ok", text: w.ok(Math.round(r)) };
    return { level: "low", text: w.low(Math.round(r)) };
  }
  let points = 0;
  let n = 0;
  const notes: string[] = [];
  const base = history.filter((h) => h.day < today.day).slice(-7);
  const hrvBase = base.map((b) => b.hrv).filter((x): x is number => x != null);
  if (today.hrv != null && hrvBase.length >= 3) {
    const ratio = today.hrv / mean(hrvBase);
    n++;
    if (ratio < 0.85) { points -= 1; notes.push(w.hrv); } else if (ratio > 1.05) points += 1;
  }
  const rhrBase = base.map((b) => b.rhr).filter((x): x is number => x != null);
  if (today.rhr != null && rhrBase.length >= 3) {
    n++;
    if (today.rhr - mean(rhrBase) >= 5) { points -= 1; notes.push(w.rhr); }
  }
  if (today.sleepHours != null) {
    n++;
    if (today.sleepHours < 6) { points -= 1; notes.push(w.sleep(today.sleepHours.toFixed(1))); }
    else if (today.sleepHours >= 7.5) points += 1;
  }
  if (n === 0) return { level: "unknown", text: "" };
  if (points <= -2) return { level: "low", text: w.notesLow(notes) };
  if (points < 0) return { level: "ok", text: w.notesOk(notes) };
  return { level: "good", text: w.fine };
}
