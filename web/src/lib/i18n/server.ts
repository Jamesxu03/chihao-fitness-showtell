import "server-only";
import { cookies } from "next/headers";
import { isLang, LANG_COOKIE, type Lang } from ".";

/**
 * With no cookie the app is in English. Chinese is a choice: the switch in Settings or the
 * demo bar, or DEFAULT_LANG=zh on a deployment whose household reads Chinese (this also
 * sets the language of reminders, which have no cookie).
 */
export function defaultLang(): Lang {
  const v = process.env.DEFAULT_LANG;
  return isLang(v) ? v : "en";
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
