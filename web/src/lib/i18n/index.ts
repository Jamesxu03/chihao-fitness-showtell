/**
 * Two languages: English and Chinese. Strings live in dictionaries, one per area, with the
 * same keys in both languages (the type system checks this). A value is either a string or a
 * function that builds one, for sentences with numbers or names in them.
 *
 *   const s = dict({ en: { left: (n: number) => `${n} kcal left` }, zh: { left: (n) => `还剩 ${n} 大卡` } });
 *   t(s, lang).left(420)
 *
 * The language comes from the `lang` cookie (see ./server.ts and components/I18n.tsx).
 * English is the default; the switch in the demo bar and in settings keeps Chinese available.
 * Safe to import from both server and client code.
 */
export type Lang = "en" | "zh";
export const LANGS: readonly Lang[] = ["en", "zh"];
export const LANG_COOKIE = "lang";
/** A year: the choice should survive the demo's short sessions. */
export const LANG_MAX_AGE = 60 * 60 * 24 * 365;

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "zh";
}

export type Dict<T> = { en: T; zh: T };

/** Declare a dictionary. The English half sets the shape; the Chinese half must match it. */
export function dict<T>(d: { en: T; zh: NoInfer<T> }): Dict<T> {
  return d;
}

/** One language's half of a dictionary. */
export function t<T>(d: Dict<T>, lang: Lang): T {
  return d[lang];
}

/** For a single string that doesn't deserve a dictionary entry. */
export function pick<T>(lang: Lang, en: T, zh: T): T {
  return lang === "en" ? en : zh;
}

/** `<html lang>` value. */
export const htmlLang = (lang: Lang) => (lang === "en" ? "en" : "zh-CN");

/** Any Chinese character (Han script) or Chinese full-width punctuation. Used by the English tests. */
export const CHINESE = /[\p{Script=Han}　-〿！-／：-＠]/u;
