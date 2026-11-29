"use client";

import { SessionProvider } from "next-auth/react";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { FavoritesProvider } from "@/context/FavoritesContext";
import { CartUIProvider } from "@/context/CartUIContext";
import React from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <CurrencyProvider>
        <FavoritesProvider>
          <CartUIProvider>{children}</CartUIProvider>
        </FavoritesProvider>
      </CurrencyProvider>
    </SessionProvider>
  );
}
