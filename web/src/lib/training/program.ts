import type { WorkoutExercise, WorkoutSet } from "../db/schema";
import type { Lang } from "../i18n";

/**
 * Training like Hevy, but decided for you:
 * - Each person has a weekly template rotation.
 * - Double progression: keep the weight until every set reaches the top of the
 *   rep range, then add the increment and start again at the bottom.
 * - Readiness (WHOOP recovery / HRV / sleep) trims volume on bad days.
 */
export type Exercise = {
  id: string;
  name: string;
  kind: "barbell" | "dumbbell" | "machine" | "bodyweight" | "cardio";
  increment: number; // kg per step
  start: { male: number; female: number }; // first-session working weight, kg
};

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(
  ([
    ["squat", "杠铃深蹲", "barbell", 2.5, 60, 30],
    ["rdl", "罗马尼亚硬拉", "barbell", 2.5, 60, 30],
    ["leg_press", "腿举", "machine", 5, 120, 60],
    ["lunge", "哑铃箭步蹲", "dumbbell", 2, 14, 6],
    ["hip_thrust", "臀推", "barbell", 5, 60, 40],
    ["leg_curl", "腿弯举", "machine", 2.5, 35, 20],
    ["calf_raise", "提踵", "machine", 5, 60, 30],
    ["bench", "杠铃卧推", "barbell", 2.5, 60, 25],
    ["incline_db", "上斜哑铃卧推", "dumbbell", 2, 22, 8],
    ["ohp", "站姿推举", "barbell", 2.5, 35, 17.5],
    ["db_shoulder", "坐姿哑铃推举", "dumbbell", 2, 18, 6],
    ["row", "杠铃划船", "barbell", 2.5, 50, 25],
    ["lat_pulldown", "高位下拉", "machine", 2.5, 50, 30],
    ["cable_row", "坐姿绳索划船", "machine", 2.5, 50, 30],
    ["pullup", "引体向上（辅助）", "bodyweight", 0, 0, 0],
    ["lateral_raise", "哑铃侧平举", "dumbbell", 1, 8, 4],
    ["curl", "哑铃弯举", "dumbbell", 1, 12, 6],
    ["triceps", "绳索下压", "machine", 2.5, 25, 12.5],
    ["goblet", "高脚杯深蹲", "dumbbell", 2, 24, 12],
    ["db_rdl", "哑铃罗马尼亚硬拉", "dumbbell", 2, 24, 12],
    ["plank", "平板支撑（秒）", "bodyweight", 0, 0, 0],
    ["walk", "快走（分钟）", "cardio", 0, 0, 0],
  ] as const).map(([id, name, kind, increment, m, f]) => [id, { id, name, kind, increment, start: { male: m, female: f } }]),
);

const EXERCISE_EN: Record<string, string> = {
  squat: "Barbell squat", rdl: "Romanian deadlift", leg_press: "Leg press", lunge: "Dumbbell lunge", hip_thrust: "Hip thrust",
  leg_curl: "Leg curl", calf_raise: "Calf raise", bench: "Barbell bench press", incline_db: "Incline dumbbell press",
  ohp: "Standing overhead press", db_shoulder: "Seated dumbbell shoulder press", row: "Barbell row", lat_pulldown: "Lat pulldown",
  cable_row: "Seated cable row", pullup: "Pull-up (assisted)", lateral_raise: "Dumbbell lateral raise", curl: "Dumbbell curl",
  triceps: "Cable triceps pushdown", goblet: "Goblet squat", db_rdl: "Dumbbell Romanian deadlift", plank: "Plank (seconds)",
  walk: "Brisk walk (minutes)",
};

/** An exercise's name in this language (stored workouts keep the Chinese name). */
export const exerciseName = (id: string, stored: string, lang: Lang) => (lang === "en" ? EXERCISE_EN[id] ?? stored : stored);

export type Slot = { exerciseId: string; sets: number; repRange: [number, number]; restSec: number };
export type Template = { id: string; title: string; minutes: number; slots: Slot[] };

const S = (exerciseId: string, sets: number, lo: number, hi: number, restSec = 120): Slot => ({ exerciseId, sets, repRange: [lo, hi], restSec });

