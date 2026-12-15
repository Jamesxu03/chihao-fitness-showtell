/**
 * A straight line through weigh-ins (least squares). One function gives the weekly rate that
 * the weekly check-in rule acts on, the rate and weeks-to-goal shown on Today, and the line
 * drawn on the weight chart, so the three can never disagree. No server imports: the chart
 * calls it in the browser.
 */
export type WeighIn = { day: string; kg: number };

/** The rule looks at the weigh-ins of this many days. */
export const FIT_DAYS = 21;

/** Needs at least 6 weigh-ins over at least 10 days; otherwise null. `from` and `to` are the line's two ends. */
export function lineFit(ws: WeighIn[]): { rate: number; from: WeighIn; to: WeighIn; n: number } | null {
  if (ws.length < 6) return null;
  const t0 = Date.parse(ws[0].day);
  const xs = ws.map((w) => (Date.parse(w.day) - t0) / 86400_000);
  if (xs.at(-1)! - xs[0] < 10) return null;
  const mx = xs.reduce((a, x) => a + x, 0) / xs.length;
  const my = ws.reduce((a, w) => a + w.kg, 0) / ws.length;
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (ws[i].kg - my), 0);
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slope = sxy / sxx;
  const at = (x: number) => my + slope * (x - mx);
  return { rate: slope * 7, from: { day: ws[0].day, kg: at(xs[0]) }, to: { day: ws.at(-1)!.day, kg: at(xs.at(-1)!) }, n: ws.length };
}

/**
 * kg a week from a straight line through the raw weigh-ins. Not the smoothed trend: that lags
 * by a week or more, and a rule acting on it would chase old news.
 */
export const lineRate = (ws: WeighIn[]): number | null => lineFit(ws)?.rate ?? null;
