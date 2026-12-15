"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { htmlLang, LANG_COOKIE, LANG_MAX_AGE, t, type Dict, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

/** The tab title and the home-screen name. English mode never shows Chinese characters. */
const TITLE: Record<Lang, string> = { en: "Eat well, train well", zh: "吃好练好" };
const MANIFEST: Record<Lang, string> = { en: "/manifest.en.webmanifest", zh: "/manifest.webmanifest" };

/** Point the page at this language's manifest and home-screen title (read when the app is installed). */
function setHomeScreenName(lang: Lang) {
  document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.setAttribute("href", MANIFEST[lang]);
  document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", TITLE[lang]);
}

/** Set once in the root layout from the `lang` cookie. */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = htmlLang(lang);
    document.title = TITLE[lang];
    setHomeScreenName(lang);
  }, [lang]);
  return <LangContext value={lang}>{children}</LangContext>;
}

export const useLang = () => useContext(LangContext);

/** This component's strings in the current language. */
export function useT<T>(d: Dict<T>): T {
  return t(d, useLang());
}

/** Save the choice and reload, so server-written text comes back in the new language too. */
export function setLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${LANG_MAX_AGE}; samesite=lax`;
  window.location.reload();
}

/**
 * The language switch. In English mode it reads "Chinese", not 中文: English mode
 * shows no Chinese characters at all (CHALLENGE_GOAL.md, Must 2).
 */
export function LangSwitch({ className = "" }: { className?: string }) {
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const other: Lang = lang === "en" ? "zh" : "en";
  return (
    <button type="button" disabled={busy}
      aria-label={other === "zh" ? "Switch the app to Chinese" : "切换到英文"}
      onClick={() => { setBusy(true); setLang(other); }}
      className={`press h-11 rounded-lg px-2 font-semibold ${className}`}>
      {other === "zh" ? "Chinese" : "English"}
    </button>
  );
}
