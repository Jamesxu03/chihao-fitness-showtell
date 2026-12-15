"use client";
import { useEffect } from "react";

/** Everything that answers a press: quiet controls, the two edged buttons, dinner cards, icon hosts. */
const PRESSABLE = ".press, .chunky, .edge, .dish, .clay-host";
/** How long a press stays visible at least, so a fast click still reads as a press. */
const MIN_MS = 120;

/**
 * Press feedback for the whole app, mounted once in the Shell. CSS `:active` ends the moment
 * the finger lifts, so a quick click shows almost nothing. This marks the pressed control
 * with `data-down` for at least 120 ms, and does the same for a press from the keyboard
 * (Enter or Space), which `:active` often misses. The look is CSS in globals.css.
 */
export function usePressFeedback() {
  useEffect(() => {
    let el: Element | null = null, t0 = 0;
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const hold = (x: Element, ms: number) => {
      clearTimeout(timers.get(x));
      timers.set(x, setTimeout(() => { x.removeAttribute("data-down"); timers.delete(x); }, ms));
    };
    const find = (e: Event) => {
      const x = e.target instanceof Element ? e.target.closest(PRESSABLE) : null;
      return x && !x.matches(":disabled") ? x : null;
    };
    const down = (e: PointerEvent) => {
      const x = find(e);
      if (!x) return;
      clearTimeout(timers.get(x));
      el = x; t0 = performance.now();
      x.setAttribute("data-down", "");
    };
    const up = () => {
      if (!el) return;
      hold(el, Math.max(0, MIN_MS - (performance.now() - t0)));
      el = null;
    };
    // A click with no pointer behind it came from the keyboard.
    const click = (e: MouseEvent) => {
      if (e.detail !== 0) return;
      const x = find(e);
      if (x) { x.setAttribute("data-down", ""); hold(x, MIN_MS); }
    };
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    window.addEventListener("click", click, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("click", click);
      timers.forEach((t, x) => { clearTimeout(t); x.removeAttribute("data-down"); });
    };
  }, []);
}
