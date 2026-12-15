"use client";
import { useId, useState } from "react";
import { motion } from "motion/react";
import { api } from "@/lib/client";
import { Avatar } from "./ui";
import type { DemoInfo } from "./DemoBar";

/** Fired on `window` after the demo viewer changed. A page that reloads its own data calls preventDefault(). */
export const VIEWER_EVENT = "viewer";

/**
 * "View as": the demo's switch between the two made-up people. The white thumb slides to the
 * person picked at once; the session changes behind it. A page that listens for the
 * `viewer` event refreshes in place (Tonight, Today and Activity do); any other page reloads.
 */
export function ViewAs({ demo, meId, compact = false, className = "" }: { demo: DemoInfo; meId: number; compact?: boolean; className?: string }) {
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const thumb = useId();
  const shown = pending ?? meId;

  const pick = async (userId: number) => {
    if (pending != null || userId === meId) return;
    setPending(userId);
    setFailed(false);
    try {
      await api("/api/demo/view-as", { body: { userId } });
      const handled = !window.dispatchEvent(new CustomEvent(VIEWER_EVENT, { detail: { userId }, cancelable: true }));
      if (!handled) window.location.reload();
      else setPending(null);
    } catch {
      setFailed(true);
      setPending(null);
    }
  };

  return (
    <span className={`flex items-center ${compact ? "gap-1.5" : "gap-3"} ${className}`} role="group" aria-label="View as">
      <span className={`font-bold text-text-2 ${compact ? "hidden text-[12px] sm:inline" : "text-[14px] leading-[18px]"}`}>View as</span>
      <span className={`flex items-center gap-1 bg-surface-2 ${compact ? "h-9 rounded-[10px] px-0.5" : "h-11 rounded-xl px-1"}`}>
        {demo.people.map((p) => {
          const on = p.userId === shown;
          return (
            <button key={p.userId} type="button" aria-pressed={on} disabled={pending != null && !on}
              onClick={() => pick(p.userId)}
              title={`${p.name}, ${p.goal === "gain" ? "gaining" : "losing"}`}
              className={`press relative flex items-center justify-center gap-1.5 ${compact ? "h-8 rounded-lg px-2 text-[13px]" : "h-9 w-[86px] rounded-[9px] text-[15px] leading-[19px]"} font-extrabold ${on ? "text-text" : "text-text-2 hover:text-text"}`}>
              {on && <motion.span layoutId={thumb} aria-hidden transition={{ type: "spring", duration: 0.35, bounce: 0.2 }}
                className={`absolute inset-0 border border-line bg-surface ${compact ? "rounded-lg" : "rounded-[9px]"}`} />}
              <span className="relative flex items-center gap-1.5">
                <Avatar initial={p.initial} color={p.color} size={compact ? 20 : 22} />
                <span>{p.name}</span>
              </span>
            </button>
          );
        })}
      </span>
      {failed && <span role="alert" className="text-[12px] font-bold text-danger">That didn&apos;t work. Try again.</span>}
    </span>
  );
}
