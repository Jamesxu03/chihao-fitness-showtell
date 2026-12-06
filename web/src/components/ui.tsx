"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from "react";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; size?: "md" | "lg" | "card"; loading?: boolean };

/** One solid button per screen (DESIGN.md §1); others are secondary/ghost. */
export function Button({ variant = "secondary", size = "card", loading, className = "", children, disabled, ...rest }: BtnProps) {
  const base = "press inline-flex items-center justify-center gap-2 font-medium select-none";
  const h = size === "lg" ? "h-14 px-7 rounded-full text-body" : size === "md" ? "h-12 px-6 rounded-full text-body" : "h-11 px-5 rounded-xl text-body";
  const v = variant === "primary" ? "bg-primary text-on-primary" : variant === "secondary" ? "bg-surface-2 text-text" : "text-text";
  return (
    <button {...rest} disabled={disabled || loading} className={`${base} ${h} ${v} ${className}`}>
      {loading ? <Spinner /> : children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin ${className}`} aria-label="加载中" />;
}

/** Quick replies and filter chips: pill, 36 high, 44 touch area via padding. */
export function Chip({ active, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button {...rest} className={`press h-9 shrink-0 rounded-full px-4 text-[15px] leading-9 ${active ? "bg-primary text-on-primary" : "bg-surface-2 text-text"} ${className}`}>
      {children}
    </button>
  );
}

export function Avatar({ initial, color, size = 28 }: { initial: string; color: "him" | "her"; size?: number }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${color === "him" ? "bg-him-soft text-him" : "bg-her-soft text-her"}`}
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

// ── Toast: "✓ 已记下 · 撤销", slides up, fades after 10 s ─────────────────────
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
          <div className="rise pointer-events-auto flex items-center gap-3 rounded-full bg-primary py-2.5 pl-5 pr-2 text-on-primary shadow-float">
            <span className="text-[15px]">{toast.text}</span>
            {toast.action && (
              <button className="press rounded-full px-3 py-1 text-[15px] font-medium underline-offset-2 hover:underline" onClick={() => { toast.action!.run(); setToast(null); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}
