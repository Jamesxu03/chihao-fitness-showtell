"use client";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { trust } from "@/lib/i18n/ui/trust";
import { RANGE, shownRange, type Est, type Est2, type SourceKey } from "@/lib/sources";
import { fmt } from "@/lib/client";

/**
 * Where a number came from and its rough range, in small grey text next to it:
 * "photo estimate · rough range 430–810 kcal". Never a measured accuracy (DESIGN.md).
 */
export function srcText(e: Est | Est2, lang: ReturnType<typeof useLang>): string {
  const s = t(trust, lang);
  const two = "kcal" in e;
  const k = two ? e.kcal : e;
  if (k.src === "none") return s.src.none;
  const [lo, hi] = shownRange(k, "kcal");
  const unit = lang === "en" ? " kcal" : " 大卡";
  // What is left can go below zero (it may already be over): show a real minus sign, for
  // calories and protein alike, and write "−240 to 540" instead of a dash after a minus.
  const signed = (n: number) => (n < 0 ? `−${fmt(-n)}` : fmt(n));
  const span = (a: number, b: number) => s.span(signed(a), signed(b), a < 0);
  let range = s.rangeOf(`${span(lo, hi)}${unit}`);
  if (two) {
    const [plo, phi] = shownRange(e.protein, "g");
    range += s.proteinSpan(span(plo, phi));
  }
  return s.srcLine(s.src[k.src], range);
}

export function Src({ e, className = "" }: { e: Est | Est2; className?: string }) {
  const lang = useLang();
  return <span className={`num block text-caption text-text-2 ${className}`}>{srcText(e, lang)}</span>;
}

/** One source for several numbers, as a share: "recipe · rough range ±10%". */
export function SrcPct({ src, className = "" }: { src: SourceKey; className?: string }) {
  const s = t(trust, useLang());
  return <span className={`block text-caption text-text-2 ${className}`}>{s.srcLine(s.src[src], s.rangePct(Math.round(RANGE[src] * 100)))}</span>;
}
