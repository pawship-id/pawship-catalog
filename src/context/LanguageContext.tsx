"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { LANG_COOKIE, PREF_MAX_AGE } from "@/lib/region";
import { translate, type Lang, type MessageKey } from "@/lib/i18n/messages";

type LanguageContextType = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/** Language (LL-003): starts from the server's choice so the first render matches. */
export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=${PREF_MAX_AGE}; samesite=lax`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Not chosen yet (no cookie): follow the server's default, which changes
  // when the browser corrects the visitor's country.
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${LANG_COOKIE}=`))) setLangState(initialLang);
  }, [initialLang]);

  const t = useCallback((key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
};

export const useT = () => useLanguage().t;
