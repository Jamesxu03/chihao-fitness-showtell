"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { common } from "@/lib/i18n/ui/common";
import { useT } from "./I18n";

type Tone = "primary" | "sky" | "flame" | "grape" | "him" | "her";
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; tone?: Tone; size?: "md" | "lg" | "card"; loading?: boolean };

/** Solid colour + a darker bottom edge that sinks on press. */
export const TONE: Record<Tone, { bg: string; shade: string }> = {
  primary: { bg: "bg-primary text-on-primary", shade: "var(--primary-shade)" },
  sky: { bg: "bg-sky text-white", shade: "var(--sky-shade)" },
  flame: { bg: "bg-flame text-white", shade: "var(--flame-shade)" },
  grape: { bg: "bg-grape text-white", shade: "var(--grape-shade)" },
  him: { bg: "bg-him text-white", shade: "var(--him-shade)" },
  her: { bg: "bg-her text-white", shade: "var(--her-shade)" },
};

/** One solid (chunky, coloured) button per screen (DESIGN.md §1); others are white tiles or text. */
export function Button({ variant = "secondary", tone = "primary", size = "card", loading, className = "", children, disabled, style, ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-2 font-extrabold select-none tracking-[0.01em]";
  const h = size === "lg" ? "h-14 px-7 rounded-2xl text-[17px]" : size === "md" ? "h-12 px-6 rounded-2xl text-body" : "h-11 px-5 rounded-xl text-body";
  const v = variant === "primary" ? `chunky ${TONE[tone].bg}` : variant === "secondary" ? "chunky border-2 border-line bg-surface text-text" : "press text-sky";
  const shade = variant === "primary" ? TONE[tone].shade : variant === "secondary" ? "var(--line)" : undefined;
  return (
    <button {...rest} disabled={disabled || loading} className={`${base} ${h} ${v} ${className}`} style={shade ? { ["--shade" as string]: shade, ...style } : style}>
      {loading ? <Spinner /> : children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin ${className}`} aria-label={useT(common).loading} />;
}

/** Quick replies and filter chips: pill, 36 high, 44 touch area via padding. */
export function Chip({ active, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button {...rest} style={{ ["--shade" as string]: active ? "var(--sky-shade)" : "var(--line)", ["--edge" as string]: "3px" }}
      className={`chunky h-9 shrink-0 rounded-full border-2 px-4 text-[15px] font-bold leading-8 ${active ? "border-sky bg-sky-soft text-sky" : "border-line bg-surface text-text"} ${className}`}>
      {children}
    </button>
  );
}

export function Avatar({ initial, color, size = 28 }: { initial: string; color: "him" | "her"; size?: number }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-black text-white ${color === "him" ? "bg-him" : "bg-her"}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
    >
      {initial}
    </span>
  );
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function Chevron() {
  return <span className="text-text-2" aria-hidden>›</span>;
}

// ── Toast: "✓ Logged · Undo", slides up, fades after 10 s ─────────────────────
type ToastT = { id: number; text: string; action?: { label: string; run: () => void } };
const ToastCtx = createContext<(t: Omit<ToastT, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastT | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((t: Omit<ToastT, "id">) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 10_000);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && (
        <div key={toast.id} className="pointer-events-none fixed inset-x-0 bottom-[calc(140px+env(safe-area-inset-bottom))] z-50 flex justify-center px-5" role="status">
          <div className="rise pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2.5 pl-5 pr-2 font-bold text-bg shadow-float">
            <span className="text-[15px]">{toast.text}</span>
            {toast.action && (
              <button className="press rounded-full px-3 py-1 text-[15px] font-extrabold text-flame-2" onClick={() => { toast.action!.run(); setToast(null); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}
