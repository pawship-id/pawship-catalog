"use client";

import { SessionProvider } from "next-auth/react";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { FavoritesProvider } from "@/context/FavoritesContext";
import { CartUIProvider } from "@/context/CartUIContext";
import { LanguageProvider } from "@/context/LanguageContext";
import type { Region } from "@/lib/region";
import type { Lang } from "@/lib/i18n/messages";
import React from "react";

export function Providers({ region, lang, children }: { region: Region; lang: Lang; children: React.ReactNode }) {
  return (
    <SessionProvider>
      <LanguageProvider initialLang={lang}>
        <CurrencyProvider initialRegion={region}>
          <FavoritesProvider>
            <CartUIProvider>{children}</CartUIProvider>
          </FavoritesProvider>
        </CurrencyProvider>
      </LanguageProvider>
    </SessionProvider>
  );
}
