"use client";
import { useState } from "react";
import type { ConnectCard } from "@/lib/agent/cards";
import { api, enablePush } from "@/lib/client";
import { Button, Check } from "../ui";
import { CardBox, type CardProps } from "./shared";

export function Connect(p: CardProps<ConnectCard>) {
  const c = p.card;
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function push() {
    setState("busy");
    try {
      const me = await api<{ push: { configured: boolean; publicKey: string | null } }>("/api/me");
      if (!me.push.configured || !me.push.publicKey) { setState("error"); setMsg("服务器还没设置推送密钥（VAPID），先看设置页的说明。"); return; }
      const r = await enablePush(me.push.publicKey);
      if (r === "ok") setState("ok");
      else { setState("error"); setMsg(r === "denied" ? "通知被拒绝了，可以在 iPhone 设置里打开。" : "要先把这个网页「添加到主屏幕」，从主屏幕打开才能收通知。"); }
    } catch (e) {
      setState("error"); setMsg((e as Error).message);
    }
  }
  return (
    <CardBox>
      <p>{c.text}</p>
      <div className="mt-3">
        {c.what === "push" && (state === "ok"
          ? <p className="flex items-center gap-1.5"><Check className="text-success" />通知打开了。</p>
          : <Button variant="primary" onClick={push} loading={state === "busy"}>打开通知</Button>)}
        {c.what === "whoop" && <a href="/api/whoop/connect" className="press inline-flex h-11 items-center rounded-xl bg-primary px-5 font-medium text-on-primary">连接 WHOOP</a>}
        {c.what === "health" && <a href="/settings#health" className="press inline-flex h-11 items-center rounded-xl bg-surface-2 px-5 font-medium">看设置步骤</a>}
        {state === "error" && <p className="mt-2 text-caption text-danger">{msg}</p>}
      </div>
    </CardBox>
  );
}
