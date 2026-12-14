"use client";
import { useState } from "react";
import type { ProposalCard } from "@/lib/agent/cards";
import { CardBox, useAction, type CardProps } from "./shared";
import { ProposalBox, type Decision } from "../trust/Proposal";
import { useToast } from "../ui";
import { useT } from "../I18n";
import { trust } from "@/lib/i18n/ui/trust";

/** A change to the plan, targets or shopping list, waiting for a yes. */
export function Proposal(p: CardProps<ProposalCard>) {
  const { run } = useAction(p);
  const [busy, setBusy] = useState<Decision | null>(null);
  const toast = useToast();
  const s = useT(trust);
  const go = async (d: Decision) => {
    setBusy(d);
    const r = await run({ type: d === "apply" ? "proposal.apply" : d === "dismiss" ? "proposal.dismiss" : "proposal.undo" });
    setBusy(null);
    if (r && d === "apply") toast({ text: s.appliedToast });
  };
  return (
    <CardBox>
      {/* In the chat a proposal's Apply is a secondary button: a chat can hold several cards. */}
      <ProposalBox v={p.card.view} busy={busy} onDo={go} primary={false} />
    </CardBox>
  );
}
