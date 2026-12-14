import "server-only";
import { cookies } from "next/headers";
import { demoMode } from "../demo/mode";
import { isLang, LANG_COOKIE, type Lang } from ".";

/** With no cookie: English in the public demo, Chinese for the original household. */
export function defaultLang(): Lang {
  return demoMode() ? "en" : "zh";
}

/**
 * The visitor's language, from the `lang` cookie. Outside a request (the reminder cron,
 * tests) there is no cookie, so this falls back to the default.
 */
export async function getLang(): Promise<Lang> {
  try {
    const v = (await cookies()).get(LANG_COOKIE)?.value;
    if (isLang(v)) return v;
  } catch {
    // Not inside a request.
  }
  return defaultLang();
}
