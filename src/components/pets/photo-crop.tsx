"use client";

import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { clampCrop, cropRect, MAX_ZOOM, startCrop, type Crop, type Size } from "@/lib/crop";
import { cropToSquare } from "@/lib/image-upload";

/**
 * Crop a pet photo to a square before it is uploaded: drag to move, pinch or
 * use the slider to zoom. The circle shows the profile picture; the share card
 * uses the whole square. `file` null = closed.
 */
export default function PhotoCrop({ file, onCancel, onDone }: { file: File | null; onCancel: () => void; onDone: (cropped: File) => void }) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [size, setSize] = useState<Size | null>(null);
  const [crop, setCrop] = useState<Crop>({ cx: 0, cy: 0, zoom: 1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    setUrl(u);
    setSize(null);
    setBusy(false);
    setError(false);
    pointers.current.clear();
    return () => {
      setUrl("");
      URL.revokeObjectURL(u);
    };
  }, [file]);

  const change = (f: (c: Crop) => Crop) => size && setCrop((c) => clampCrop(f(c), size));

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const all = pointers.current;
    const last = all.get(e.pointerId);
    if (!last || !size) return;
    const now = { x: e.clientX, y: e.clientY };
    const frame = e.currentTarget.clientWidth;
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1];
    all.set(e.pointerId, now);
    // with two fingers each one carries half of the movement
    const share = other ? 0.5 : 1;
    const gap = (p: { x: number; y: number }) => (other ? Math.max(1, Math.hypot(p.x - other.x, p.y - other.y)) : 1);
    const ratio = gap(now) / gap(last);
    change((c) => {
      const perPx = cropRect(c, size).side / frame;
      return { zoom: c.zoom * ratio, cx: c.cx - (now.x - last.x) * share * perPx, cy: c.cy - (now.y - last.y) * share * perPx };
    });
  };
  const release = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || !size) return;
    e.preventDefault();
    change((c) => {
      const d = cropRect(c, size).side * 0.05;
      return { ...c, cx: c.cx + step[0] * d, cy: c.cy + step[1] * d };
    });
  };

  const done = async () => {
    if (!file || !size || !imgRef.current) return;
    setBusy(true);
    setError(false);
    const out = await cropToSquare(imgRef.current, cropRect(crop, size), file.name);
    setBusy(false);
    if (out) onDone(out);
    else setError(true);
  };

  const rect = size && cropRect(crop, size);

  return (
    <BottomSheet
      open={!!file}
      onClose={onCancel}
      title={t("crop.title")}
      labelledBy="photo-crop-title"
      desktop="modal"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onCancel} className="h-12 rounded-full bg-sand text-[15px] font-bold text-ink">
            {t("co.cancel")}
          </button>
          <button type="button" onClick={done} disabled={!size || busy} className="h-12 rounded-full bg-coral text-[15px] font-bold text-white disabled:opacity-50">
            {t("crop.use")}
          </button>
        </div>
      }
    >
      <p className="mb-3 text-center text-[13px] text-ink-2">{t("crop.hint")}</p>
      <div
        role="group"
        aria-label={t("crop.hint")}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          if (pointers.current.size < 2) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        className="relative mx-auto aspect-square w-full max-w-[min(320px,45vh)] cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-sand outline-none focus-visible:ring-4 focus-visible:ring-coral/30 active:cursor-grabbing"
      >
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={imgRef}
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const s = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight };
              setSize(s);
              setCrop(startCrop(s));
            }}
            className="pointer-events-none absolute max-w-none"
            style={
              rect && size
                ? { width: `${(size.w / rect.side) * 100}%`, height: `${(size.h / rect.side) * 100}%`, left: `${(-rect.x / rect.side) * 100}%`, top: `${(-rect.y / rect.side) * 100}%` }
                : { opacity: 0 }
            }
          />
        )}
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full border-2 border-white shadow-[0_0_0_999px_rgba(31,26,24,.45)]" />
      </div>
      <div className="mx-auto mt-4 flex max-w-[320px] items-center gap-3 text-ink-2">
        <ZoomOut className="size-5 shrink-0" aria-hidden />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          disabled={!size}
          aria-label={t("crop.zoom")}
          onChange={(e) => {
            const zoom = Number(e.target.value);
            change((c) => ({ ...c, zoom }));
          }}
          className="h-11 w-full accent-coral"
        />
        <ZoomIn className="size-5 shrink-0" aria-hidden />
      </div>
      {error && (
        <p role="alert" className="text-center text-[13px] font-semibold text-coral-dark">
          {t("pets.photoReadErr")}
        </p>
      )}
    </BottomSheet>
  );
}
