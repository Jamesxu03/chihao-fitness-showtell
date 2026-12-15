"use client";
import type { ProposalView } from "@/lib/agent/cards";
import { Button, Check, Sparks } from "../ui";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { trust as T } from "@/lib/i18n/ui/trust";

export type Decision = "apply" | "dismiss" | "undo";

/**
 * A proposed change: what, why, and before → after. Nothing changes until Apply.
 * Applied, it offers Undo; "Not now" leaves everything as it was.
 */
export function ProposalBox({ v, busy, onDo, primary = true, done = null }: { v: ProposalView; busy: Decision | null; onDo: (d: Decision) => void; primary?: boolean; /** Just decided: show the result in place of the buttons. */ done?: Decision | null }) {
  const lang = useLang();
  const s = t(T, lang);
  const open = v.status === "open";
  return (
    <div>
      <p className="text-caption font-bold text-text-2">{v.by}</p>
      <p className="mt-0.5 font-bold">{v.title}</p>
      <p className="mt-1 text-caption text-text-2">{v.why}</p>
      <table className="num mt-3 w-full text-body">
        <thead>
          <tr className="text-left text-caption text-text-2">
            <th className="pb-1 font-normal"><span className="sr-only">{s.proposed}</span></th>
            <th className="pb-1 pl-3 font-normal">{s.before}</th>
            <th className="pb-1 pl-3 font-normal">{s.after}</th>
          </tr>
        </thead>
        <tbody>
          {v.rows.map((r) => (
            <tr key={r.label} className="border-t border-line">
              <td className="py-1.5 pr-2 text-caption text-text-2">{r.label}</td>
              <td className={`py-1.5 pl-3 text-text-2 ${r.before.length < 16 ? "whitespace-nowrap" : ""}`}>{r.before}</td>
              <td className={`py-1.5 pl-3 ${r.after.length < 16 ? "whitespace-nowrap" : ""} ${r.before !== r.after ? "font-bold" : "text-text-2"}`}>{r.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {done ? (
        <p className="pop-in mt-3 flex h-11 items-center gap-2.5 text-body font-extrabold" role="status">
          {done === "apply" ? (
            <>
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-success text-white">
                <span className="draw flex" style={{ ["--d" as string]: "120ms" }}><Check /></span>
                <Sparks n={8} r={26} delay={140} />
              </span>
              {s.applied}
            </>
          ) : <span className="text-text-2">{s.dismissed}</span>}
        </p>
      ) : open ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant={primary ? "primary" : "secondary"} onClick={() => onDo("apply")} loading={busy === "apply"} disabled={busy != null}>{s.apply}</Button>
            <Button variant="ghost" className="!px-3" onClick={() => onDo("dismiss")} loading={busy === "dismiss"} disabled={busy != null}>{s.notNow}</Button>
          </div>
          <p className="mt-1 text-caption text-text-2">{s.waitsForYes}</p>
        </>
      ) : (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-caption font-bold text-text-2" role="status">
          <span>{v.status === "applied" ? s.applied : v.status === "dismissed" ? s.dismissed : s.undone}</span>
          {v.status === "applied" && v.eventId != null && (
            <Button variant="ghost" onClick={() => onDo("undo")} loading={busy === "undo"} disabled={busy != null}>{s.undo}</Button>
          )}
        </p>
      )}
    </div>
  );
}
