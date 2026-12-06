"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmt } from "@/lib/client";
import type { Today as TodayData } from "@/lib/today";
import { Avatar, Chevron } from "../ui";
import { TrendChart } from "../cards/Progress";
import { Flame, Freezes, WeekRow } from "../streak/Flame";

const SLOTS = [
  { key: "breakfast", zh: "早饭", one: "早" },
  { key: "lunch", zh: "午饭", one: "午" },
  { key: "dinner", zh: "晚饭", one: "晚" },
] as const;
/** After this time an unlogged meal reads "没记，补一下" instead of "还没定". */
const SLOT_END: Record<string, string> = { breakfast: "10:30", lunch: "14:30", dinner: "21:00" };

const say = (t: string) => `/?say=${encodeURIComponent(t)}`;

function Row({ href, children }: { href?: string; children: React.ReactNode }) {
  const cls = "flex min-h-16 items-center gap-3 px-4 py-3";
  return href ? <Link href={href} className={`press ${cls}`}>{children}<Chevron /></Link> : <div className={cls}>{children}</div>;
}

const MEAL_TONE: Record<string, string> = { 早饭: "bg-sun text-[#7a5a00]", 午饭: "bg-primary text-white", 晚饭: "bg-grape text-white", 加餐: "bg-flame text-white" };

