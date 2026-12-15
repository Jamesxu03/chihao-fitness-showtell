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

  // On a phone the reason is left out so the whole line fits on one row.
  const model = demo.model.mode === "model"
    ? `AI model on${demo.model.left != null ? `, ${demo.model.left} calls left this hour` : ""}`
    : <>AI model off<span className="hidden md:inline"> ({demo.model.reason === "limit" ? "demo limit reached" : "no key set"})</span>: fixed rules only</>;
  const btn = "press flex h-11 items-center rounded-lg px-2 font-semibold";

  // One row on a laptop. On a phone: the controls on one row, and one line of text under it.
  return (
    <div lang="en" className="border-b border-line bg-surface-2 text-caption text-text-2">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-2 px-3 sm:gap-x-3 sm:px-5 lg:px-8">
        <span className="font-semibold text-text">Demo</span>
        <span className="hidden md:inline">Made-up people and data</span>
        <span className="flex items-center gap-0.5" role="group" aria-label="View as">
          <span className="mr-1 hidden sm:inline">View as</span>
          {demo.people.map((p) => {
            const on = p.userId === meId;
            return (
              <button key={p.userId} type="button" aria-pressed={on} disabled={busy != null && !on}
                onClick={() => !on && viewAs(p.userId)}
                title={`${p.name}, ${p.goal === "gain" ? "gaining" : "losing"}`}
                className={`press my-1 flex h-9 items-center gap-1.5 rounded-lg px-2 ${on ? "bg-surface font-semibold text-text shadow-[0_0_0_1px_var(--line)]" : "text-text-2 hover:text-text"}`}>
                <Avatar initial={p.initial} color={p.color} size={20} />
                <span>{p.name}</span>
              </button>
            );
          })}
        </span>
        <p role="status" className="order-last w-full pb-2 lg:order-none lg:w-auto lg:pb-0">
          {confirm ? "Restore the starting data for everyone using the demo?" : <><span className="md:hidden">Made-up data. </span>{model}</>}
          {err && <span className="ml-2 font-semibold text-danger">{err}</span>}
        </p>
        <span className="ml-auto flex items-center">
          {confirm ? (
            <>
              <button type="button" className={`${btn} text-danger`} disabled={busy != null} onClick={reset}>
                {busy === "reset" ? "Resetting…" : "Reset"}
              </button>
              <button type="button" className={`${btn} text-text`} disabled={busy != null} onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <>
              <LangSwitch className="text-text" />
              <button type="button" className={`${btn} text-text`} aria-label="Reset demo" onClick={() => setConfirm(true)}>
                <span className="sm:hidden">Reset</span><span className="hidden sm:inline">Reset demo</span>
              </button>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
