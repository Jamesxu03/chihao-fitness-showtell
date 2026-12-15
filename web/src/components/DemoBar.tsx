"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { LangSwitch } from "./I18n";
import { ViewAs } from "./ViewAs";

export type DemoInfo = {
  people: { userId: number; initial: string; color: "him" | "her"; goal: "gain" | "lose"; name: string }[];
  model: { mode: "model"; left: number | null } | { mode: "rules"; reason: "no_key" | "limit" };
};

/**
 * Only in the public demo: a slim strip above the header. It says the data is made up and
 * whether the AI model is on, and holds the language switch, Settings and Reset. "View as"
 * (the two opposite goals are the point) lives in the header from 1024 px, as in the Figma
 * file; on a phone the header has no room, so the switch sits here.
 */
export function DemoBar({ demo, meId }: { demo: DemoInfo; meId: number }) {
  const [busy, setBusy] = useState<null | "reset">(null);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState("");

  const reset = async () => {
    setBusy("reset");
    setErr("");
    try {
      await api("/api/demo/reset", { method: "POST" });
      window.location.reload();
    } catch {
      setErr("That didn't work. Try again.");
      setBusy(null);
    }
  };

  // On a phone the reason is left out so the whole line fits on one row.
  const model = demo.model.mode === "model"
    ? `AI model on${demo.model.left != null ? `, ${demo.model.left} calls left this hour` : ""}`
    : <>AI model off<span className="hidden md:inline"> ({demo.model.reason === "limit" ? "demo limit reached" : "no key set"})</span>: fixed rules only</>;
  const btn = "press flex h-11 items-center rounded-lg px-2 font-extrabold lg:h-8";

  // One row on a laptop. On a phone: the controls on one row, and one line of text under it.
  return (
    <div lang="en" className="bg-surface-2 text-[12px] font-bold leading-4 text-text-2">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-2 px-4 sm:gap-x-3 lg:px-6">
        <span className="font-black text-text">Demo</span>
        <span className="hidden md:inline">Made-up people and data</span>
        <ViewAs demo={demo} meId={meId} compact className="my-1 lg:hidden" />
        <div className="order-last flex w-full items-center justify-between gap-3 pb-1 lg:order-none lg:w-auto lg:pb-0">
          <p role="status">
            {confirm ? "Restore the starting data for everyone using the demo?" : <><span className="md:hidden">Made-up data. </span>{model}</>}
            {err && <span className="ml-2 font-semibold text-danger">{err}</span>}
          </p>
          {/* On a phone Settings sits on the text row, so the controls above stay on one row. */}
          <Link href="/settings" className={`${btn} -mr-2 text-text lg:hidden`}>Settings</Link>
        </div>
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
              <Link href="/settings" className={`${btn} text-text max-lg:hidden`}>Settings</Link>
              <LangSwitch className="!font-extrabold text-text lg:!h-8" />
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
