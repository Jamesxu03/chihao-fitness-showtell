"use client";
import { useState } from "react";
import type { ConnectCard } from "@/lib/agent/cards";
import { api, enablePush } from "@/lib/client";
import { Button, Check } from "../ui";
import { CardBox, type CardProps } from "./shared";
import { cards } from "@/lib/i18n/ui/cards";
import { useT } from "../I18n";

export function Connect(p: CardProps<ConnectCard>) {
  const c = p.card;
  const s = useT(cards);
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function push() {
    setState("busy");
    try {
      const me = await api<{ push: { configured: boolean; publicKey: string | null } }>("/api/me");
      if (!me.push.configured || !me.push.publicKey) { setState("error"); setMsg(s.noVapid); return; }
      const r = await enablePush(me.push.publicKey);
      if (r === "ok") setState("ok");
      else { setState("error"); setMsg(r === "denied" ? s.pushDenied : s.homeScreen); }
    } catch (e) {
      setState("error"); setMsg((e as Error).message);
    }
  }
  return (
    <CardBox>
      <p>{c.text}</p>
      <div className="mt-3">
        {c.what === "push" && (state === "ok"
          ? <p className="flex items-center gap-1.5"><Check className="text-success" />{s.pushOn}</p>
          : <Button variant="primary" onClick={push} loading={state === "busy"}>{s.turnOnPush}</Button>)}
        {c.what === "whoop" && <a href="/api/whoop/connect" className="press inline-flex h-11 items-center rounded-xl bg-primary px-5 font-medium text-on-primary">{s.connectWhoop}</a>}
        {c.what === "health" && <a href="/settings#health" className="press inline-flex h-11 items-center rounded-xl bg-surface-2 px-5 font-medium">{s.healthSteps}</a>}
        {state === "error" && <p className="mt-2 text-caption text-danger">{msg}</p>}
      </div>
    </CardBox>
  );
}
