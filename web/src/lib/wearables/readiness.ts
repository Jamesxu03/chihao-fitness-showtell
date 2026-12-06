import type { Readiness } from "../training/program";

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
export function readiness(today: WearableDay | undefined, history: WearableDay[]): Readiness {
  if (!today) return { level: "unknown", text: "" };
  if (today.recovery != null) {
    const r = today.recovery;
    if (r >= 67) return { level: "good", text: `恢复 ${Math.round(r)}%，按计划练` };
    if (r >= 34) return { level: "ok", text: `恢复 ${Math.round(r)}%，正常练，别冲重量` };
    return { level: "low", text: `恢复只有 ${Math.round(r)}%，今天轻一点` };
  }
  let points = 0;
  let n = 0;
  const notes: string[] = [];
  const base = history.filter((h) => h.day < today.day).slice(-7);
  const hrvBase = base.map((b) => b.hrv).filter((x): x is number => x != null);
  if (today.hrv != null && hrvBase.length >= 3) {
    const ratio = today.hrv / mean(hrvBase);
    n++;
    if (ratio < 0.85) { points -= 1; notes.push("心率变异性偏低"); } else if (ratio > 1.05) points += 1;
  }
  const rhrBase = base.map((b) => b.rhr).filter((x): x is number => x != null);
  if (today.rhr != null && rhrBase.length >= 3) {
    n++;
    if (today.rhr - mean(rhrBase) >= 5) { points -= 1; notes.push("静息心率偏高"); }
  }
  if (today.sleepHours != null) {
    n++;
    if (today.sleepHours < 6) { points -= 1; notes.push(`只睡了 ${today.sleepHours.toFixed(1)} 小时`); }
    else if (today.sleepHours >= 7.5) points += 1;
  }
  if (n === 0) return { level: "unknown", text: "" };
  if (points <= -2) return { level: "low", text: `${notes.join("，")}，今天轻一点` };
  if (points < 0) return { level: "ok", text: `${notes.join("，")}，正常练，别冲重量` };
  return { level: "good", text: "状态不错，按计划练" };
}
