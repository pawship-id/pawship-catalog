"use client";

import { useEffect, useRef, useState } from "react";
import { cldUrl } from "@/lib/helpers/storefront";
import { cn } from "@/lib/utils";

/**
 * Stop-motion helpers (UI-013). Everything here stands still under
 * prefers-reduced-motion and while the tab is hidden.
 */

export const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduced(mq.matches);
    set();
    mq.addEventListener?.("change", set);
    return () => mq.removeEventListener?.("change", set);
  }, []);
  return reduced;
};

const rnd = (a: number) => (Math.random() * 2 - 1) * a;

/**
 * Polaroid that flips through photos frame by frame: every ~0.5s a new photo
 * with a small random tilt (±4°) and offset (±3px).
 */
export function FlipPolaroid({
  images,
  width,
  speed = 480,
  className,
  priority,
}: {
  images: string[];
  /** Displayed width in px; the Cloudinary request is 2× this. */
  width: number;
  speed?: number;
  className?: string;
  priority?: boolean;
}) {
  const [k, setK] = useState(0);
  const [tf, setTf] = useState("");
  const reduced = usePrefersReducedMotion();
  const preloaded = useRef(false);
  const src = (i: number) => cldUrl(images[i % images.length], width * 2, { square: false });

  useEffect(() => {
    if (reduced || images.length < 2) return;
    if (!preloaded.current) {
      images.forEach((_, i) => {
        const img = new Image();
        img.src = src(i);
      });
      preloaded.current = true;
    }
    const id = setInterval(() => {
      if (document.hidden) return;
      setK((v) => (v + 1) % images.length);
      setTf(`translate(${rnd(3)}px, ${rnd(3)}px) rotate(${rnd(4)}deg)`);
    }, speed);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, images.length, speed]);

  if (!images.length) return null;

  return (
    <div className={cn("pw-shadow absolute rounded-md bg-white p-[7px] pb-[26px]", className)} style={{ transform: tf }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src(k)}
        alt=""
        loading={priority ? "eager" : "lazy"}
        {...(priority ? { fetchPriority: "high" as const } : {})}
        className="size-full rounded-[3px] bg-[#f3ece9] object-cover"
      />
    </div>
  );
}

/** Five paw prints that walk in, one after another. */
export function PawTrail({ className }: { className?: string }) {
  const steps: [number, number][] = [
    [0, 96],
    [18, 74],
    [30, 50],
    [50, 30],
    [64, 8],
  ];
  return (
    <div aria-hidden className={cn("pointer-events-none absolute size-[120px]", className)}>
      {steps.map(([x, y], i) => (
        <i
          key={i}
          className="pw-paw absolute size-4"
          style={{ left: x, top: y, animationDelay: `${i * 0.4}s`, transform: `rotate(${30 + i * 4}deg)` }}
        >
          <svg viewBox="0 0 24 24" className="size-4 fill-coral opacity-50">
            <ellipse cx="12" cy="16" rx="5" ry="4" />
            <circle cx="6" cy="10" r="2.2" />
            <circle cx="10" cy="6.5" r="2.2" />
            <circle cx="14" cy="6.5" r="2.2" />
            <circle cx="18" cy="10" r="2.2" />
          </svg>
        </i>
      ))}
    </div>
  );
}
