// Run: npm run test:unit — square crop of a pet photo before upload.
import { test } from "node:test";
import assert from "node:assert/strict";
import { clampCrop, cropRect, startCrop, MAX_ZOOM } from "../../src/lib/crop.ts";

const img = { w: 1000, h: 600 };

test("crop: starts as the biggest centred square", () => {
  assert.deepEqual(cropRect(startCrop(img), img), { x: 200, y: 0, side: 600 });
});

test("crop: never leaves the photo, whatever the drag or zoom", () => {
  for (const c of [{ cx: -500, cy: 9999, zoom: 1 }, { cx: 9999, cy: -1, zoom: 2.5 }, { cx: 0, cy: 0, zoom: 99 }, { cx: 500, cy: 300, zoom: 0.1 }]) {
    const k = clampCrop(c, img);
    const r = cropRect(k, img);
    assert.ok(k.zoom >= 1 && k.zoom <= MAX_ZOOM);
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.side <= img.w + 1e-9 && r.y + r.side <= img.h + 1e-9, JSON.stringify(r));
  }
});

test("crop: zoom keeps the centre", () => {
  const r = cropRect(clampCrop({ ...startCrop(img), zoom: 2 }, img), img);
  assert.deepEqual(r, { x: 350, y: 150, side: 300 });
});
