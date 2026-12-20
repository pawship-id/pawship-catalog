"use client";

import { useEffect, useState } from "react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/**
 * Setup card on the logged-in home (design `home` → `.setup`, review BO P0-1):
 *   📲 Add to home screen · Opens like an app        [Add]
 *   🔔 Turn on reminders  · Grooms, pick-ups, vaccines [Turn on]
 * A row turns ✓ once done; the card folds away when both are done.
 *
 * Add: Chrome/Edge/Android open the browser's install pop-up; elsewhere a
 * sheet with the Safari steps. Reminders: asks the browser for permission and
 * shows a sample notification. Sending real reminders needs the push server
 * (later); the permission asked now is what it will use.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const A2HS_KEY = "pw_a2hs";

// The install event can fire before the card mounts: catch it as soon as the module loads.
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
      localStorage.setItem(A2HS_KEY, "done");
    } catch {}
    deferred = null;
    listeners.forEach((f) => f());
  });
}

const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canNotify = () => typeof window !== "undefined" && "Notification" in window;

type RowState = "todo" | "done" | "gone";

export default function SetupCard() {
  const t = useT();
  const [ready, setReady] = useState(false);
  const [a2hs, setA2hs] = useState<RowState>("todo");
  const [notif, setNotif] = useState<RowState>("todo");
  const [blocked, setBlocked] = useState(false);
  const [sheet, setSheet] = useState<null | "a2hs" | "ios-notif">(null);
  const [folded, setFolded] = useState(false);

  // read the browser state after mount (server HTML has no card)
  useEffect(() => {
    const sync = () => {
      let marked = false;
      try {
        marked = localStorage.getItem(A2HS_KEY) === "done";
      } catch {}
      setA2hs(marked || isStandalone() ? "gone" : "todo");
      setNotif(canNotify() && Notification.permission === "granted" ? "gone" : "todo");
      setBlocked(canNotify() && Notification.permission === "denied");
      setReady(true);
    };
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  // both rows done → fold the card away after the ✓ shows (as in the design)
  useEffect(() => {
    if (a2hs !== "todo" && notif !== "todo" && (a2hs === "done" || notif === "done")) {
      const id = setTimeout(() => setFolded(true), 1200);
      return () => clearTimeout(id);
    }
  }, [a2hs, notif]);

  const a2hsDone = () => {
    try {
      localStorage.setItem(A2HS_KEY, "done");
    } catch {}
    setSheet(null);
    setA2hs("done");
  };

  const addToHome = async () => {
    if (deferred) {
      const e = deferred;
      deferred = null;
      await e.prompt();
      const { outcome } = await e.userChoice.catch(() => ({ outcome: "dismissed" as const }));
      if (outcome === "accepted") a2hsDone();
      return;
    }
    setSheet("a2hs");
  };

  const turnOn = async () => {
    // iPhone Safari only allows notifications for apps on the home screen
    if (!canNotify()) {
      setSheet(isIos() ? "ios-notif" : null);
      if (!isIos()) setBlocked(true);
      return;
    }
    const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (perm !== "granted") {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setNotif("done");
    // sample notification (design: the phone pop-up, then a sample push)
    try {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.register("/sw.js") : null;
      const ready = reg ? await navigator.serviceWorker.ready : null;
      const opts = { body: t("notif.sampleBody"), icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" };
      if (ready) await ready.showNotification("Pawship", opts);
      else new Notification("Pawship", opts);
    } catch {}
  };

  if (!ready || folded || (a2hs === "gone" && notif === "gone")) return null;

  return (
    <>
      <div className="mt-3 overflow-hidden rounded-[20px] border border-line bg-white px-3.5">
        {a2hs !== "gone" && (
          <Row icon="📲" title={t("a2hs.title")} sub={t("a2hs.sub")} cta={t("a2hs.add")} done={a2hs === "done"} onClick={addToHome} />
        )}
        {notif !== "gone" && (
          <Row
            icon="🔔"
            title={t("notif.title")}
            sub={blocked ? t("notif.blocked") : t("notif.sub")}
            cta={t("notif.on")}
            done={notif === "done"}
            onClick={turnOn}
            warn={blocked}
          />
        )}
      </div>

      <BottomSheet
        open={sheet !== null}
        onClose={() => setSheet(null)}
        title={t("a2hs.sheetTitle")}
        desktop="modal"
        labelledBy="a2hs-title"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" onClick={a2hsDone} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-bold text-white sm:flex-1">
              {t("a2hs.done")}
            </button>
            {/* close without marking it done: the row stays, so they can come back to it */}
            <button
              type="button"
              onClick={() => setSheet(null)}
              className="inline-flex h-12 w-full items-center justify-center rounded-full border border-line bg-white text-[15px] font-bold text-ink sm:w-auto sm:px-6"
            >
              {t("a2hs.close")}
            </button>
          </div>
        }
      >
        {sheet === "ios-notif" && <p className="-mt-1 mb-3 rounded-2xl bg-blush px-3 py-2.5 text-[13px] font-semibold text-ink">🔔 {t("notif.iosNote")}</p>}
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
        <p className="mt-1.5 text-[13px] text-ink-3">💻 {t("a2hs.desktop")}</p>
      </BottomSheet>
    </>
  );
}

function Row({
  icon,
  title,
  sub,
  cta,
  done,
  warn,
  onClick,
}: {
  icon: string;
  title: string;
  sub: string;
  cta: string;
  done: boolean;
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex min-h-16 items-center gap-3 py-3 [&+&]:border-t [&+&]:border-line">
      <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-blush text-lg" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[13px] text-ink">{title}</b>
        <small className={cn("block text-[11px]", warn ? "text-coral-dark" : "truncate text-ink-3")}>{sub}</small>
      </span>
      <button
        type="button"
        onClick={onClick}
        disabled={done}
        className={cn(
          "inline-flex h-9 min-w-[78px] shrink-0 items-center justify-center rounded-full px-4 text-[13px] font-bold",
          done ? "bg-[#BFE6D3] text-[#2F7A57]" : "bg-coral text-white",
        )}
      >
        {done ? "✓" : cta}
      </button>
    </div>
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