/** The person gaining: upper / lower, four days. */
export const GAIN_TEMPLATES: Template[] = [
  { id: "upper_a", title: "练上肢 A", minutes: 55, slots: [S("bench", 3, 6, 10, 150), S("row", 3, 6, 10, 150), S("ohp", 3, 6, 10), S("lat_pulldown", 3, 8, 12, 90), S("lateral_raise", 3, 12, 15, 60), S("curl", 2, 10, 12, 60)] },
  { id: "lower_a", title: "练腿 A", minutes: 50, slots: [S("squat", 3, 5, 8, 180), S("rdl", 3, 6, 10, 150), S("leg_press", 3, 8, 12), S("leg_curl", 3, 10, 12, 90), S("calf_raise", 3, 10, 15, 60)] },
  { id: "upper_b", title: "练上肢 B", minutes: 55, slots: [S("incline_db", 3, 8, 12), S("cable_row", 3, 8, 12), S("db_shoulder", 3, 8, 12), S("pullup", 3, 5, 10), S("triceps", 3, 10, 12, 60), S("lateral_raise", 2, 12, 15, 60)] },
  { id: "lower_b", title: "练腿 B", minutes: 50, slots: [S("rdl", 3, 6, 10, 150), S("lunge", 3, 8, 12), S("hip_thrust", 3, 8, 12), S("leg_curl", 3, 10, 12, 90), S("calf_raise", 3, 10, 15, 60)] },
];

/** The person losing: full body, three days; walking on the other days. */
export const LOSE_TEMPLATES: Template[] = [
  { id: "full_a", title: "全身训练 A", minutes: 45, slots: [S("goblet", 3, 8, 12), S("lat_pulldown", 3, 8, 12, 90), S("hip_thrust", 3, 10, 12), S("db_shoulder", 3, 8, 12, 90), S("plank", 3, 30, 45, 60)] },
  { id: "full_b", title: "全身训练 B", minutes: 45, slots: [S("db_rdl", 3, 8, 12), S("incline_db", 3, 8, 12, 90), S("lunge", 3, 8, 12), S("cable_row", 3, 10, 12, 90), S("lateral_raise", 2, 12, 15, 60)] },
  { id: "walk", title: "快走", minutes: 40, slots: [S("walk", 1, 30, 45, 0)] },
];

const TEMPLATE_EN: Record<string, string> = {
  upper_a: "Upper body A", lower_a: "Legs A", upper_b: "Upper body B", lower_b: "Legs B",
  full_a: "Full body A", full_b: "Full body B", walk: "Brisk walk",
};

/** A template's title in this language; `stored` is the title saved on the workout (Chinese). */
export const templateTitle = (id: string, stored: string, lang: Lang) => (lang === "en" ? TEMPLATE_EN[id] ?? stored : stored);

/** Which days are training days by default (0 = Sunday). */
export const SCHEDULE = { gain: [1, 2, 4, 5], lose: [1, 3, 5] } as const;

export function templatesFor(goal: "gain" | "lose") {
  return goal === "gain" ? GAIN_TEMPLATES : LOSE_TEMPLATES;
}

/** Next template in the rotation after the last finished one. */
export function nextTemplate(goal: "gain" | "lose", lastTemplateId: string | null, requested?: string): Template {
  const list = templatesFor(goal).filter((t) => t.id !== "walk");
  if (requested) {
    const byWord = list.find((t) => t.title.includes(requested) || t.id.includes(requested));
    if (byWord) {
      // Prefer the variant that is next in the rotation among matches.
      const matches = list.filter((t) => t.title.includes(requested));
      if (matches.length > 1 && lastTemplateId) {
        const lastIdx = matches.findIndex((t) => t.id === lastTemplateId);
        if (lastIdx >= 0) return matches[(lastIdx + 1) % matches.length];
      }
      return byWord;
    }
    if (/走|walk/.test(requested) && goal === "lose") return LOSE_TEMPLATES[2];
  }
  const i = list.findIndex((t) => t.id === lastTemplateId);
  return list[(i + 1) % list.length];
}

export type History = { exerciseId: string; sets: WorkoutSet[] }[];

const round = (kg: number, inc: number) => (inc > 0 ? Math.round(kg / inc) * inc : kg);

