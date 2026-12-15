"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmt } from "@/lib/client";
import type { Today as TodayData } from "@/lib/today";
import { Avatar, Chevron } from "../ui";
import { TrendChart } from "../cards/Progress";
import { VIEWER_EVENT } from "../ViewAs";
import { Flame, Freezes, WeekRow } from "../streak/Flame";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { gramsText, kcalText, mealLabel, words, type MealKey } from "@/lib/i18n/words";
import { today as T } from "@/lib/i18n/ui/today";
import { streak as S } from "@/lib/i18n/ui/streak";
import { common, kcalUnit, mealKeyOf } from "@/lib/i18n/ui/common";
import { trust } from "@/lib/i18n/ui/trust";
import { Src } from "../trust/Src";
import { WhySheet } from "../trust/Why";

const SLOTS = ["breakfast", "lunch", "dinner"] as const;
/** After this time an unlogged meal reads "not logged, add it" instead of "not decided yet". */
const SLOT_END: Record<string, string> = { breakfast: "10:30", lunch: "14:30", dinner: "21:00" };

const say = (t: string) => `/?say=${encodeURIComponent(t)}`;

function Row({ href, onClick, label, children }: { href?: string; onClick?: () => void; label?: string; children: React.ReactNode }) {
  const cls = "flex min-h-16 items-center gap-3 px-4 py-3";
  if (onClick) return <button type="button" onClick={onClick} aria-label={label} className={`press press-row w-full text-left ${cls}`}>{children}<Chevron /></button>;
  return href ? <Link href={href} className={`press ${cls}`}>{children}<Chevron /></Link> : <div className={cls}>{children}</div>;
}

/** Meals carry no colour (DESIGN.md v3): the same grey square with a short glyph. */
const MEAL_TONE: Record<MealKey, string> = { breakfast: "bg-surface-2 text-text-2", lunch: "bg-surface-2 text-text-2", dinner: "bg-surface-2 text-text-2", snack: "bg-surface-2 text-text-2" };

