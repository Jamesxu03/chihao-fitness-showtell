"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fmt } from "@/lib/client";
import type { SessionView } from "@/lib/agent/workoutSession";
import { Button, Check, Spinner, ToastProvider, useToast } from "../ui";
import { Confetti, Sparkles, useStreakCelebration } from "../streak/Celebrate";
import { useT } from "../I18n";
import { workout as W } from "@/lib/i18n/ui/workout";
import { common } from "@/lib/i18n/ui/common";

/**
 * Full-screen workout, in the style of a gym logger: one table per exercise
 * (set / previous / KG / reps / ✓), tap ✓ to finish a set and start the rest timer,
 * + add set, and a rest bar at the bottom with −15 / +15 / skip.
 */
type Ex = SessionView["exercises"][number];
type Draft = Record<string, { kg: string; reps: string }>;

const key = (e: number, s: number) => `${e}:${s}`;
const mmss = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
};
const kgText = (n: number) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(2)));

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** A short beep when rest is over (the AudioContext is unlocked by the first tap). */
function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  const unlock = useCallback(() => {
    if (!ctx.current && typeof window !== "undefined" && "AudioContext" in window) ctx.current = new AudioContext();
  }, []);
  const beep = useCallback(() => {
    navigator.vibrate?.([200, 100, 200]);
    const c = ctx.current;
    if (!c) return;
    [0, 0.25].forEach((t) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, c.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.2, c.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.18);
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + t);
      o.stop(c.currentTime + t + 0.2);
    });
  }, []);
  return { unlock, beep };
}

