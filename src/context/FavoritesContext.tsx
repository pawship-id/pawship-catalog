"use client";
import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";

/**
 * Wishlist for everyone (UI-001): signed-in shoppers use /api/favorites,
 * guests keep their hearts in localStorage. On sign-in the guest list is
 * merged into the account and cleared.
 */

interface FavoritesContextType {
  favorites: Set<string>;
  toggleFavorite: (productId: string) => Promise<boolean>;
  isFavorite: (productId: string) => boolean;
  refreshFavorites: () => Promise<void>;
  isGuest: boolean;
  /** false until the list for the current visitor (guest or account) is loaded */
  ready: boolean;
}

const GUEST_KEY = "guestFavorites";

const readGuest = (): string[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
};

const writeGuest = (ids: string[]) => {
  localStorage.setItem(GUEST_KEY, JSON.stringify(ids));
};

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const { data: session, status } = useSession();
  const merging = useRef(false);
  const userId = session?.user?.id;

  const fetchServerFavorites = async (): Promise<Set<string>> => {
    const response = await fetch("/api/favorites");
    const data = await response.json();
    if (!data.success) return new Set();
    return new Set<string>(
      data.data.map((fav: any) => {
        const id = fav.productId?._id || fav.productId;
        return typeof id === "string" ? id : String(id);
      }),
    );
  };

  const fetchFavorites = async () => {
    if (status === "loading") return;

    if (!userId) {
      setFavorites(new Set(readGuest()));
      setReady(true);
      return;
    }

    try {
      let ids = await fetchServerFavorites();

      // merge hearts the shopper set while browsing as a guest
      const guest = readGuest().filter((id) => !ids.has(id));
      if (guest.length && !merging.current) {
        merging.current = true;
        await Promise.all(
          guest.map((productId) =>
            fetch("/api/favorites", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId }),
            }).catch(() => null),
          ),
        );
        writeGuest([]);
        ids = await fetchServerFavorites();
        merging.current = false;
      } else if (!guest.length) {
        writeGuest([]);
      }

      setFavorites(ids);
    } catch (error) {
      console.error("Error fetching favorites:", error);
    } finally {
      setReady(true);
    }
  };

  useEffect(() => {
    // a new visitor state (session check, log in, log out): not ready until loaded
    setReady(false);
    fetchFavorites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, status]);

  const toggleFavorite = async (productId: string): Promise<boolean> => {
    if (!userId) {
      const ids = new Set(readGuest());
      const nowFavorite = !ids.has(productId);
      if (nowFavorite) ids.add(productId);
      else ids.delete(productId);
      writeGuest([...ids]);
      setFavorites(new Set(ids));
      return nowFavorite;
    }

    try {
      const response = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });

      const data = await response.json();

      if (data.success) {
        setFavorites((prev) => {
          const next = new Set(prev);
          if (data.isFavorite) next.add(productId);
          else next.delete(productId);
          return next;
        });
        return data.isFavorite;
      }
      return false;
    } catch (error) {
      console.error("Error toggling favorite:", error);
      return false;
    }
  };

  const isFavorite = (productId: string): boolean => favorites.has(productId);

  const refreshFavorites = async () => {
    await fetchFavorites();
  };

  return (
    <FavoritesContext.Provider
      value={{ favorites, toggleFavorite, isFavorite, refreshFavorites, isGuest: !userId, ready }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (context === undefined) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
}
