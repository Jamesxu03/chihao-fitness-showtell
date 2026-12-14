/**
 * DEMO_MODE turns this deployment into the public demo: /demo signs a visitor in as a
 * made-up person with no password, and "Reset demo" restores the starting data.
 * It must only ever point at a database of its own (see seed.ts for the guard).
 */
export function demoMode(): boolean {
  const v = process.env.DEMO_MODE?.trim().toLowerCase();
  return v === "1" || v === "true" || v === "on";
}

/** Demo sessions are short: a reviewer's visit, not a phone that stays signed in. */
export const DEMO_SESSION_DAYS = 2;
