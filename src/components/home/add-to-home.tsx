"use client";

import { useEffect, useState } from "react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/**
 * "Add to home screen" row on the logged-in home (design `a2hs`, review BO P0-1).
 * Chrome / Android: "Add" opens the browser's own install pop-up.
 * iPhone (and browsers without that pop-up): a sheet with the 3 Safari steps.
 * Hidden once Pawship runs from the home screen or the pawrent marked it done.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DONE_KEY = "pw_a2hs";

// The install event can fire before this row mounts: catch it as soon as the module loads.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    try {
      localStorage.setItem(DONE_KEY, "done");
    } catch {}
    deferred = null;
    listeners.forEach((f) => f());
  });
}

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isMobile() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac: tell it apart by touch
  return /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export default function AddToHome() {
  const t = useT();
  // render nothing until mounted: whether to show depends on the browser
  const [show, setShow] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      let marked = false;
      try {
        marked = localStorage.getItem(DONE_KEY) === "done";
      } catch {}
      setCanPrompt(!!deferred);
      setShow(!marked && !isStandalone() && (!!deferred || isMobile()));
    };
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const finish = () => {
    try {
      localStorage.setItem(DONE_KEY, "done");
    } catch {}
    setOpen(false);
    setDone(true);
    // show the ✓ for a moment, then the row folds away (as in the design)
    setTimeout(() => setGone(true), 1200);
  };

  const add = async () => {
    if (deferred) {
      const e = deferred;
      deferred = null;
      setCanPrompt(false);
      await e.prompt();
      const { outcome } = await e.userChoice.catch(() => ({ outcome: "dismissed" as const }));
      if (outcome === "accepted") finish();
      return;
    }
    setOpen(true);
  };

  if ((!show && !done) || gone) return null;

  return (
    <>
      <div className="mt-3 flex items-center gap-3 rounded-[20px] border border-line bg-white px-3.5 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-blush text-lg" aria-hidden>
          📲
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[13px] text-ink">{t("a2hs.title")}</b>
          <small className="block truncate text-[11px] text-ink-3">{t("a2hs.sub")}</small>
        </span>
        <button
          type="button"
          onClick={add}
          disabled={done}
          data-can-prompt={canPrompt || undefined}
          className={cn(
            "inline-flex h-9 min-w-[78px] shrink-0 items-center justify-center rounded-full px-4 text-[13px] font-bold",
            done ? "bg-[#D7F0E3] text-[#2F7A57]" : "bg-coral text-white",
          )}
        >
          {done ? "✓" : t("a2hs.add")}
        </button>
      </div>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("a2hs.sheetTitle")}
        desktop="modal"
        labelledBy="a2hs-title"
        footer={
          <button type="button" onClick={finish} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-bold text-white">
            {t("a2hs.done")}
          </button>
        }
      >
        <p className="-mt-1 mb-2 text-[13px] text-ink-3">{t("a2hs.sheetSub")}</p>
        <ol className="text-[13.5px] text-ink">
          <Step n={1}>
            {t("a2hs.tap")} <b>{t("a2hs.share")}</b> <Key>⬆︎</Key> {t("a2hs.shareWhere")}
          </Step>
          <Step n={2}>
            {t("a2hs.choose")} <b>{t("a2hs.addToHome")}</b> <Key>＋</Key>
          </Step>
          <Step n={3}>
            {t("a2hs.tap")}{" "}
            <span>
              <b>{t("a2hs.add")}</b>.
            </span>{" "}
            {t("a2hs.sits")}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="ml-auto size-10 shrink-0 rounded-[10px] border border-line" />
          </Step>
        </ol>
        <p className="mt-3 text-[13px] text-ink-3">
          🤖 {t("a2hs.android")} <b className="text-ink">{t("a2hs.install")}</b>
        </p>
      </BottomSheet>
    </>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-2.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-coral text-[13px] font-extrabold text-white">{n}</span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">{children}</span>
    </li>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return <span className="inline-grid size-6 place-items-center rounded-md border border-line bg-white text-xs">{children}</span>;
}