/** Coloured rounded square with a short glyph, like an app icon. */
function IconTile({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[17px] font-black ${tone}`}>{children}</span>;
}

function StreakCard({ d }: { d: TodayData }) {
  const s = d.me.streak;
  const late = new Date().getHours() >= 21;
  const prevMilestone = s.next ? [0, 3, 7, 14, 30, 50, 100, 150, 200, 365, 500].filter((m) => m < s.next!.at).at(-1) ?? 0 : 0;
  const toNext = s.next ? Math.round(((s.count - prevMilestone) / Math.max(1, s.next.at - prevMilestone)) * 100) : 100;
  return (
    <section className="tile p-4">
      <div className="flex items-center gap-4">
        <Flame size={52} state={s.litToday ? "lit" : "unlit"} />
        <div className="min-w-0 flex-1">
          <p className="leading-none"><span className={`num text-[44px] font-black ${s.litToday ? "text-flame" : "text-text"}`}>{s.count}</span><span className="ml-1.5 font-extrabold text-text-2">天连续</span></p>
          <p className={`mt-1.5 text-caption font-bold ${s.litToday ? "text-text-2" : late && s.count > 0 ? "text-berry" : "text-flame"}`}>
            {s.litToday ? "今天的火苗点亮了" : late && s.count > 0 ? "火苗快灭了，说一句吃了什么就能保住" : s.count > 0 ? "记一顿就能点亮今天" : "记一顿，点亮第一天"}
          </p>
        </div>
        <Freezes n={s.freezes} />
      </div>
      <div className="mt-4"><WeekRow week={s.week} /></div>
      {s.next && (
        <div className="mt-4 flex items-center gap-3">
          <div className="bar flex-1" style={{ ["--fill" as string]: "var(--flame)", height: 12 }}><i style={{ width: `${Math.max(6, toNext)}%` }} /></div>
          <span className="shrink-0 text-caption font-extrabold text-text-2">{s.count === 0 ? <>第一个目标：连续 <span className="num text-flame">{s.next.at}</span> 天</> : <>再 <span className="num text-flame">{s.next.inDays}</span> 天到 {s.next.at} 天</>}</span>
        </div>
      )}
      {d.couple && d.partner && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-flame-soft px-3 py-2.5">
          <span className="flex -space-x-2"><Avatar initial={d.me.person.initial} color={d.me.person.color} size={26} /><Avatar initial={d.partner.person.initial} color={d.partner.person.color} size={26} /></span>
          <span className="flex-1 text-caption font-bold">
            两个人一起 <span className="num font-black text-flame">{d.couple.count}</span> 天
            {!d.couple.litToday && <span className="text-text-2">{d.me.streak.litToday ? `，等 ${d.partner.person.initial} 记一顿` : d.partner.streak.litToday ? `，${d.partner.person.initial} 已经记了，就差你` : ""}</span>}
          </span>
          <Flame size={18} state={d.couple.litToday ? "lit" : "unlit"} animate={false} />
        </div>
      )}
    </section>
  );
}

/** Today: the flame, one big number, the next thing, then the details. Readable in 3 seconds. */
export function Today() {
  const [d, setD] = useState<TodayData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<TodayData>("/api/today").then(setD).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">连不上服务器，下拉刷新试试。</main>;
  if (!d) return <main className="space-y-4 px-5 pt-6"><div className="skeleton h-44 w-full rounded-[20px]" /><div className="skeleton h-14 w-48" /><div className="skeleton h-4 w-full" /><div className="skeleton h-20 w-full rounded-[20px]" /></main>;

  const me = d.me;
  const gain = me.person.goal === "gain";
  const pct = Math.min(100, Math.round((me.eaten / Math.max(1, me.target)) * 100));
  const over = me.remaining < -50;
  const late = new Date().getHours() * 60 + new Date().getMinutes() >= 20 * 60 + 30;
  const nowHm = new Date().toTimeString().slice(0, 5);
  const protPct = Math.min(100, Math.round((me.protein / Math.max(1, me.proteinTarget)) * 100));

  return (
    <main className="stagger flex-1 space-y-5 px-5 pb-12 pt-3">
      <div style={{ ["--i" as string]: 0 }}><StreakCard d={d} /></div>

      {/* The one hero number: what's left today. */}
      <section style={{ ["--i" as string]: 1 }}>
        <p className="font-bold text-text-2">{over ? `${me.person.initial} 今天多吃了` : gain ? `${me.person.initial} 今天还要吃` : `${me.person.initial} 今天还能吃`}</p>
        <p className="mt-0.5 leading-none"><span className={`num text-display font-black ${over ? "text-flame" : ""}`}>{fmt(Math.abs(me.remaining))}</span><span className="ml-1.5 font-extrabold text-text-2">大卡</span></p>
        <div className="bar mt-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ ["--fill" as string]: over ? "var(--flame)" : "var(--primary)" }}>
          <i style={{ width: `${Math.max(pct ? 6 : 0, pct)}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="tile px-3 py-2.5">
            <p className="text-caption font-bold text-text-2">已吃 / 目标</p>
            <p className="num font-black">{fmt(me.eaten)} <span className="text-text-2">/ {fmt(me.target)}</span></p>
          </div>
          <div className="tile px-3 py-2.5">
            <p className="text-caption font-bold text-text-2">蛋白质</p>
            <p className="num font-black text-grape">{me.protein}<span className="text-text-2"> / {me.proteinTarget} 克</span></p>
            <div className="bar mt-1.5" style={{ ["--fill" as string]: "var(--grape)", height: 8 }}><i style={{ width: `${protPct}%` }} /></div>
          </div>
        </div>
        {over && <p className="mt-2 text-caption font-bold text-text-2">明天照常就好，火苗不受影响。</p>}
      </section>

      {/* 三餐: each meal says what was eaten, or what's planned, or one tap to decide. */}
      <section style={{ ["--i" as string]: 2 }} className="tile divide-y-2 divide-line overflow-hidden" aria-label="今天三餐">
        {SLOTS.map(({ key, zh, one }) => {
          const eaten = me.meals.filter((m) => m.meal === zh);
          const planned = key === "dinner" ? d.dinner : d[key];
          const time = d.times[key];
          const kcal = eaten.reduce((a, m) => a + m.kcal, 0);
          if (eaten.length) {
            const photo = eaten.find((m) => m.photo)?.photo;
            return (
              <Row key={key}>
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/photo/${photo}`} alt="" className="h-11 w-11 rounded-2xl object-cover" />
                ) : <IconTile tone={MEAL_TONE[zh]}>{one}</IconTile>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{zh}：{eaten.map((m) => m.title).join("、")}</span>
                  <span className="block text-caption font-bold text-grape">蛋白质 {eaten.reduce((a, m) => a + m.protein, 0)} 克</span>
                </span>
                <span className="num font-black">{fmt(kcal)}</span>
              </Row>
            );
          }
          const past = nowHm > (SLOT_END[key] ?? "24:00");
          if (planned) {
            const p = planned as { name: string; meta: string; leftover?: boolean; cooked?: boolean };
            const text = key === "dinner" && p.cooked ? `今晚做了${p.name}` : p.leftover ? `${time} 吃昨天多做的${p.name}` : `${time} ${key === "dinner" ? "做" : "吃"}${p.name}`;
            return (
              <Row key={key} href={key === "dinner" && p.cooked ? "/" : say(`做${p.name}`)}>
                <IconTile tone={`${MEAL_TONE[zh]} opacity-60`}>{one}</IconTile>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{text}</span>
                  <span className="block text-caption font-bold text-text-2">{past ? "吃了吗？吃了就说一声" : p.leftover ? "热一下就行" : p.meta}</span>
                </span>
              </Row>
            );
          }
          return (
            <Row key={key} href={past ? "/" : say(key === "dinner" ? (late ? "明天吃什么" : "今晚吃什么") : `${zh}吃什么`)}>
              <IconTile tone="border-2 border-dashed border-line text-text-2">{one}</IconTile>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-text-2">{past ? `${zh}没记，补一下` : key === "dinner" && late ? "明天晚饭还没定" : `${zh}还没定`}</span>
                <span className="block text-caption font-bold text-text-2">{past ? "拍张照或说一句就行" : "点一下，给三个选择"}</span>
              </span>
            </Row>
          );
        })}
        {me.meals.filter((m) => !["早饭", "午饭", "晚饭"].includes(m.meal)).map((m) => (
          <Row key={m.id}>
            <IconTile tone={MEAL_TONE[m.meal] ?? "bg-surface-2 text-text-2"}>{m.meal.slice(0, 1)}</IconTile>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{m.meal}：{m.title}</span><span className="block text-caption font-bold text-grape">蛋白质 {m.protein} 克</span></span>
            <span className="num font-black">{fmt(m.kcal)}</span>
          </Row>
        ))}
      </section>

      <section style={{ ["--i" as string]: 4 }} className="tile divide-y-2 divide-line overflow-hidden">
        {me.workout ? (
          <Row href={say("开始练")}>
            <IconTile tone={me.workout.status === "done" ? "bg-primary text-white" : "bg-sky text-white"}>{me.workout.status === "done" ? "✓" : "练"}</IconTile>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{me.workout.status === "done" ? `今天练完了「${me.workout.title}」` : me.workout.status === "skipped" ? "今天休息" : `今天练「${me.workout.title}」`}</span>
              {me.readiness.text && <span className="block text-caption font-bold text-text-2">{me.readiness.text}</span>}
            </span>
          </Row>
        ) : (
          <Row><IconTile tone="bg-sky-soft text-sky">休</IconTile><span className="flex-1 font-bold">今天休息{me.readiness.text ? `，${me.readiness.text.replace(/，?按计划练|，?正常练，别冲重量/, "")}` : ""}</span></Row>
        )}
        <div className="px-4 py-3">
          {me.weight.kg != null ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-bold">体重 <span className="num font-black">{me.weight.kg.toFixed(1)}</span> kg</span>
                <span className="num text-caption font-bold text-text-2">
                  {me.weight.rate != null ? `每周 ${me.weight.rate > 0 ? "+" : ""}${me.weight.rate.toFixed(1)} kg` : `目标 ${me.weight.goalKg.toFixed(1)}`}
                </span>
              </div>
              {me.etaWeeks != null && (
                <p className="mt-1 inline-flex rounded-full bg-primary-soft px-2.5 py-0.5 text-caption font-extrabold text-primary-shade">
                  {me.etaWeeks === 0 ? `到目标 ${me.weight.goalKg.toFixed(1)} kg 了` : `照这个速度，约 ${me.etaWeeks} 周到 ${me.weight.goalKg.toFixed(1)} kg`}
                </p>
              )}
              <div className="mt-2"><TrendChart points={me.weight.points} goalKg={me.weight.goalKg} height={56} /></div>
            </>
          ) : (
            <Link href="/" className="font-bold text-text-2">早上空腹称一下，在聊天里说个数就行。</Link>
          )}
        </div>
        {d.shopping && d.shopping.left > 0 && (
          <Row href={say("购物清单")}><IconTile tone="bg-primary-soft text-primary-shade">买</IconTile><span className="flex-1 font-bold">Waitrose 清单还有 {d.shopping.left} 样没买</span></Row>
        )}
        {d.leftovers.length > 0 && (
          <Row><IconTile tone="bg-sky-soft text-sky">冰</IconTile><span className="flex-1 font-bold text-text-2">冰箱里还有{d.leftovers.map((l) => l.name).join("、")}</span></Row>
        )}
      </section>

      {d.partner && (
        <section style={{ ["--i" as string]: 5 }} className="tile overflow-hidden">
          <Row>
            <Avatar initial={d.partner.person.initial} color={d.partner.person.color} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                {d.partner.remaining < -50
                  ? `${d.partner.person.initial} 今天多了 ${fmt(-d.partner.remaining)} 大卡`
                  : `${d.partner.person.initial} 今天${d.partner.person.goal === "gain" ? "还要吃" : "还能吃"} ${fmt(Math.max(0, d.partner.remaining))} 大卡`}
              </span>
              <span className="block text-caption font-bold text-text-2">
                记了 {d.partner.meals.length} 顿{d.partner.workout?.status === "done" ? `，练完了「${d.partner.workout.title}」` : ""}
              </span>
            </span>
            <span className="flex items-center gap-1"><Flame size={20} state={d.partner.streak.litToday ? "lit" : "unlit"} animate={false} /><span className={`num font-black ${d.partner.streak.litToday ? "text-flame" : "text-text-2"}`}>{d.partner.streak.count}</span></span>
          </Row>
        </section>
      )}
    </main>
  );
}
