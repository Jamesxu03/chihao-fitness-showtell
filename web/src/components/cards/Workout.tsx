"use client";
import Link from "next/link";
import type { WorkoutCard } from "@/lib/agent/cards";
import { Check } from "../ui";
import { CardBox, type CardProps } from "./shared";
import { cards } from "@/lib/i18n/ui/cards";
import { useT } from "../I18n";

const kg = (n: number) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(2)));

/** In chat the workout is a short preview; the session itself is full screen (/workout/[id]). */
export function Workout(p: CardProps<WorkoutCard>) {
  const c = p.card;
  const s = useT(cards);
  const done = c.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const total = c.exercises.reduce((n, e) => n + e.sets.length, 0);
  const started = done > 0;
  return (
    <CardBox>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-title font-bold">{c.title}</p>
        <p className="num shrink-0 text-caption text-text-2">{s.aboutMin(c.minutes)}</p>
      </div>
      {c.readiness && <p className="text-caption text-text-2">{c.readiness}</p>}
      {c.adjusted && <p className="mt-2 rounded-2xl bg-warning-soft px-3 py-2 text-caption text-warning">{c.adjusted}</p>}
      <ul className="mt-3 divide-y divide-line/70">
        {c.exercises.map((e, i) => {
          const first = e.sets[0];
          const noWeight = !first || first.kg === 0;
          const exDone = e.sets.filter((s) => s.done).length;
          return (
            <li key={i} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">{e.name}</span>
              <span className="num flex shrink-0 items-center gap-1.5 text-caption text-text-2">
                {exDone === e.sets.length && exDone > 0 && <Check className="text-success" />}
                {s.sets(e.sets.length, noWeight ? (first ? String(first.reps) : null) : `${kg(first.kg)} kg × ${first.reps}`)}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        {c.status === "active" ? (
          <Link href={`/workout/${c.workoutId}`} className="press flex h-12 items-center justify-center rounded-full bg-primary font-medium text-on-primary">
            {started ? s.continueSets(done, total) : s.startWorkout}
          </Link>
        ) : (
          <p className="flex items-center gap-1.5">
            {c.status === "done" ? <><Check className="text-success" />{c.summary}</> : s.skipped}
          </p>
        )}
      </div>
    </CardBox>
  );
}
