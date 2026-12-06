"use client";
import type { RecipeOptionsCard } from "@/lib/agent/cards";
import { Button, Check, Chevron, Chip, Spinner } from "../ui";
import { CardBox, useAction, type CardProps } from "./shared";

const FILTERS: { label: string; equipment?: string; tag?: string }[] = [
  { label: "牛小排", tag: "short_ribs" },
  { label: "电饭锅一锅出", equipment: "rice_cooker" },
  { label: "烤盘", equipment: "oven" },
  { label: "慢炖锅", equipment: "slow_cooker" },
  { label: "高压锅", equipment: "pressure_cooker" },
  { label: "意大利", tag: "italian" },
  { label: "减脂", tag: "fat_loss" },
  { label: "快手", tag: "quick" },
];

/** Breakfast and lunch: the dinner filters (牛小排, 慢炖锅…) don't apply. */
const DAY_FILTERS: typeof FILTERS = [
  { label: "快手", tag: "quick" },
  { label: "减脂", tag: "fat_loss" },
];

const fmtTime = (m: number) => (m >= 90 ? `${Math.round(m / 30) / 2} 小时` : `${m} 分钟`);

export function RecipeOptions(p: CardProps<RecipeOptionsCard>) {
  const c = p.card;
  const { run, busy } = useAction(p);
  return (
    <CardBox>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {(c.meal && c.meal !== "dinner" ? DAY_FILTERS : FILTERS).map((f) => {
          const active = (f.tag && c.tag === f.tag) || (f.equipment && c.equipment === f.equipment);
          return (
            <Chip
              key={f.label}
              active={Boolean(active)}
              disabled={busy !== null}
              onClick={() => run({
                type: "recipes.filter",
                equipment: f.equipment ? (active ? null : f.equipment) : c.equipment,
                tag: f.tag ? (active ? null : f.tag) : c.tag,
              }, "filter")}
            >
              {f.label}
            </Chip>
          );
        })}
      </div>
      {busy === "filter" ? (
        <div className="flex h-40 items-center justify-center text-text-2"><Spinner /></div>
      ) : c.options.length === 0 ? (
        <p className="py-6 text-center text-text-2">这个条件下没有合适的菜，换一个试试。</p>
      ) : (
        <ul className="divide-y divide-line/70">
          {c.options.map((o) => (
            <li key={o.id}>
              <button
                className="press flex w-full items-center gap-3 py-3 text-left"
                disabled={busy !== null}
                onClick={() => run({ type: "recipes.pick", recipeId: o.id }, o.id)}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{o.name}</p>
                  <p className="text-caption text-text-2">{/小时|分钟/.test(o.meta) ? o.meta : `${o.meta}，${fmtTime(o.minutes)}`}</p>
                  {o.extra && <p className="text-caption text-him">{o.extra}</p>}
                </div>
                {busy === o.id ? <Spinner /> : c.picked === o.id ? <Check className="text-success" /> : <Chevron />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex">
        <Button onClick={() => run({ type: "recipes.more" }, "more")} loading={busy === "more"} disabled={busy !== null}>换三个</Button>
      </div>
    </CardBox>
  );
}