/** Double progression for one exercise given the last time it was done. */
export function prescribe(slot: Slot, sex: "male" | "female", last?: WorkoutSet[]): { kg: number; reps: number; hint: string } {
  const ex = EXERCISES[slot.exerciseId];
  const [lo, hi] = slot.repRange;
  if (ex.kind === "bodyweight" || ex.kind === "cardio") {
    const prevBest = last?.length ? Math.max(...last.map((s) => s.actualReps ?? s.reps)) : null;
    const reps = prevBest ? Math.min(hi, prevBest + (prevBest >= hi ? 0 : 1)) : lo;
    return { kg: 0, reps, hint: prevBest ? `上次最多 ${prevBest}，这次试 ${reps}` : `先做 ${lo}` };
  }
  if (!last || last.length === 0) {
    const kg = ex.start[sex];
    return { kg, reps: lo, hint: `第一次，先用 ${kg} kg × ${lo} 找感觉` };
  }
  const done = last.filter((s) => s.done);
  const lastKg = Math.max(...last.map((s) => s.kg));
  const allTop = done.length >= slot.sets && done.every((s) => (s.actualReps ?? s.reps) >= hi);
  const bestReps = Math.max(...done.map((s) => s.actualReps ?? s.reps), 0);
  if (allTop) {
    const kg = round(lastKg + ex.increment, ex.increment);
    return { kg, reps: lo, hint: `上次 ${lastKg} kg × ${hi} 都做到了，这次加到 ${kg} kg × ${lo}` };
  }
  const reps = Math.min(hi, Math.max(lo, bestReps + 1));
  return { kg: lastKg, reps, hint: `上次 ${lastKg} kg × ${bestReps || lo}，这次试 ${lastKg} kg × ${reps}` };
}

// Hints are stored in Chinese (as written by prescribe/buildWorkout) and put into English when shown.
const HINT_EN: [RegExp, (...m: string[]) => string][] = [
  [/^上次最多 (\S+)，这次试 (\S+)/, (a, b) => `Last time ${a} at most; try ${b} today`],
  [/^先做 (\S+)/, (a) => `Start with ${a}`],
  [/^第一次，先用 (\S+) kg × (\S+) 找感觉/, (a, b) => `First time: start at ${a} kg × ${b} to get the feel`],
  [/^上次 (\S+) kg × (\S+) 都做到了，这次加到 (\S+) kg × (\S+)/, (a, b, c, d) => `Hit ${a} kg × ${b} on every set last time; up to ${c} kg × ${d} today`],
  [/^上次 (\S+) kg × (\S+)，这次试 (\S+) kg × (\S+)/, (a, b, c, d) => `Last time ${a} kg × ${b}; try ${c} kg × ${d} today`],
];
const LOW_DAY = "（今天状态差，减一组、轻一点）";
const ADJUSTED_ZH = "今天恢复不好，每个动作少一组、重量降一成。";

export function hintText(hint: string, lang: Lang): string {
  if (lang === "zh" || !hint) return hint;
  const low = hint.endsWith(LOW_DAY);
  const base = low ? hint.slice(0, -LOW_DAY.length) : hint;
  for (const [re, en] of HINT_EN) {
    const m = base.match(re);
    if (m) return en(...m.slice(1)) + (low ? " (low recovery today: one set fewer, a bit lighter)" : "");
  }
  return hint;
}

export const adjustedText = (adjusted: string | null, lang: Lang) =>
  lang === "en" && adjusted === ADJUSTED_ZH ? "Recovery is poor today: one set fewer on each exercise and 10% less weight." : adjusted;

/** A stored workout's exercises in this language: names and hints. */
export const localExercises = <T extends WorkoutExercise>(xs: T[], lang: Lang): T[] =>
  lang === "zh" ? xs : xs.map((e) => ({ ...e, name: exerciseName(e.exerciseId, e.name, lang), hint: hintText(e.hint, lang) }));

export type Readiness = { level: "good" | "ok" | "low" | "unknown"; text: string };

/** Build today's workout from a template, history and readiness. */
export function buildWorkout(t: Template, sex: "male" | "female", history: History, readiness: Readiness): { exercises: WorkoutExercise[]; adjusted: string | null } {
  const trim = readiness.level === "low";
  const exercises = t.slots.map((slot) => {
    const last = history.find((h) => h.exerciseId === slot.exerciseId)?.sets;
    const p = prescribe(slot, sex, last);
    const n = trim ? Math.max(1, slot.sets - 1) : slot.sets;
    const kg = trim && p.kg > 0 ? round(p.kg * 0.9, EXERCISES[slot.exerciseId].increment || 1) : p.kg;
    return {
      exerciseId: slot.exerciseId,
      name: EXERCISES[slot.exerciseId].name,
      hint: trim ? p.hint + LOW_DAY : p.hint,
      repRange: slot.repRange,
      restSec: slot.restSec,
      sets: Array.from({ length: n }, () => ({ kg, reps: p.reps, done: false })),
    };
  });
  return { exercises, adjusted: trim ? ADJUSTED_ZH : null };
}
