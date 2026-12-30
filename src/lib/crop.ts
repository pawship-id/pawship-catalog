/**
 * Square crop, in pixels of the photo itself: the centre of the square and how
 * far it is zoomed in (1 = the biggest square that fits). It does not depend on
 * how large the crop window is on screen.
 */
export type Crop = { cx: number; cy: number; zoom: number };
export type Size = { w: number; h: number };

export const MAX_ZOOM = 4;
export const cropSide = (img: Size, zoom: number) => Math.min(img.w, img.h) / zoom;

const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep the square inside the photo, so there is never an empty edge. */
export function clampCrop(c: Crop, img: Size): Crop {
  const zoom = between(c.zoom, 1, MAX_ZOOM);
  const half = cropSide(img, zoom) / 2;
  return { zoom, cx: between(c.cx, half, img.w - half), cy: between(c.cy, half, img.h - half) };
}

export const startCrop = (img: Size): Crop => ({ cx: img.w / 2, cy: img.h / 2, zoom: 1 });

/** The part of the photo to keep, for canvas drawImage. */
export function cropRect(c: Crop, img: Size) {
  const side = cropSide(img, c.zoom);
  return { x: c.cx - side / 2, y: c.cy - side / 2, side };
}