function SessionInner({ id, initial }: { id: string; initial?: SessionView | null }) {
  const L = useT(W);
  const back = useT(common).backToChat;
  const [w, setW] = useState<SessionView | null>(initial ?? null);
  const [draft, setDraft] = useState<Draft>({});
  const [err, setErr] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const { unlock, beep } = useBeep();
  const { check: celebrateCheck, overlay: celebrateOverlay } = useStreakCelebration();
  const active = w?.status === "active";
  // A finished workout lights today's flame: celebrate once, right after finishing.
  const wasActive = useRef(false);
  useEffect(() => {
    if (w?.status === "active") wasActive.current = true;
    if (w?.status === "done" && wasActive.current) { wasActive.current = false; celebrateCheck(); }
  }, [w?.status, celebrateCheck]);
  const now = useNow(Boolean(active));

  const apply = useCallback((v: SessionView) => {
    setW(v);
    // Keep anything being typed; fill the rest from the server.
    setDraft((d) => {
      const next: Draft = {};
      v.exercises.forEach((e, ei) => e.sets.forEach((s, si) => {
        next[key(ei, si)] = d[key(ei, si)] && !s.done ? d[key(ei, si)] : { kg: kgText(s.kg), reps: String(s.actualReps ?? s.reps) };
      }));
      return next;
    });
  }, []);

  useEffect(() => {
    api<SessionView>(`/api/workouts/${id}`).then(apply).catch((e) => setErr((e as Error).message));
  }, [id, apply]);

  async function act(body: Record<string, unknown>, busyKey?: string) {
    unlock();
    if (busyKey) setBusy(busyKey);
    try {
      apply(await api<SessionView>(`/api/workouts/${id}`, { body }));
    } catch (e) {
      toast({ text: (e as Error).message });
      api<SessionView>(`/api/workouts/${id}`).then(apply).catch(() => {});
    } finally {
      if (busyKey) setBusy(null);
    }
  }

  // Rest timer: beep once when it reaches zero.
  const restLeft = w?.restUntil && active ? Math.ceil((Date.parse(w.restUntil) - now) / 1000) : 0;
  const beeped = useRef<string | null>(null);
  useEffect(() => {
    if (w?.restUntil && restLeft <= 0 && beeped.current !== w.restUntil && active) {
      beeped.current = w.restUntil;
      beep();
    }
  }, [restLeft, w?.restUntil, active, beep]);

  if (err) return <main className="px-5 pt-16 text-center text-text-2">{err}<div className="mt-4"><Link href="/" className="underline">{back}</Link></div></main>;
  if (!w) return <main className="flex min-h-dvh items-center justify-center text-text-2"><Spinner /></main>;

  const sets = w.exercises.flatMap((e) => e.sets);
  const doneSets = sets.filter((s) => s.done);
  const volume = w.exercises.reduce((v, e) => v + e.sets.filter((s) => s.done).reduce((a, s) => a + s.kg * (s.actualReps ?? s.reps), 0), 0);
  const elapsed = ((w.finishedAt ? Date.parse(w.finishedAt) : now) - Date.parse(w.startedAt)) / 1000;

  function toggle(ei: number, si: number) {
    const d = draft[key(ei, si)];
    const s = w!.exercises[ei].sets[si];
    // Optimistic: tick now, the server confirms.
    setW((x) => x && { ...x, exercises: x.exercises.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.map((ss, j) => j !== si ? ss : { ...ss, done: !ss.done }) }) });
    const kg = d ? Number(d.kg) : undefined;
    const reps = d ? Number(d.reps) : undefined;
    act({ type: "set", ex: ei, set: si, ...(kg != null && kg !== s.kg ? { kg } : {}), ...(reps != null && reps !== (s.actualReps ?? s.reps) ? { reps } : {}) });
  }

  function commit(ei: number, si: number, field: "kg" | "reps") {
    const d = draft[key(ei, si)];
    const s = w!.exercises[ei].sets[si];
    const v = Number(d?.[field]);
    if (!d || !Number.isFinite(v)) return;
    if (field === "kg" && v === s.kg) return;
    if (field === "reps" && v === (s.actualReps ?? s.reps)) return;
    act({ type: "edit", ex: ei, set: si, [field]: v });
  }

  function fillPrevious(ei: number, si: number, p: { kg: number; reps: number }) {
    setDraft((d) => ({ ...d, [key(ei, si)]: { kg: kgText(p.kg), reps: String(p.reps) } }));
    act({ type: "edit", ex: ei, set: si, kg: p.kg, reps: p.reps });
  }

  if (w.status !== "active") {
    const done = w.status === "done";
    return (
      <main className="relative flex min-h-dvh flex-col overflow-hidden px-5 pb-10 pt-14">
        {done && <Confetti n={28} />}
        <div className="stagger flex flex-col items-center text-center">
          <div className="relative" style={{ ["--i" as string]: 0 }}>
            {done && <Sparkles color="var(--sun)" />}
            <div className={`pop flex h-24 w-24 items-center justify-center rounded-[32px] ${done ? "bg-primary text-white" : "bg-surface-2 text-text-2"}`} style={{ boxShadow: done ? "0 6px 0 var(--primary-shade)" : undefined }}>
              <svg viewBox="0 0 24 24" width="52" height="52" className="draw" style={{ ["--d" as string]: "250ms" }} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </div>
          </div>
          <h1 className="mt-6 text-[28px] font-black leading-8" style={{ ["--i" as string]: 1 }}>{done ? L.doneTitle : L.skippedTitle}</h1>
          <p className="mt-1 font-bold text-text-2" style={{ ["--i" as string]: 2 }}>{w.title}</p>
          {w.summary && <p className="mt-2 font-bold text-text-2" style={{ ["--i" as string]: 3 }}>{w.summary}</p>}
        </div>
        <div className="stagger mt-8 grid grid-cols-3 gap-3" style={{ ["--d" as string]: "350ms" }}>
          {([[L.volume, `${fmt(volume)}`, "kg", "flame"], [L.setsDone, `${doneSets.length}/${sets.length}`, L.setsUnit, "primary"], [L.time, mmss(elapsed), "", "sky"]] as const).map(([k, v, unit, tone], i) => (
            <div key={k} className="overflow-hidden rounded-2xl border-2 text-center" style={{ borderColor: `var(--${tone})`, ["--i" as string]: i }}>
              <p className="py-1 text-caption font-black text-white" style={{ background: `var(--${tone})` }}>{k}</p>
              <p className="num py-3 text-[20px] font-black" style={{ color: `var(--${tone === "primary" ? "primary-shade" : tone === "sky" ? "sky-shade" : "flame-shade"})` }}>{v}<span className="text-caption"> {unit}</span></p>
            </div>
          ))}
        </div>
        <ul className="tile mt-6 divide-y-2 divide-line overflow-hidden">
          {w.exercises.map((e, ei) => {
            const doneS = e.sets.filter((x) => x.done);
            const best = doneS.reduce<(typeof doneS)[number] | null>((b, x) => (!b || x.kg * (x.actualReps ?? x.reps) > b.kg * (b.actualReps ?? b.reps) ? x : b), null);
            return (
              <li key={ei} className={`flex items-baseline justify-between gap-3 px-4 py-3 ${doneS.length ? "" : "text-text-2"}`}>
                <span className="min-w-0 truncate font-bold">{doneS.length ? `${doneS.length} × ` : ""}{e.name}</span>
                <span className="num shrink-0 text-caption font-bold text-text-2">
                  {best ? (best.kg > 0 ? L.best(kgText(best.kg), best.actualReps ?? best.reps) : L.bestReps(best.actualReps ?? best.reps)) : L.notDone}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto pt-10"><Link href="/" className="chunky flex h-14 items-center justify-center rounded-2xl bg-primary text-[17px] font-extrabold text-on-primary" style={{ ["--shade" as string]: "var(--primary-shade)" }}>{back}</Link></div>
        {celebrateOverlay}
      </main>
    );
  }

  return (
    <main className={`min-h-dvh ${restLeft > 0 ? "pb-40" : "pb-16"}`} onPointerDown={unlock}>
      <header className="safe-top sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-3">
          <Link href="/" aria-label={L.backTimer} className="press flex h-11 w-11 items-center justify-center text-title">‹</Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate font-medium leading-5">{w.title}</p>
            <p className="num text-caption text-text-2">{mmss(elapsed)}</p>
          </div>
          <button onClick={() => (doneSets.length < sets.length ? setConfirmEnd(true) : act({ type: "finish" }, "finish"))}
            className="chunky h-9 rounded-xl bg-primary px-4 text-[15px] font-extrabold text-on-primary" style={{ ["--shade" as string]: "var(--primary-shade)", ["--edge" as string]: "3px" }} disabled={busy === "finish"}>
            {busy === "finish" ? <Spinner /> : L.finish}
          </button>
        </div>
      </header>

      <div className="px-5">
        <Stats elapsed={elapsed} volume={volume} done={doneSets.length} total={sets.length} />
        {(w.readiness || w.adjusted) && (
          <p className={`mt-3 rounded-2xl px-4 py-2.5 text-caption ${w.adjusted ? "bg-warning-soft text-warning" : "bg-surface-2 text-text-2"}`}>
            {w.adjusted ?? w.readiness}
          </p>
        )}
      </div>

      <div className="mt-2 divide-y divide-line">
        {w.exercises.map((e, ei) => (
          <Exercise key={ei} e={e} ei={ei} draft={draft} setDraft={setDraft} busy={busy}
            onToggle={toggle} onCommit={commit} onPrevious={fillPrevious}
            onAdd={() => act({ type: "add_set", ex: ei }, `add${ei}`)}
            onRemove={(si) => act({ type: "remove_set", ex: ei, set: si })} />
        ))}
      </div>

      <div className="px-5 pt-6 text-center">
        <button className="press h-11 px-4 text-text-2" onClick={() => act({ type: "skip" }, "skip")}>{L.skipToday}</button>
      </div>

      {confirmEnd && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={() => setConfirmEnd(false)}>
          <div className="rise safe-bottom mx-auto w-full max-w-[480px] rounded-t-[28px] bg-bg px-5 pt-6" onClick={(ev) => ev.stopPropagation()}>
            <p className="text-title font-bold">{L.unticked(sets.length - doneSets.length)}</p>
            <p className="mt-1 text-text-2">{L.untickedNote}</p>
            <div className="mt-5 flex flex-col gap-2 pb-2">
              <Button variant="primary" size="md" onClick={() => { setConfirmEnd(false); act({ type: "finish" }, "finish"); }}>{L.stopHere}</Button>
              <Button variant="ghost" size="md" onClick={() => setConfirmEnd(false)}>{L.keepGoing}</Button>
            </div>
          </div>
        </div>
      )}

      {restLeft > 0 && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] px-3">
          <div className="rise rounded-[24px] bg-sky p-3 text-white" style={{ boxShadow: "0 5px 0 var(--sky-shade), var(--float-shadow)" }}>
            <div className="flex items-center gap-2">
              <button className="press h-11 w-14 rounded-xl bg-white/10 text-[15px]" onClick={() => act({ type: "rest", delta: -15 })}>−15</button>
              <div className="flex-1 text-center">
                <p className="text-caption opacity-70">{L.rest}</p>
                <p className="num text-title font-black leading-7">{mmss(restLeft)}</p>
              </div>
              <button className="press h-11 w-14 rounded-xl bg-white/10 text-[15px]" onClick={() => act({ type: "rest", delta: 15 })}>+15</button>
              <button className="press h-11 rounded-xl bg-white px-4 text-[15px] font-extrabold text-sky" onClick={() => act({ type: "rest", skip: true })}>{L.skip}</button>
            </div>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-white transition-[width] duration-300 ease-linear" style={{ width: `${Math.min(100, (restLeft / Math.max(restLeft, w.restTotal ?? restLeft)) * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Stats({ elapsed, volume, done, total }: { elapsed: number; volume: number; done: number; total: number }) {
  const L = useT(W);
  return (
    <dl className="mt-4 grid grid-cols-3 gap-3">
      {[[L.time, mmss(elapsed)], [L.volume, `${fmt(volume)} kg`], [L.sets, `${done}/${total}`]].map(([k, v]) => (
        <div key={k} className="tile px-3 py-2">
          <dt className="text-caption font-bold text-text-2">{k}</dt>
          <dd className="num font-black">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Exercise(p: {
  e: Ex; ei: number; draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; busy: string | null;
  onToggle: (ei: number, si: number) => void; onCommit: (ei: number, si: number, f: "kg" | "reps") => void;
  onPrevious: (ei: number, si: number, prev: { kg: number; reps: number }) => void;
  onAdd: () => void; onRemove: (si: number) => void;
}) {
  const { e, ei } = p;
  const L = useT(W);
  const timed = e.exerciseId === "plank" || e.exerciseId === "walk";
  const noWeight = timed || e.kind === "bodyweight";
  const unit = e.exerciseId === "walk" ? L.unit.min : e.exerciseId === "plank" ? L.unit.sec : L.unit.reps;
  const cols = noWeight ? "grid-cols-[2.25rem_1fr_4rem_2.75rem]" : "grid-cols-[2.25rem_1fr_4.25rem_3.5rem_2.75rem]";
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <section className="px-5 py-5">
      <h2 className="text-[18px] font-black leading-6">{e.name}</h2>
      <p className="text-caption text-text-2">{e.hint}</p>
      <p className="mt-0.5 flex items-center gap-1 text-caption text-text-2">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></svg>
        {L.restBetween(e.restSec)}{L.target(e.repRange[0], e.repRange[1], unit)}
      </p>

      <div className={`mt-3 grid ${cols} items-center gap-x-2 px-1 text-caption text-text-2`}>
        <span className="text-center">{L.set}</span><span>{L.previous}</span>{!noWeight && <span className="text-center">KG</span>}<span className="text-center">{unit}</span><span className="text-center">✓</span>
      </div>
      <ul className="mt-1 space-y-1">
        {e.sets.map((s, si) => {
          const d = p.draft[key(ei, si)] ?? { kg: kgText(s.kg), reps: String(s.actualReps ?? s.reps) };
          const prev = e.previous[si] ?? e.previous.at(-1);
          const cell = `num h-9 w-full rounded-lg text-center text-body outline-none focus:ring-2 focus:ring-primary ${s.done ? "bg-transparent" : "bg-surface-2"}`;
          return (
            <li key={si} className={`grid ${cols} items-center gap-x-2 rounded-xl px-1 py-1 transition-colors duration-200 ${s.done ? "bg-success-soft" : ""}`}>
              <span
                className="num select-none text-center font-medium"
                title={L.holdToDelete}
                onPointerDown={() => { hold.current = setTimeout(() => { if (confirm(L.deleteSet(si + 1))) p.onRemove(si); }, 600); }}
                onPointerUp={() => hold.current && clearTimeout(hold.current)}
                onPointerLeave={() => hold.current && clearTimeout(hold.current)}
              >{si + 1}</span>
              <button className="num truncate text-left text-caption text-text-2" disabled={!prev || s.done} onClick={() => prev && p.onPrevious(ei, si, prev)} aria-label={L.usePrevious}>
                {prev ? (noWeight ? `${prev.reps} ${unit}` : `${kgText(prev.kg)} × ${prev.reps}`) : "—"}
              </button>
              {!noWeight && (
                <input aria-label={L.setWeight(si + 1)} inputMode="decimal" className={cell} value={d.kg} disabled={s.done}
                  onFocus={(ev) => ev.target.select()}
                  onChange={(ev) => p.setDraft((x) => ({ ...x, [key(ei, si)]: { ...d, kg: ev.target.value.replace(",", ".") } }))}
                  onBlur={() => p.onCommit(ei, si, "kg")} />
              )}
              <input aria-label={L.setReps(si + 1, unit)} inputMode="numeric" className={cell} value={d.reps} disabled={s.done}
                onFocus={(ev) => ev.target.select()}
                onChange={(ev) => p.setDraft((x) => ({ ...x, [key(ei, si)]: { ...d, reps: ev.target.value } }))}
                onBlur={() => p.onCommit(ei, si, "reps")} />
              <button aria-label={s.done ? L.untick(si + 1) : L.setDone(si + 1)} aria-pressed={s.done} onClick={() => p.onToggle(ei, si)}
                className={`chunky mx-auto flex h-9 w-9 items-center justify-center rounded-xl ${s.done ? "bg-success text-white" : "border-2 border-line bg-surface text-control"}`}
                style={{ ["--shade" as string]: s.done ? "var(--primary-shade)" : "var(--line)", ["--edge" as string]: "3px" }}>
                <span className={s.done ? "pop" : ""}><Check /></span>
              </button>
            </li>
          );
        })}
      </ul>
      <button onClick={p.onAdd} disabled={p.busy === `add${ei}`} className="chunky mt-3 flex h-10 w-full items-center justify-center gap-1 rounded-xl border-2 border-line bg-surface text-[15px] font-extrabold text-sky" style={{ ["--shade" as string]: "var(--line)", ["--edge" as string]: "3px" }}>
        {p.busy === `add${ei}` ? <Spinner /> : L.addSet}
      </button>
    </section>
  );
}

/** The workout page, from data when given (it still fetches the latest). */
export function WorkoutSession({ id, initial }: { id: string; initial?: SessionView | null }) {
  return (
    <ToastProvider>
      <div className="mx-auto max-w-[480px]"><SessionInner id={id} initial={initial} /></div>
    </ToastProvider>
  );
}

export function Session() {
  const { id } = useParams<{ id: string }>();
  return <WorkoutSession id={id} />;
}
