"use client";
import type { FoodLogCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar, Button, Check, Chip } from "../ui";
import { CardBox, useAction, type CardProps } from "./shared";

export function remainingText(initial: string, goal: "gain" | "lose", remaining: number) {
  if (remaining < -50) return `${initial} 今天多了 ${fmt(-remaining)} 大卡，明天照常就好`;
  if (remaining <= 50) return `${initial} 今天正好吃够了`;
  return `${initial} 今天${goal === "gain" ? "还要吃" : "还能吃"} ${fmt(remaining)} 大卡`;
}

export function FoodLog(p: CardProps<FoodLogCard>) {
  const c = p.card;
  const { run, busy } = useAction(p);
  const undone = c.status === "undone";
  const share = c.share ?? { mode: "solo" as const, n: 1, withPartner: false };
  const setShare = (mode: "solo" | "couple" | "group", n = share.n, withPartner = share.withPartner) =>
    run({ type: "food.share", mode, n, withPartner }, "share");
  const wholeKcal = c.wholeKcal ?? c.kcal;
  return (
    <CardBox className={undone ? "opacity-60" : ""}>
      {c.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/photo/${c.photo}`} alt={c.title} className="mb-3 aspect-[4/3] w-full rounded-2xl object-cover" />
      )}
      <div className="flex items-start gap-3">
        <Avatar initial={c.person.initial} color={c.person.color} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate font-black">{c.meal}：{c.title}</p>
            <p className={`num shrink-0 rounded-full bg-flame px-2.5 py-0.5 text-caption font-black text-white ${undone ? "" : "pop"}`}>{fmt(c.kcal)} 大卡</p>
          </div>
          <p className="mt-0.5 text-caption font-bold text-text-2">
            {c.items.map((i) => `${i.name} ${i.grams} 克`).join("、")}，蛋白质 {c.protein} 克
          </p>
          {share.mode !== "solo" && (
            <p className="mt-0.5 text-caption font-bold text-sky">
              {share.mode === "couple" ? `两个人分，整份约 ${fmt(wholeKcal)} 大卡` : `整桌约 ${fmt(wholeKcal)} 大卡 ÷ ${share.n} 人`}
            </p>
          )}
          {c.rough && !undone && <p className="text-caption text-text-2">有几样是按常见份量估的，数字偏粗。</p>}
        </div>
      </div>
      {undone ? (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-caption text-text-2">撤销了，没有记。</p>
          <Button variant="ghost" onClick={() => run({ type: "food.restore" })} loading={busy === "food.restore"}>恢复</Button>
        </div>
      ) : (
        <>
          <p className="mt-3 flex items-center gap-2 font-bold">
            <span className="pop flex h-6 w-6 items-center justify-center rounded-full bg-success text-white" style={{ animationDelay: "120ms" }}><Check className="draw" /></span>
            <span>{remainingText(c.person.initial, c.person.goal, c.remaining)}</span>
          </p>
          {c.partnerLog && c.partner && (
            <p className="mt-2 flex items-center gap-2 font-bold">
              <Avatar initial={c.partner.initial} color={c.partner.color} size={24} />
              <span>也给 {c.partner.initial} 记了 <span className="num">{fmt(c.partnerLog.kcal)}</span> 大卡。{remainingText(c.partner.initial, c.partner.goal, c.partnerLog.remaining)}</span>
            </p>
          )}

          <div className="mt-3" aria-busy={busy === "share"}>
            <p className="mb-1.5 text-caption font-extrabold text-text-2">谁吃的</p>
            <div className="flex flex-wrap items-center gap-2">
              <Chip active={share.mode === "solo"} disabled={!!busy} onClick={() => setShare("solo", 1, false)}>只有 {c.person.initial}</Chip>
              {c.partner && <Chip active={share.mode === "couple"} disabled={!!busy} onClick={() => setShare("couple", 2, true)}>我们俩</Chip>}
              <Chip active={share.mode === "group"} disabled={!!busy} onClick={() => setShare("group", share.mode === "group" ? share.n : 3, share.mode === "group" ? share.withPartner : false)}>和朋友</Chip>
            </div>
            {share.mode === "group" && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border-2 border-line">
                  <button type="button" className="press h-11 w-11 text-[20px] font-black disabled:opacity-30" aria-label="少一个人" disabled={!!busy || share.n <= 2} onClick={() => setShare("group", share.n - 1)}>−</button>
                  <span className="num min-w-14 text-center font-black" aria-live="polite">{share.n} 人</span>
                  <button type="button" className="press h-11 w-11 text-[20px] font-black disabled:opacity-30" aria-label="多一个人" disabled={!!busy || share.n >= 20} onClick={() => setShare("group", share.n + 1)}>+</button>
                </span>
                {c.partner && (
                  <Chip active={share.withPartner} aria-pressed={share.withPartner} disabled={!!busy} onClick={() => setShare("group", share.n, !share.withPartner)}>
                    {c.partner.initial} 也在
                  </Chip>
                )}
              </div>
            )}
          </div>

          <div className="mt-3 flex gap-2">
            <Button onClick={() => run({ type: "food.undo" })} loading={busy === "food.undo"}>撤销</Button>
            {c.partner && share.mode === "solo" && (
              <Button variant="ghost" onClick={() => run({ type: "food.reassign" })} loading={busy === "food.reassign"}>
                不是 {c.person.initial} 吃的，记给 {c.partner.initial}
              </Button>
            )}
          </div>
        </>
      )}
    </CardBox>
  );
}
