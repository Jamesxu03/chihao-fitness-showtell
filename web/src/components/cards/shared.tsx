"use client";
import { useState, type ReactNode } from "react";
import { runAction, type Card, type ChatMessage } from "@/lib/client";
import { useToast } from "../ui";
import { common } from "@/lib/i18n/ui/common";
import { useT } from "../I18n";

export type CardProps<C extends Card = Card> = {
  msgId: number;
  card: C;
  onCard: (c: Card) => void;
  onAdded: (m: ChatMessage[]) => void;
};

/** Runs a card action, updates the card in place, appends any new messages. */
export function useAction(p: CardProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const failed = useT(common).failed;
  async function run(action: Record<string, unknown> & { type: string }, key = action.type) {
    setBusy(key);
    try {
      const r = await runAction(p.msgId, action);
      p.onCard(r.card);
      if (r.added.length) p.onAdded(r.added);
      return r;
    } catch (e) {
      toast({ text: (e as Error).message || failed });
      return null;
    } finally {
      setBusy(null);
    }
  }
  return { run, busy };
}

/** Chat cards: white with a thin grey border (DESIGN.md v3). */
export function CardBox({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-surface p-4 ${className}`}>{children}</div>;
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="press press-row flex min-h-11 w-full items-center justify-between gap-3 text-left">
      <span className="text-body">{label}</span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-150 ${on ? "bg-text" : "bg-control"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-bg shadow transition-transform duration-150 ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}
