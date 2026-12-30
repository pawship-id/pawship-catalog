/**
 * Browser only: make a photo uploadable before sending it (LL-046, kontrak
 * Buloo: JPG/PNG/WebP ≤ 8 MB, HEIC refused). The picture is drawn on a canvas
 * and saved as JPG, at most `maxSide` px. This also converts HEIC where the
 * browser can read it (Safari / iPhone) and drops EXIF data such as location.
 * No extra library.
 *
 * Returns null when the browser cannot read the file (e.g. HEIC on Chrome on
 * Windows); the caller then asks for a JPG/PNG.
 */
export async function prepareUploadPhoto(file: File, maxSide = 1200, quality = 0.8): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // transparent PNG → white, not black, in a JPG
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) return null;
    const base = (file.name || "photo").replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Browser only: the chosen square of a loaded photo as a JPG, at most `maxSide` px. Null when the canvas fails. */
export async function cropToSquare(img: HTMLImageElement, rect: { x: number; y: number; side: number }, name: string, maxSide = 1200, quality = 0.85): Promise<File | null> {
  const out = Math.max(1, Math.round(Math.min(maxSide, rect.side)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  try {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, rect.x, rect.y, rect.side, rect.side, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    return blob && new File([blob], name, { type: "image/jpeg" });
  } catch {
    return null;
  }
}
