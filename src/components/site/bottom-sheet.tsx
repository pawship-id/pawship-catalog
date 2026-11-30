"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared sheet (UI-008 / UI-001): bottom sheet with a grab handle on phone and
 * tablet; on desktop it becomes a right drawer ("drawer") or a centred modal
 * ("modal"). 44px close button, Esc / backdrop close, pinned footer.
 * Slides in with steps(4) — the stop-motion feel from UI-013.
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  desktop = "drawer",
  className,
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  desktop?: "drawer" | "modal" | "left";
  className?: string;
  labelledBy?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Portal only after mount: the server renders nothing, so the first client
  // render must render nothing too (avoids a hydration mismatch).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // move focus into the sheet for keyboard users
    const t = setTimeout(() => panelRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const desktopPanel =
    desktop === "modal"
      ? "lg:inset-auto lg:left-1/2 lg:top-1/2 lg:bottom-auto lg:w-[480px] lg:-translate-x-1/2 lg:rounded-3xl lg:max-h-[85vh]"
      : desktop === "left"
        ? "lg:inset-y-0 lg:left-0 lg:right-auto lg:bottom-auto lg:w-[400px] lg:max-h-none lg:h-full lg:rounded-none lg:rounded-r-3xl"
        : "lg:inset-y-0 lg:right-0 lg:left-auto lg:bottom-auto lg:w-[420px] lg:max-h-none lg:h-full lg:rounded-none lg:rounded-l-3xl";

  const closedTransform =
    desktop === "modal"
      ? "translate-y-[105%] lg:translate-y-[-40%] lg:opacity-0"
      : desktop === "left"
        ? "translate-y-[105%] lg:translate-y-0 lg:-translate-x-[105%]"
        : "translate-y-[105%] lg:translate-y-0 lg:translate-x-[105%]";

  const openTransform =
    desktop === "modal" ? "translate-y-0 lg:-translate-y-1/2 lg:opacity-100" : "translate-y-0 lg:translate-x-0";

  return createPortal(
    <div className={cn("fixed inset-0 z-[70]", !open && "pointer-events-none")} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-ink/45 transition-opacity duration-300 ease-[steps(3)]",
          open ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        {...(open ? { "data-sheet-open": "" } : {})}
        className={cn(
          "absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white outline-none",
          "transition-transform duration-300 ease-[steps(4)]",
          desktopPanel,
          open ? openTransform : closedTransform,
          className,
        )}
      >
        <div className="px-4 pt-2.5 lg:px-6 lg:pt-5">
          <div className="mx-auto mb-2.5 h-[5px] w-10 rounded-full bg-[#E3D7D3] lg:hidden" />
          {(title || eyebrow) && (
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                {eyebrow}
                {title && (
                  <h3 id={labelledBy} className="font-display text-xl font-extrabold text-ink">
                    {title}
                  </h3>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-sand text-ink"
              >
                <X className="size-[18px]" strokeWidth={2} />
              </button>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto px-4 lg:px-6">{children}</div>
        {footer && <div className="px-4 pb-6 pt-3 lg:px-6 [padding-bottom:max(1.5rem,env(safe-area-inset-bottom))]">{footer}</div>}
        {!footer && <div className="h-6" />}
      </div>
    </div>,
    document.body,
  );
}
