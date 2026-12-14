"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Avatar } from "./ui";
import { LangSwitch } from "./I18n";

export type DemoInfo = {
  people: { userId: number; initial: string; color: "him" | "her"; goal: "gain" | "lose"; name: string }[];
  model: { mode: "model"; left: number | null } | { mode: "rules"; reason: "no_key" | "limit" };
};

/**
 * Only in the public demo: says the data is made up, switches who you view as
 * (the two opposite goals are the point), resets the demo, and says when the
 * AI model is off and the fixed rules are answering instead.
 */
export function DemoBar({ demo, meId }: { demo: DemoInfo; meId: number }) {
  const [busy, setBusy] = useState<null | "reset" | number>(null);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState("");

  const go = async (key: "reset" | number, run: () => Promise<unknown>) => {
    setBusy(key);
    setErr("");
    try {
      await run();
      window.location.reload();
    } catch {
      setErr("That didn't work. Try again.");
      setBusy(null);
    }
  };
  const viewAs = (userId: number) => go(userId, () => api("/api/demo/view-as", { body: { userId } }));
  const reset = () => go("reset", () => api("/api/demo/reset", { method: "POST" }));

  const model = demo.model.mode === "model"
    ? `AI model on${demo.model.left != null ? `, ${demo.model.left} calls left this hour` : ""}`
    : `AI model off (${demo.model.reason === "limit" ? "demo limit reached" : "no key set"}): fixed rules only`;

  return (
    <div lang="en" className="border-b border-line bg-surface-2 px-5 py-2 text-caption text-text-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-bold text-text">Demo with made-up people and data</span>
        <span className="flex items-center gap-1" role="group" aria-label="View as">
          <span>View as</span>
          {demo.people.map((p) => {
            const on = p.userId === meId;
            return (
              <button key={p.userId} type="button" aria-pressed={on} disabled={busy != null && !on}
                onClick={() => !on && viewAs(p.userId)}
                title={`${p.name}, ${p.goal === "gain" ? "gaining" : "losing"}`}
                className={`press flex h-11 items-center gap-1.5 rounded-lg px-2 ${on ? "bg-surface font-bold text-text" : "text-text-2"}`}>
                <Avatar initial={p.initial} color={p.color} size={22} />
                <span>{p.name}</span>
              </button>
            );
          })}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p role="status">{model}{err && <span className="ml-2 font-bold text-danger">{err}</span>}</p>
        <span className="ml-auto flex items-center gap-1">
          {!confirm && <LangSwitch className="text-text" />}
          {confirm ? (
            <>
              <span>Restore the starting data for everyone using the demo?</span>
              <button type="button" className="press h-11 rounded-lg px-2 font-bold text-danger" disabled={busy != null} onClick={reset}>
                {busy === "reset" ? "Resetting…" : "Reset"}
              </button>
              <button type="button" className="press h-11 rounded-lg px-2 font-bold" disabled={busy != null} onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <button type="button" className="press h-11 rounded-lg px-2 font-bold text-text" onClick={() => setConfirm(true)}>Reset demo</button>
          )}
        </span>
      </div>
    </div>
  );
}
