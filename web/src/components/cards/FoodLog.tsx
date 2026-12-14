"use client";
import type { FoodLogCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar, Button, Check, Chip } from "../ui";
import { CardBox, useAction, type CardProps } from "./shared";
import { t, type Lang } from "@/lib/i18n";
import { gramsText, kcalText, words } from "@/lib/i18n/words";
import { cards } from "@/lib/i18n/ui/cards";
import { common, mealName } from "@/lib/i18n/ui/common";
import { useLang } from "../I18n";
import { useState } from "react";
import { itemsEst } from "@/lib/sources";
import { trust } from "@/lib/i18n/ui/trust";
import { Src } from "../trust/Src";
import { WhySheet } from "../trust/Why";

export function remainingText(lang: Lang, initial: string, goal: "gain" | "lose", remaining: number) {
  return t(cards, lang).remaining(initial, goal, remaining, (n) => kcalText(n, lang));
}

export function FoodLog(p: CardProps<FoodLogCard>) {
  const c = p.card;
  const lang = useLang();
  const s = t(cards, lang);
  const { run, busy } = useAction(p);
  const undone = c.status === "undone";
  const share = c.share ?? { mode: "solo" as const, n: 1, withPartner: false };
  const setShare = (mode: "solo" | "couple" | "group", n = share.n, withPartner = share.withPartner) =>
    run({ type: "food.share", mode, n, withPartner }, "share");
  const wholeKcal = c.wholeKcal ?? c.kcal;
  const [why, setWhy] = useState(false);
  // The card's numbers and where they came from: the photo, else what was typed or said.
  const est = itemsEst(c.items, c.photo ? "photo" : "text");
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
            <p className="truncate font-black">{t(common, lang).mealLine(mealName(c.meal, c.mealKey, lang), c.title)}</p>
            <p className={`num shrink-0 rounded-full bg-flame px-2.5 py-0.5 text-caption font-black text-white ${undone ? "" : "pop"}`}>{kcalText(c.kcal, lang)}</p>
          </div>
          <p className="mt-0.5 text-caption font-bold text-text-2">
            {s.items(c.items.map((i) => `${i.name} ${gramsText(i.grams, lang)}`).join(t(words, lang).listSep), gramsText(c.protein, lang))}
          </p>
          {share.mode !== "solo" && (
            <p className="mt-0.5 text-caption font-bold text-sky">
              {share.mode === "couple" ? s.splitTwo(kcalText(wholeKcal, lang)) : s.splitGroup(kcalText(wholeKcal, lang), share.n)}
            </p>
          )}
          <Src e={est} />
          {c.rough && !undone && <p className="text-caption text-text-2">{s.rough}</p>}
        </div>
      </div>
      {undone ? (
        <div className="mt-3 flex items-center justify-between">
          <p className="text-caption text-text-2">{s.undone}</p>
          <Button variant="ghost" onClick={() => run({ type: "food.restore" })} loading={busy === "food.restore"}>{s.restore}</Button>
        </div>
      ) : (
        <>
          <p className="mt-3 flex items-center gap-2 font-bold">
            <span className="pop flex h-6 w-6 items-center justify-center rounded-full bg-success text-white" style={{ animationDelay: "120ms" }}><Check className="draw" /></span>
            <span>{remainingText(lang, c.person.initial, c.person.goal, c.remaining)}</span>
          </p>
          {c.partnerLog && c.partner && (
            <p className="mt-2 flex items-center gap-2 font-bold">
              <Avatar initial={c.partner.initial} color={c.partner.color} size={24} />
              <span>{s.alsoFor(c.partner.initial)[0]}<span className="num">{fmt(c.partnerLog.kcal)}</span>{s.alsoFor(c.partner.initial)[1]}{remainingText(lang, c.partner.initial, c.partner.goal, c.partnerLog.remaining)}</span>
            </p>
          )}

          <div className="mt-3" aria-busy={busy === "share"}>
            <p className="mb-1.5 text-caption font-extrabold text-text-2">{s.whoAte}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Chip active={share.mode === "solo"} disabled={!!busy} onClick={() => setShare("solo", 1, false)}>{s.justMe(c.person.initial)}</Chip>
              {c.partner && <Chip active={share.mode === "couple"} disabled={!!busy} onClick={() => setShare("couple", 2, true)}>{s.both}</Chip>}
              <Chip active={share.mode === "group"} disabled={!!busy} onClick={() => setShare("group", share.mode === "group" ? share.n : 3, share.mode === "group" ? share.withPartner : false)}>{s.friends}</Chip>
            </div>
            {share.mode === "group" && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border-2 border-line">
                  <button type="button" className="press h-11 w-11 text-[20px] font-black disabled:opacity-30" aria-label={s.fewer} disabled={!!busy || share.n <= 2} onClick={() => setShare("group", share.n - 1)}>−</button>
                  <span className="num min-w-14 text-center font-black" aria-live="polite">{s.people(share.n)}</span>
                  <button type="button" className="press h-11 w-11 text-[20px] font-black disabled:opacity-30" aria-label={s.more} disabled={!!busy || share.n >= 20} onClick={() => setShare("group", share.n + 1)}>+</button>
                </span>
                {c.partner && (
                  <Chip active={share.withPartner} aria-pressed={share.withPartner} disabled={!!busy} onClick={() => setShare("group", share.n, !share.withPartner)}>
                    {s.partnerToo(c.partner.initial)}
                  </Chip>
                )}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => run({ type: "food.undo" })} loading={busy === "food.undo"}>{t(common, lang).undo}</Button>
            <Button variant="ghost" onClick={() => setWhy(true)}>{t(trust, lang).why}</Button>
            {c.partner && share.mode === "solo" && (
              <Button variant="ghost" onClick={() => run({ type: "food.reassign" })} loading={busy === "food.reassign"}>
                {s.reassign(c.person.initial, c.partner.initial)}
              </Button>
            )}
          </div>
        </>
      )}
      <WhySheet id={why ? c.logId : null} onClose={() => setWhy(false)} />
    </CardBox>
  );
}
