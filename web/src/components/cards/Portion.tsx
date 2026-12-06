"use client";
import type { PortionCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar, Button, Check } from "../ui";
import { CardBox, Toggle, useAction, type CardProps } from "./shared";

export function Portion(p: CardProps<PortionCard>) {
  const c = p.card;
  const { run, busy } = useAction(p);
  const cols = c.plates.length;
  return (
    <CardBox>
      <p className="text-title font-bold">{c.name}</p>
      <p className="text-caption text-text-2">{c.meta}</p>

      <table className="num mt-4 w-full text-body">
        <thead>
          <tr className="text-left">
            <th className="pb-2 font-normal text-text-2 text-caption">每人一盘</th>
            {c.plates.map((pl) => (
              <th key={pl.userId} className="pb-2 text-right"><span className="inline-flex"><Avatar initial={pl.initial} color={pl.color} size={26} /></span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {c.rows.map((r) => (
            <tr key={r.label} className="border-t border-line/70">
              <td className="py-2">{r.label}</td>
              {r.grams.map((g, i) => <td key={i} className="py-2 text-right">{g ? `${g} 克` : "—"}</td>)}
            </tr>
          ))}
          <tr className="border-t border-line">
            <td className="py-2 font-medium">一共</td>
            {c.plates.map((pl) => (
              <td key={pl.userId} className="py-2 text-right font-medium">{fmt(pl.kcal)} 大卡</td>
            ))}
          </tr>
          <tr>
            <td className="pb-1 text-caption text-text-2">蛋白质</td>
            {c.plates.map((pl) => <td key={pl.userId} className="pb-1 text-right text-caption text-text-2">{pl.protein} 克</td>)}
          </tr>
        </tbody>
      </table>
      {cols > 1 && <p className="mt-1 text-caption text-text-2">同一锅，增肌的多分肉和主食，减脂的多分蔬菜。</p>}

      <div className="mt-3 border-t border-line/70 pt-1">
        {(c.meal ?? "dinner") === "dinner" && (
          <Toggle
            on={c.extraLunches}
            disabled={busy !== null || c.status !== "planned"}
            onChange={(on) => run({ type: "portion.lunches", on })}
            label="多做 2 份当明天午饭"
          />
        )}
        {c.salmon && (
          <Toggle
            on={c.salmon.on}
            disabled={busy !== null || c.status !== "planned"}
            onChange={(on) => run({ type: "portion.salmon", on })}
            label={`${c.salmon.initial} 加一块三文鱼`}
          />
        )}
      </div>

      <details className="group mt-1 border-t border-line/70">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
          <span>一共要准备</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span>
        </summary>
        <ul className="pb-2 text-body">
          {c.cook.map((x) => (
            <li key={x.name} className="flex justify-between py-1"><span>{x.name}</span><span className="num text-text-2">{x.amount}</span></li>
          ))}
        </ul>
      </details>
      <details className="group border-t border-line/70">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
          <span>怎么做</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span>
        </summary>
        <ol className="list-decimal space-y-1.5 pb-2 pl-5">
          {c.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
        {c.tip && <p className="pb-2 text-caption text-text-2">{c.tip}</p>}
        <p className="pb-2 text-caption text-text-2">
          来源：{c.source.url ? <a href={c.source.url} target="_blank" rel="noreferrer" className="underline">{c.source.label}</a> : c.source.label}
        </p>
      </details>

      <div className="mt-3">
        {c.status === "planned" && (
          <Button variant="primary" className="w-full" onClick={() => run({ type: "portion.cook" })} loading={busy === "portion.cook"}>开始做</Button>
        )}
        {c.status === "cooking" && (
          <Button variant="primary" className="w-full" onClick={() => run({ type: "portion.log" })} loading={busy === "portion.log"}>吃完了，按这个份量记给两个人</Button>
        )}
        {c.status === "logged" && (
          <p className="flex items-center gap-1.5 text-body"><Check className="text-success" />两个人的{{ breakfast: "早饭", lunch: "午饭", dinner: "晚饭" }[c.meal ?? "dinner"]}都记上了。</p>
        )}
      </div>
    </CardBox>
  );
}
