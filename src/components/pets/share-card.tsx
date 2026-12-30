"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Copy } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { ageText, tagLabel, toPublicPet, type PetView } from "@/lib/pets";
import { cldUrl } from "@/lib/helpers/storefront";
import { FIRST_GROOM_PROMO } from "@/lib/data/services";

const W = 1080;
const H = 1920;
const CORAL = "#D9655F";
const CORAL_D = "#B84A45";
const CREAM = "#FFF8F4";
const INK = "#1F1A1A";

/**
 * Share card (design `card` / `ig`, review BO 19 Des P0-1): a 9:16 Instagram
 * Story image drawn on a canvas, plus WhatsApp / Save and the pet's personal
 * link pawship.id/<slug>.
 *
 * Privacy: only public fields (toPublicPet: name, photo, breed, sex, size,
 * tags, birth year) are drawn. Never health, food or address.
 * Grooms / streak / stamps / points come from Buloo later; until then the card
 * shows what Pawship knows (size, tags, since when).
 */
export default function ShareCard({ pet }: { pet: PetView }) {
  const { t, lang } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [slug, setSlug] = useState(pet.slug || "");
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const pub = toPublicPet(pet);

  // read the real host after mount so the server and browser render the same text first
  const [origin, setOrigin] = useState("https://pawship.id");
  useEffect(() => setOrigin(window.location.origin), []);
  const host = origin.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const link = slug ? `${origin}/${slug}` : "";
  const shortLink = slug ? `${host}/${slug}` : "";

  // make the public link once
  useEffect(() => {
    if (slug) return;
    fetch(`/api/public/pets/${pet._id}/share`, { method: "POST" })
      .then((r) => r.json())
      .then((b) => b?.success && setSlug(b.data.slug))
      .catch(() => {});
  }, [pet._id, slug]);

  const draw = useCallback(async () => {
    const c = canvasRef.current;
    if (!c || !slug) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    // the site's display font, as loaded by next/font
    const probe = document.createElement("span");
    probe.className = "font-display";
    document.body.appendChild(probe);
    const display = getComputedStyle(probe).fontFamily || "sans-serif";
    probe.remove();
    await document.fonts?.ready;

    // background
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, CORAL);
    g.addColorStop(1, CORAL_D);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.12;
    ctx.font = "120px serif";
    ctx.textAlign = "center";
    [[140, 260], [930, 420], [180, 1500], [900, 1640], [540, 120]].forEach(([x, y]) => ctx.fillText("🐾", x, y));
    ctx.globalAlpha = 1;

    // eyebrow
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.font = `800 40px ${display}`;
    ctx.fillText(t("share.card.eyebrow"), W / 2, 210);

    // photo
    const size = 700;
    const px = (W - size) / 2;
    const py = 270;
    ctx.save();
    roundRect(ctx, px, py, size, size, 80);
    ctx.clip();
    ctx.fillStyle = "#F8DCD9";
    ctx.fillRect(px, py, size, size);
    const img = pub.photo?.url ? await loadImage(cardPhoto(pub.photo.url)) : null;
    if (img) {
      // photos from before the crop step may not be square: cut the middle, don't stretch
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, px, py, size, size);
    } else {
      ctx.font = "360px serif";
      ctx.textBaseline = "middle";
      ctx.fillText(pet.species === "cat" ? "🐱" : "🐶", W / 2, py + size / 2 + 20);
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 14;
    roundRect(ctx, px, py, size, size, 80);
    ctx.stroke();

    // name + line
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${pet.name.length > 10 ? 120 : 150}px ${display}`;
    ctx.fillText(pet.name, W / 2, 1150, W - 120);
    const line = [pub.breed, ageText(pet.birthDate, lang)].filter(Boolean).join(" · ");
    if (line) {
      ctx.font = `600 46px ${display}`;
      ctx.fillStyle = "rgba(255,255,255,.92)";
      ctx.fillText(line, W / 2, 1225, W - 120);
    }

    // tags
    const tags = [...(pub.personality || []), ...(pub.loves || [])].slice(0, 3).map((x) => tagLabel(x, lang));
    ctx.font = `700 38px ${display}`;
    const widths = tags.map((x) => ctx.measureText(x).width + 56);
    let tx = (W - (widths.reduce((a, b) => a + b, 0) + (tags.length - 1) * 16)) / 2;
    tags.forEach((tag, i) => {
      ctx.fillStyle = "rgba(255,255,255,.2)";
      roundRect(ctx, tx, 1280, widths[i], 76, 38);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      ctx.fillText(tag, tx + 28, 1331);
      ctx.textAlign = "center";
      tx += widths[i] + 16;
    });

    // stats tiles (Pawship data only for now)
    const since = pub.since ? new Date(pub.since).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { month: "short", year: "numeric" }) : "";
    const stats = [
      pub.size ? [`👗 ${pub.size}`, t("share.card.size")] : null,
      since ? [`🐾 ${since}`, t("share.card.since")] : null,
    ].filter(Boolean) as [string, string][];
    const tw = 400;
    let sx = (W - (stats.length * tw + (stats.length - 1) * 24)) / 2;
    stats.forEach(([big, small]) => {
      ctx.fillStyle = CREAM;
      roundRect(ctx, sx, 1410, tw, 170, 36);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = `800 54px ${display}`;
      ctx.fillText(big, sx + tw / 2, 1488, tw - 40);
      ctx.fillStyle = "#7A6E6B";
      ctx.font = `600 32px ${display}`;
      ctx.fillText(small, sx + tw / 2, 1540, tw - 40);
      sx += tw + 24;
    });

    // link sticker (bottom 12% stays clear for Instagram's reply bar)
    // a long address (staging) gets smaller letters, and is cut in the middle only when that is not enough
    const maxText = W - 120 - 80;
    let label = `🔗 ${shortLink.toUpperCase()}`;
    let fs = 40;
    const fit = () => {
      ctx.font = `800 ${fs}px ${display}`;
      return ctx.measureText(label).width;
    };
    while (fit() > maxText && fs > 26) fs -= 2;
    for (let keep = host.length - 1; fit() > maxText && keep > 6; keep--) label = `🔗 ${host.slice(0, keep).toUpperCase()}…/${slug.toUpperCase()}`;
    const lw = Math.min(fit(), maxText) + 80;
    ctx.fillStyle = "#fff";
    roundRect(ctx, (W - lw) / 2, 1620, lw, 90, 45);
    ctx.fill();
    ctx.fillStyle = CORAL_D;
    ctx.fillText(label, W / 2, 1665 + fs * 0.35, maxText);
    setReady(true);
  }, [slug, pet, pub, lang, t, shortLink]);

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, lang, host]);

  const toFile = () =>
    new Promise<File | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b ? new File([b], `${slug || "pawship"}-pawship.png`, { type: "image/png" }) : null), "image/png") ?? resolve(null),
    );

  const save = async () => {
    const f = await toFile();
    if (!f) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const shareStory = async () => {
    const f = await toFile();
    if (f && typeof navigator !== "undefined" && navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f], text: link });
        return;
      } catch {
        return; // cancelled
      }
    }
    save(); // desktop / unsupported: download, then post it from the phone
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setNote(t("share.copied"));
      setTimeout(() => setNote(""), 2000);
    } catch {}
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(t("share.waText", { name: pet.name, link }))}`;

  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pb-10 pt-3">
      <Link href={`/pets/${pet._id}`} className="-ml-1 mb-2 inline-flex h-11 items-center gap-1 px-1 text-sm font-bold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" strokeWidth={2.4} aria-hidden />
        {pet.name}
      </Link>
      <h1 className="mb-3 font-display text-[26px] font-extrabold tracking-[-.01em] text-ink">{t("share.title", { name: pet.name })}</h1>

      <div className="relative mx-auto aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-[28px] bg-blush shadow-[0_18px_40px_-18px_rgba(60,30,25,.45)]">
        <canvas ref={canvasRef} width={W} height={H} className="size-full" aria-label={t("share.title", { name: pet.name })} />
        {!ready && <p className="absolute inset-0 grid place-items-center text-sm font-bold text-ink-2">{t("share.making")}</p>}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button type="button" disabled={!ready} onClick={shareStory} className="h-12 rounded-full bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-[13px] font-extrabold text-white disabled:opacity-50">
          {t("share.ig")}
        </button>
        <a href={slug ? waHref : undefined} target="_blank" rel="noopener" aria-disabled={!slug} className="grid h-12 place-items-center rounded-full bg-[#25D366] text-[13px] font-extrabold text-white aria-disabled:opacity-50">
          {t("share.wa")}
        </a>
        <button type="button" disabled={!ready} onClick={save} className="h-12 rounded-full bg-sand text-[13px] font-extrabold text-ink disabled:opacity-50">
          {t("share.save")}
        </button>
      </div>

      {slug && (
        <button type="button" onClick={copy} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-ink shadow-[inset_0_0_0_1px_var(--color-line)]">
          <Copy className="size-4" aria-hidden /> {note || shortLink}
        </button>
      )}
      {FIRST_GROOM_PROMO && <p className="mt-3 rounded-2xl bg-cream px-3 py-2.5 text-[13px] font-semibold text-ink-2">{t("share.ref")}</p>}
      <p className="mt-2 text-xs text-ink-3">🔒 {t("share.privacy")}</p>
      {!!pet.share?.views && <p className="mt-1 text-xs text-ink-3">{t("share.stats", { v: pet.share.views, s: pet.share.signups || 0 })}</p>}
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Buloo's photo host allows only its own site to read the pixels, so other hosts go through our image route. */
const cardPhoto = (url: string) =>
  url.includes("res.cloudinary.com") ? cldUrl(url, 800, { square: true }) : `/_next/image?url=${encodeURIComponent(url)}&w=828&q=75`;

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // Cloudinary sends CORS headers, so the canvas stays exportable
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
