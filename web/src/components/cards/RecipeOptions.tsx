"use client";
import type { RecipeOptionsCard } from "@/lib/agent/cards";
import { Button, Check, Chevron, Chip, Spinner } from "../ui";
import { CardBox, useAction, type CardProps } from "./shared";
import { cards } from "@/lib/i18n/ui/cards";
import { useT } from "../I18n";

const FILTERS: { equipment?: string; tag?: string }[] = [
  { tag: "short_ribs" },
  { equipment: "rice_cooker" },
  { equipment: "oven" },
  { equipment: "slow_cooker" },
  { equipment: "pressure_cooker" },
  { tag: "italian" },
  { tag: "fat_loss" },
  { tag: "quick" },
];

/** Breakfast and lunch: the dinner filters (short ribs, slow cooker…) don't apply. */
const DAY_FILTERS: typeof FILTERS = [
  { tag: "quick" },
  { tag: "fat_loss" },
];

export function RecipeOptions(p: CardProps<RecipeOptionsCard>) {
  const c = p.card;
  const s = useT(cards);
  const { run, busy } = useAction(p);
  return (
    <CardBox>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {(c.meal && c.meal !== "dinner" ? DAY_FILTERS : FILTERS).map((f) => {
          const active = (f.tag && c.tag === f.tag) || (f.equipment && c.equipment === f.equipment);
          const id = (f.tag ?? f.equipment)!;
          return (
            <Chip
              key={id}
              active={Boolean(active)}
              disabled={busy !== null}
              onClick={() => run({
                type: "recipes.filter",
                equipment: f.equipment ? (active ? null : f.equipment) : c.equipment,
                tag: f.tag ? (active ? null : f.tag) : c.tag,
              }, "filter")}
            >
              {s.filters[id]}
            </Chip>
          );
        })}
      </div>
      {busy === "filter" ? (
        <div className="flex h-40 items-center justify-center text-text-2"><Spinner /></div>
      ) : c.options.length === 0 ? (
        <p className="py-6 text-center text-text-2">{s.noOptions}</p>
      ) : (
        <ul className="divide-y divide-line/70">
          {c.options.map((o) => (
            <li key={o.id}>
              <button
                className="press press-row flex w-full items-center gap-3 py-3 text-left"
                disabled={busy !== null}
                onClick={() => run({ type: "recipes.pick", recipeId: o.id }, o.id)}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{o.name}</p>
                  <p className="text-caption text-text-2">{s.hasTime.test(o.meta) ? o.meta : s.withTime(o.meta, s.minutes(o.minutes))}</p>
                  {o.extra && <p className="text-caption text-text-2">{o.extra}</p>}
                </div>
                {busy === o.id ? <Spinner /> : c.picked === o.id ? <Check className="text-success" /> : <Chevron />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex">
        <Button onClick={() => run({ type: "recipes.more" }, "more")} loading={busy === "more"} disabled={busy !== null}>{s.threeMore}</Button>
      </div>
    </CardBox>
  );
}
