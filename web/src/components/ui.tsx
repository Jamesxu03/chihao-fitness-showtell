"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";
import { common } from "@/lib/i18n/ui/common";
import { useT } from "./I18n";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; size?: "md" | "lg" | "card"; loading?: boolean };

/** Class names for the three kinds of button, so a link can look like one too. */
export const BTN = {
  /** The one primary action on a screen (DESIGN.md §1): pressable, with a lower edge. Tests count `btn-primary`. */
  primary: "btn-primary chunky bg-primary text-on-primary hover:bg-primary-hover",
  /** A secondary action: flat, a thin grey border. */
  secondary: "border border-control bg-surface text-text hover:bg-surface-2",
  /** A quiet text button (Undo, Not now, Why?): no border, no fill. */
  ghost: "text-primary hover:bg-surface-2",
} as const;

/**
 * One primary button per screen, with a lower edge it sinks into when pressed; everything
 * else is a secondary (thin border) or a quiet text button.
 */
export function Button({ variant = "secondary", size = "card", loading, className = "", children, disabled, ...rest }: BtnProps) {
  const base = "press inline-flex items-center justify-center gap-2 font-extrabold select-none rounded-xl";
  const h = variant === "ghost" ? "h-11 px-2" : size === "lg" ? "h-12 px-6 text-body" : size === "md" ? "h-11 px-5 text-body" : "h-11 px-4 text-body";
  return (
    <button {...rest} disabled={disabled || loading} className={`${base} ${h} ${BTN[variant]} ${className}`}>
      {loading ? <Spinner /> : children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin ${className}`} aria-label={useT(common).loading} />;
}

/** Quick replies and filter chips: flat, a thin border; chosen = dark border and a grey fill. */
export function Chip({ active, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button {...rest} aria-pressed={rest["aria-pressed"] ?? (active === undefined ? undefined : active)}
      className={`press h-9 shrink-0 rounded-full border px-3.5 text-[15px] leading-8 ${active ? "border-text bg-surface-2 font-semibold text-text" : "border-control bg-surface text-text"} ${className}`}>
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

/** `lift` raises the toast above the chat's input bar; elsewhere it sits at the bottom of the window. */
export function ToastProvider({ children, lift = false }: { children: ReactNode; lift?: boolean }) {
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
        <div key={toast.id} className={`pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-5 ${lift ? "bottom-[calc(140px+env(safe-area-inset-bottom))]" : "bottom-[calc(20px+env(safe-area-inset-bottom))]"}`} role="status">
          <div className="rise pointer-events-auto flex items-center gap-3 rounded-lg bg-ink py-2 pl-4 pr-2 text-white shadow-float">
            <span className="text-[15px]">{toast.text}</span>
            {toast.action && (
              <button className="press h-9 rounded-md px-3 text-[15px] font-semibold text-white underline underline-offset-2" onClick={() => { toast.action!.run(); setToast(null); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}
