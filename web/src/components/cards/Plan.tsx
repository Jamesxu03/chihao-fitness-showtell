"use client";
import type { PlanCard, ShoppingCard } from "@/lib/agent/cards";
import { Chevron, Spinner } from "../ui";
import { CardBox, useAction, type CardProps } from "./shared";

const SLOT_TONE = { breakfast: "bg-sun text-[#7a5a00]", lunch: "bg-primary text-white", dinner: "bg-grape text-white" } as const;
const SLOT_ONE = { breakfast: "早", lunch: "午", dinner: "晚" } as const;

export function Plan(p: CardProps<PlanCard>) {
  const c = p.card;
  const { run, busy } = useAction(p);
  const Row = ({ slot, recipeId, name, note, k }: { slot: keyof typeof SLOT_ONE; recipeId: string; name: string; note?: string; k: string }) => (
    <button className="press flex w-full items-center gap-3 py-1.5 text-left" disabled={busy !== null} onClick={() => run({ type: "plan.pick", recipeId, meal: slot }, k)}>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-caption font-black ${SLOT_TONE[slot]}`}>{SLOT_ONE[slot]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{name}</span>
        {note && <span className="block truncate text-caption text-text-2">{note}</span>}
      </span>
      {busy === k ? <Spinner /> : <Chevron />}
    </button>
  );
  return (
    <CardBox>
      <ul className="divide-y divide-line/70">
        {c.days.map((d, i) => (
          <li key={d.day + i} className="py-2">
            <p className="mb-0.5 text-caption font-extrabold text-text-2">{d.label}</p>
            {d.breakfast && <Row slot="breakfast" recipeId={d.breakfast.recipeId} name={d.breakfast.name} k={`${d.day}-b`} />}
            {d.lunch && <Row slot="lunch" recipeId={d.lunch.recipeId} name={d.lunch.name} note={d.lunch.note} k={`${d.day}-l`} />}
            <Row slot="dinner" recipeId={d.recipeId} name={d.name} note={d.note} k={`${d.day}-d`} />
          </li>
        ))}
      </ul>
      <p className="mt-1 text-caption text-text-2">点一顿看两个人的份量和做法。</p>
    </CardBox>
  );
}

export function Shopping(p: CardProps<ShoppingCard>) {
  const c = p.card;
  const { run } = useAction(p);
  const sections = [...new Set(c.items.map((i) => i.section))];
  const left = c.items.filter((i) => !i.checked && i.key !== "pantry").length;
  function toggle(key: string) {
    // Feels instant: flip locally, then save.
    p.onCard({ ...c, items: c.items.map((i) => (i.key === key ? { ...i, checked: !i.checked } : i)) });
    run({ type: "shopping.check", key });
  }
  return (
    <CardBox>
      <p className="font-medium">{c.title}</p>
      <p className="text-caption text-text-2">{left ? `还有 ${left} 样没买` : "都买齐了"}</p>
      {sections.map((s) => (
        <div key={s} className="mt-3">
          <p className="text-caption text-text-2">{s === "家里有吗" ? "家里有吗？" : s}</p>
          <ul>
            {c.items.filter((i) => i.section === s).map((i) => (
              <li key={i.key}>
                <button className="press flex min-h-11 w-full items-center gap-3 text-left" onClick={() => toggle(i.key)} role="checkbox" aria-checked={i.checked}>
                  <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 ${i.checked ? "border-primary bg-primary text-on-primary" : "border-control"}`}>
                    {i.checked && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </span>
                  <span className={`min-w-0 flex-1 ${i.checked ? "text-text-2 line-through" : ""}`}>
                    <span className="block">{i.name}{i.forUserId ? <span className="ml-1.5 text-caption text-him">单独给一个人</span> : null}</span>
                    <span className="block truncate text-caption text-text-2">{i.waitrose}</span>
                  </span>
                  {i.display && <span className="num shrink-0 text-text-2">{i.display}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </CardBox>
  );
}
