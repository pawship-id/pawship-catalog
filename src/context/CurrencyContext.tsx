"use client";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { TCurrency } from "@/lib/types/product";
import { PREF_MAX_AGE, REGION_COOKIE, countryForTimeZone, encodeRegion, regionForCountry, type Market, type Region } from "@/lib/region";

/**
 * Region + currency (LL-001, LL-020).
 *
 * The visitor's country comes from the host's geo header (Vercel) via the
 * `pw_region` cookie set in middleware. When there is no header (localhost,
 * other hosts) the browser's time zone decides — no location prompt and no
 * third-party call. Choices made in the location sheet always win.
 *
 * Logged-in resellers always see their reseller category's currency.
 */
type CurrencyContextType = {
  currency: TCurrency;
  setCurrency: (c: TCurrency) => void;
  loading: boolean;
  format: (amount: number) => string;
  /** ISO country code of the visitor, e.g. "ID", "HK". */
  userCountry: string;
  market: Market;
  region: Region;
  setRegion: (r: Pick<Region, "market" | "currency">) => void;
  /** Set when a logged-in reseller's currency comes from their category. */
  lockedCurrency: TCurrency | null;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const ALLOWED: TCurrency[] = ["IDR", "SGD", "USD", "HKD"];

export const CurrencyProvider: React.FC<{ initialRegion: Region; children: React.ReactNode }> = ({ initialRegion, children }) => {
  const [region, setRegionState] = useState<Region>(initialRegion);
  const [lockedCurrency, setLockedCurrency] = useState<TCurrency | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: session, status } = useSession();
  const router = useRouter();

  const writeCookie = (r: Region) => {
    document.cookie = `${REGION_COOKIE}=${encodeRegion(r)}; path=/; max-age=${PREF_MAX_AGE}; samesite=lax`;
  };

  // No geo header → refine the guess from the device time zone, once.
  useEffect(() => {
    if (initialRegion.source !== "f") return;
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {}
    const country = countryForTimeZone(tz);
    const next: Region = country ? regionForCountry(country, "b") : { ...initialRegion, source: "b" };
    writeCookie(next);
    setRegionState(next);
    // server-rendered parts (Indonesia vs International landing) follow the cookie
    if (country && (next.market !== initialRegion.market || next.currency !== initialRegion.currency)) router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Review BO 19 Des (P1-3): the cookie used to be written inside the state
  // updater, which React runs on the next render, i.e. after the caller's
  // router.refresh(). The server then rendered the old market ("Prices in S$")
  // until a manual reload. Write it synchronously, then update state.
  const regionRef = useRef(region);
  regionRef.current = region;
  const setRegion = useCallback(
    (r: Pick<Region, "market" | "currency">) => {
      const next: Region = { ...regionRef.current, market: r.market, currency: r.currency, source: "m" };
      writeCookie(next);
      regionRef.current = next;
      setRegionState(next);
    },
    [],
  );

  const setCurrency = useCallback(
    (c: TCurrency) => setRegion({ market: c === "IDR" ? "ID" : "INTL", currency: c }),
    [setRegion],
  );

  useEffect(() => {
    if (status === "loading") return;
    let cancelled = false;
    (async () => {
      if (status === "authenticated" && session?.user?.role === "reseller") {
        try {
          const response = await fetch("/api/public/profile");
          if (response.ok) {
            const { data } = await response.json();
            const c = data?.resellerCategory?.currency?.toUpperCase();
            if (!cancelled && ALLOWED.includes(c)) setLockedCurrency(c as TCurrency);
          }
        } catch (err) {
          console.error("Failed to fetch reseller currency:", err);
        }
      } else if (!cancelled) {
        setLockedCurrency(null);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.role]);

  const currency = lockedCurrency || region.currency;

  const format = (amount: number) => {
    const locale = currency === "IDR" ? "id-ID" : currency === "SGD" ? "en-SG" : currency === "HKD" ? "zh-HK" : "en-US";
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
  };

  return (
    <CurrencyContext.Provider
      value={{ currency, setCurrency, loading, format, userCountry: region.country, market: region.market, region, setRegion, lockedCurrency }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
};
