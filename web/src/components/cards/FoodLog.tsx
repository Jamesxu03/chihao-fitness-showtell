"use client";
import type { FoodLogCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar, Button, Check } from "../ui";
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
          <div className="mt-3 flex gap-2">
            <Button onClick={() => run({ type: "food.undo" })} loading={busy === "food.undo"}>撤销</Button>
            {c.partner && (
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