/** A grey rounded square with a short glyph. */
function IconTile({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[15px] font-semibold ${tone}`}>{children}</span>;
}

function StreakCard({ d }: { d: TodayData }) {
  const s = d.me.streak;
  const lang = useLang();
  const tt = t(T, lang), ts = t(S, lang);
  const [nb, na] = s.next ? (s.count === 0 ? ts.firstGoal(s.next.at) : ts.toNext(s.next.inDays, s.next.at)) : ["", ""];
  const [cb, ca] = ts.together(d.couple?.count ?? 0);
  const late = new Date().getHours() >= 21;
  const prevMilestone = s.next ? [0, 3, 7, 14, 30, 50, 100, 150, 200, 365, 500].filter((m) => m < s.next!.at).at(-1) ?? 0 : 0;
  const toNext = s.next ? Math.round(((s.count - prevMilestone) / Math.max(1, s.next.at - prevMilestone)) * 100) : 100;
  return (
    <section className="tile p-4">
      <div className="flex items-center gap-4">
        <Flame size={40} state={s.litToday ? "lit" : "unlit"} />
        <div className="min-w-0 flex-1">
          <p className="leading-none"><span className="num text-[40px] font-semibold">{s.count}</span><span className="ml-1.5 font-extrabold text-text-2">{ts.dayStreak}</span></p>
          <p className={`mt-1.5 text-caption ${late && !s.litToday && s.count > 0 ? "font-semibold text-warning" : "text-text-2"}`}>
            {s.litToday ? tt.litToday : late && s.count > 0 ? tt.aboutToGoOut : s.count > 0 ? tt.logToLight : tt.logFirst}
          </p>
        </div>
        <Freezes n={s.freezes} />
      </div>
      <div className="mt-4"><WeekRow week={s.week} /></div>
      {s.next && (
        <div className="mt-4 flex items-center gap-3">
          <div className="bar flex-1"><i style={{ width: `${Math.max(6, toNext)}%` }} /></div>
          <span className="shrink-0 text-caption font-extrabold text-text-2">{nb}<span className="num text-text">{s.count === 0 ? s.next.at : s.next.inDays}</span>{na}</span>
        </div>
      )}
      {d.couple && d.partner && (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2.5">
          <span className="flex -space-x-2"><Avatar initial={d.me.person.initial} color={d.me.person.color} size={26} /><Avatar initial={d.partner.person.initial} color={d.partner.person.color} size={26} /></span>
          <span className="flex-1 text-caption font-bold">
            {cb}<span className="num font-semibold">{d.couple.count}</span>{ca}
            {!d.couple.litToday && <span className="text-text-2">{d.me.streak.litToday ? tt.waitFor(d.partner.name) : d.partner.streak.litToday ? tt.partnerLogged(d.partner.name, d.me.name) : ""}</span>}
          </span>
          <Flame size={16} state={d.couple.litToday ? "lit" : "unlit"} />
        </div>
      )}
    </section>
  );
}

/** Today: the flame (not in the demo), one big number, the next thing, then the details. Readable in 3 seconds. */
export function Today() {
  const lang = useLang();
  const [d, setD] = useState<TodayData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<TodayData>("/api/today").then(setD).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    // "View as" changed the session: load the other person's day in place, without a page reload.
    const onViewer = (e: Event) => { e.preventDefault(); load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(VIEWER_EVENT, onViewer);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener(VIEWER_EVENT, onViewer); };
  }, []);

  if (err && !d) return <main className="mx-auto w-full max-w-[480px] px-5 pt-16 text-center text-text-2">{t(T, lang).noServer}</main>;
  if (!d) return <main className="mx-auto w-full max-w-[480px] space-y-4 px-5 pt-6"><div className="skeleton h-44 w-full rounded-[20px]" /><div className="skeleton h-14 w-48" /><div className="skeleton h-4 w-full" /><div className="skeleton h-20 w-full rounded-[20px]" /></main>;
  return <TodayView d={d} onChanged={() => api<TodayData>("/api/today").then(setD).catch(() => {})} />;
}

/** The loaded Today screen, from data alone. */
export function TodayView({ d, onChanged }: { d: TodayData; onChanged?: () => void }) {
  const lang = useLang();
  const [why, setWhy] = useState<number | null>(null);
  const whyLabel = t(trust, lang).why;
  const s = t(T, lang);
  const sep = t(words, lang).listSep;
  const line = t(common, lang).mealLine;
  const one = t(common, lang).mealOne;
  const g = (n: number) => gramsText(n, lang);
  const me = d.me;
  const keyOf = (m: TodayData["me"]["meals"][number]) => mealKeyOf(m.meal, m.key);
  const gain = me.person.goal === "gain";
  const pct = Math.min(100, Math.round((me.eaten / Math.max(1, me.target)) * 100));
  const over = me.remaining < -50;
  const late = new Date().getHours() * 60 + new Date().getMinutes() >= 20 * 60 + 30;
  const nowHm = new Date().toTimeString().slice(0, 5);
  const protPct = Math.min(100, Math.round((me.protein / Math.max(1, me.proteinTarget)) * 100));

  return (
    // One column on a phone. From 1024 px: the day's food on the left, training, weight,
    // shopping and the other person on the right.
    <main className="mx-auto w-full max-w-[480px] flex-1 px-5 pb-12 pt-3 lg:max-w-[1040px] lg:px-8 lg:pt-6">
     <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="space-y-5">
      {!d.demo && <StreakCard d={d} />}

      {/* The one hero number: what's left today. */}
      <section>
        <p className="font-bold text-text-2">{over ? s.over(me.name) : gain ? s.leftToEat(me.name) : s.canStillEat(me.name)}</p>
        <p className="mt-0.5 leading-none"><span className={`num text-display font-semibold ${over ? "text-warning" : ""}`}>{fmt(Math.abs(me.remaining))}</span><span className="ml-1.5 font-extrabold text-text-2">{kcalUnit(lang)}</span></p>
        <Src e={me.est.left.kcal} className="mt-1" />
        <div className="bar mt-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={over ? { ["--fill" as string]: "var(--warning)" } : undefined}>
          <i style={{ width: `${Math.max(pct ? 6 : 0, pct)}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="tile px-3 py-2.5">
            <p className="text-caption font-bold text-text-2">{s.eatenTarget}</p>
            <p className="num font-black">{fmt(me.eaten)} <span className="text-text-2">/ {fmt(me.target)}</span></p>
          </div>
          <div className="tile px-3 py-2.5">
            <p className="text-caption font-bold text-text-2">{t(words, lang).protein}</p>
            <p className="num font-semibold">{me.protein}<span className="text-text-2"> / {g(me.proteinTarget)}</span></p>
            <div className="bar mt-1.5" style={{ height: 6 }}><i style={{ width: `${protPct}%` }} /></div>
          </div>
        </div>
        <Src e={me.est.eaten} className="mt-1" />
        {over && <p className="mt-2 text-caption font-bold text-text-2">{s.overNote}</p>}
      </section>

      {/* The three meals: each says what was eaten, or what's planned, or one tap to decide. */}
      <section className="tile divide-y divide-line overflow-hidden" aria-label={s.mealsLabel}>
        {SLOTS.map((key) => {
          const name = mealLabel(key, lang);
          const eaten = me.meals.filter((m) => keyOf(m) === key);
          const planned = key === "dinner" ? d.dinner : d[key];
          const time = d.times[key];
          if (eaten.length) {
            // One row per logged meal; each opens its Why panel.
            return eaten.map((m) => (
              <Row key={m.id} onClick={() => setWhy(m.id)} label={`${whyLabel} ${line(name, m.title)}`}>
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/photo/${m.photo}`} alt="" className="h-11 w-11 rounded-lg object-cover" />
                ) : <IconTile tone={MEAL_TONE[key]}>{one[key]}</IconTile>}
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-3 font-bold">{line(name, m.title)}</span>
                  <span className="block text-caption text-text-2">{s.protein(g(m.protein))}</span>
                  <Src e={m.est} />
                </span>
                <span className="num font-black">{fmt(m.kcal)}</span>
              </Row>
            ));
          }
          const past = nowHm > (SLOT_END[key] ?? "24:00");
          if (planned) {
            const p = planned as { name: string; meta: string; leftover?: boolean; cooked?: boolean };
            const text = key === "dinner" && p.cooked ? s.cookedTonight(p.name) : p.leftover ? s.leftover(time, p.name) : s.planned(time, p.name, key === "dinner");
            return (
              <Row key={key} href={key === "dinner" && p.cooked ? "/" : say(s.cook(p.name))}>
                <IconTile tone={MEAL_TONE[key]}>{one[key]}</IconTile>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-3 font-bold">{text}</span>
                  <span className="block text-caption font-bold text-text-2">{past ? s.eatenYet : p.leftover ? s.heatUp : p.meta}</span>
                </span>
              </Row>
            );
          }
          return (
            <Row key={key} href={past ? "/" : say(key === "dinner" && late ? s.ask.tomorrow : s.ask[key])}>
              <IconTile tone="border border-dashed border-control text-text-2">{one[key]}</IconTile>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-text-2">{past ? s.notLogged(name) : key === "dinner" && late ? s.tomorrowOpen : s.notDecided(name)}</span>
                <span className="block text-caption font-bold text-text-2">{past ? s.photoOrLine : s.threeIdeas}</span>
              </span>
            </Row>
          );
        })}
        {me.meals.filter((m) => !(SLOTS as readonly string[]).includes(keyOf(m) ?? "")).map((m) => {
          const k = keyOf(m);
          return (
            <Row key={m.id} onClick={() => setWhy(m.id)} label={`${whyLabel} ${line(k ? mealLabel(k, lang) : m.meal, m.title)}`}>
              <IconTile tone={k ? MEAL_TONE[k] : "bg-surface-2 text-text-2"}>{k ? one[k] : m.meal.slice(0, 1)}</IconTile>
              <span className="min-w-0 flex-1"><span className="line-clamp-3 font-bold">{line(k ? mealLabel(k, lang) : m.meal, m.title)}</span><span className="block text-caption text-text-2">{s.protein(g(m.protein))}</span><Src e={m.est} /></span>
              <span className="num font-black">{fmt(m.kcal)}</span>
            </Row>
          );
        })}
      </section>
      </div>

      <div className="space-y-5">
      <section className="tile divide-y divide-line overflow-hidden">
        {me.workout ? (
          <Row href={say(s.startWorkout)}>
            <IconTile tone={me.workout.status === "done" ? "bg-success-soft text-success" : "bg-surface-2 text-text-2"}>{me.workout.status === "done" ? "✓" : s.tile.workout}</IconTile>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{me.workout.status === "done" ? s.workoutDone(me.workout.title) : me.workout.status === "skipped" ? s.restDay : s.workoutToday(me.workout.title)}</span>
              {me.readiness.text && <span className="block text-caption font-bold text-text-2">{me.readiness.text}</span>}
            </span>
          </Row>
        ) : (
          <Row><IconTile tone="bg-surface-2 text-text-2">{s.tile.rest}</IconTile><span className="flex-1 font-bold">{s.restWith(me.readiness.text || null)}</span></Row>
        )}
        <div className="px-4 py-3">
          {me.weight.kg != null ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-bold">{s.weight}<span className="num font-black">{me.weight.kg.toFixed(1)}</span> kg</span>
                <span className="num text-caption font-bold text-text-2">
                  {me.weight.rate != null ? s.perWeek(`${me.weight.rate > 0 ? "+" : me.weight.rate < 0 ? "−" : ""}${Math.abs(me.weight.rate).toFixed(1)}`) : s.goal(me.weight.goalKg.toFixed(1))}
                </span>
              </div>
              {me.etaWeeks != null && (
                <p className="mt-1 inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-caption text-text-2">
                  {me.etaWeeks === 0 ? s.goalReached(me.weight.goalKg.toFixed(1)) : s.eta(me.etaWeeks, me.weight.goalKg.toFixed(1))}
                </p>
              )}
              <div className="mt-3"><TrendChart key={me.person.color} points={me.weight.points} goalKg={me.weight.goalKg} color={me.person.color} since={me.weight.fitSince} /></div>
            </>
          ) : (
            <Link href="/" className="font-bold text-text-2">{s.weighIn}</Link>
          )}
        </div>
        {d.shopping && d.shopping.left > 0 && (
          <Row href={say(s.shoppingList)}><IconTile tone="bg-surface-2 text-text-2">{s.tile.shop}</IconTile><span className="flex-1 font-bold">{s.shopLeft(d.shopping.left)}</span></Row>
        )}
        {d.leftovers.length > 0 && (
          <Row><IconTile tone="bg-surface-2 text-text-2">{s.tile.fridge}</IconTile><span className="flex-1 font-bold text-text-2">{s.fridge(d.leftovers.map((l) => l.name).join(sep))}</span></Row>
        )}
      </section>

      {d.partner && (
        <section className="tile overflow-hidden">
          <Row>
            <Avatar initial={d.partner.person.initial} color={d.partner.person.color} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                {d.partner.remaining < -50
                  ? s.partnerOver(d.partner.name, kcalText(-d.partner.remaining, lang))
                  : s.partnerLeft(d.partner.name, d.partner.person.goal === "gain", kcalText(Math.max(0, d.partner.remaining), lang))}
              </span>
              <Src e={d.partner.est.left.kcal} />
              <span className="block text-caption font-bold text-text-2">
                {s.partnerMeals(d.partner.meals.length)}{d.partner.workout?.status === "done" ? s.partnerTrained(d.partner.workout.title) : ""}
              </span>
            </span>
            {/* The partner's flame is not shown in the demo (DESIGN.md v3). */}
            {!d.demo && <span className="flex items-center gap-1"><Flame size={16} state={d.partner.streak.litToday ? "lit" : "unlit"} /><span className={`num font-semibold ${d.partner.streak.litToday ? "text-text" : "text-text-2"}`}>{d.partner.streak.count}</span></span>}
          </Row>
        </section>
      )}
      </div>
     </div>
      <WhySheet id={why} onClose={() => setWhy(null)} onChanged={onChanged} />
    </main>
  );
}
