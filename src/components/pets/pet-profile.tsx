"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Camera, Share2, X } from "lucide-react";
import BottomSheet from "@/components/site/bottom-sheet";
import PetAvatar from "./pet-avatar";
import PhotoCrop from "./photo-crop";
import AllergiesField, { allergyPatch, allergyRows } from "./allergies-field";
import FurField from "./fur-field";
import TimesField from "./times-field";
import WeightReminder from "./weight-reminder";
import { prepareUploadPhoto } from "@/lib/image-upload";
import { useLanguage } from "@/context/LanguageContext";
import {
  MAX_VACCINES,
  TAGS,
  ageText,
  daysUntil,
  decimalText,
  petPatchErrors,
  petSizeChoices,
  profileScore,
  tagLabel,
  type PetFieldErrors,
    type PetView,
  type PetVisits,
} from "@/lib/pets";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

type Tab = "about" | "food" | "health" | "sizes";
/** null = saved; otherwise what to show inside the form (a toast would sit behind the sheet) */
type SaveError = { text: string; fields?: PetFieldErrors } | null;
type Save = (patch: Record<string, unknown>) => Promise<SaveError>;
const TABS: Tab[] = ["about", "food", "health", "sizes"];

const INPUT =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-[15px] outline-none focus:border-coral focus:ring-4 focus:ring-coral/15";
/** iPhone Safari gives date/time inputs their own minimum width, which pushed them over the next column */
const PICKER = `${INPUT} min-w-0 max-w-full appearance-none`;
const LABEL = "mb-1.5 mt-3 block text-sm font-bold text-ink";

/**
 * Pet page (design `pet`, review BO 19 Des P0-1): photo, name, breed · sex ·
 * age · weight · size, personality tags, profile meter, and the tabs
 * About / Food / Health / Sizes. Each tab is edited in a sheet, one topic at a
 * time ("ask one thing at a time", 03-p1-pawrent-experience).
 * Grooms, stamps and membership come from Buloo later and are not shown yet.
 */
export default function PetProfile({ initial }: { initial: PetView }) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [pet, setPet] = useState(initial);
  const [tab, setTab] = useState<Tab>("about");
  const [editing, setEditing] = useState<Tab | "tags" | null>(null);
  const [focusWeight, setFocusWeight] = useState(false);
  const [toast, setToast] = useState("");
  const [uploading, setUploading] = useState(false);
  const [cropping, setCropping] = useState<File | null>(null);
  const cancelCrop = useCallback(() => setCropping(null), []);
  const fileRef = useRef<HTMLInputElement>(null);

  // "Add weight" from the pet card on /pets (?edit=weight) opens the About form
  const editWeight = () => {
    setFocusWeight(true);
    setTab("about");
    setEditing("about");
  };
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit") === "weight") {
      editWeight();
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

    // grooming history from Buloo; "error" = could not be read now
  const [visits, setVisits] = useState<PetVisits | "error" | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/public/pets/${initial._id}/grooms`)
      .then((r) => r.json())
      .then((b) => alive && setVisits(b?.success ? b.data : "error"))
      .catch(() => alive && setVisits("error"));
    return () => {
      alive = false;
    };
  }, [initial._id]);
  const since = [visits && visits !== "error" ? visits.since : undefined, pet.createdAt].filter((d): d is string => !!d).sort()[0];

  const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fmtMonth = (d?: string) => (d ? new Date(d).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { month: "short", year: "numeric" }) : "");

  const flash = (msg: string) => {
    setToast(msg);
    // long explanations (why a pet cannot be removed) need time to read
    window.setTimeout(() => setToast((now) => (now === msg ? "" : now)), Math.max(2200, msg.length * 60));
  };

  const save: Save = async (patch) => {
    const res = await fetch(`/api/public/pets/${pet._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null); // offline: the form stays open with a message
    const body = await res?.json().catch(() => ({}));
    if (!res?.ok || !body?.success) return { text: errText(body), fields: body?.fields };
    setPet(body.data);
    flash(t("pets.saved"));
    router.refresh();
    return null;
  };

  /** a photo was picked: make it readable, then let the owner crop it */
  const pickPhoto = async (picked: File) => {
    // HEIC from iPhones often has an empty type: judge by the name too
    const image = /^image\/(jpeg|png|webp|heic|heif)$/.test(picked.type) || /\.(heic|heif)$/i.test(picked.name);
    if (!image || picked.size > 20 * 1024 * 1024) {
      flash(t("pets.photoErr"));
      return;
    }
    setUploading(true);
    // LL-046: Buloo takes JPG/PNG/WebP only → convert (HEIC) in the browser; still large here, so zooming in stays sharp
    const ready = await prepareUploadPhoto(picked, 2400, 0.92);
    setUploading(false);
    if (!ready) return flash(t("pets.photoReadErr"));
    setCropping(ready);
  };

  const uploadPhoto = async (file: File) => {
    setCropping(null);
    setUploading(true);
    // show the new photo at once; it goes back to the old one when the upload fails
    const before = pet.photo;
    const preview = URL.createObjectURL(file);
    setPet((p) => ({ ...p, photo: { url: preview } }));
    const form = new FormData();
    form.append("photo", file);
    const res = await fetch(`/api/public/pets/${pet._id}/photo`, { method: "POST", body: form }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setUploading(false);
    if (!res?.ok || !body?.success) {
      setPet((p) => ({ ...p, photo: before }));
      URL.revokeObjectURL(preview);
      return flash(t("pets.photoErr"));
    }
    // the preview stays on screen (same picture, no second download); the next page load uses the stored one
    if (!body.data.photo) setPet((p) => ({ ...p, photo: before }));
    router.refresh();
  };

  const remove = async () => {
    // LL-046 §5f: a pet linked to Buloo is only removed from the website account
    if (!window.confirm(t(pet.bulooLinked ? "pets.deleteConfirmBuloo" : "pets.deleteConfirm", { name: pet.name }))) return;
    const res = await fetch(`/api/public/pets/${pet._id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/pets");
      router.refresh();
    } else flash(errText(await res.json().catch(() => ({}))));
  };

  /** API error → message (LL-046: Buloo is the store; its answers are explained, not hidden). */
  const errText = (body: any) => {
    switch (body?.code) {
      case "pet_has_open_booking":
        return t("pets.openBooking", { name: pet.name, bookings: (body.bookings || []).map((b: any) => b.number).filter(Boolean).join(", ") || "-" });
      case "pet_has_active_membership": {
        const cards = (body.memberships || []).map((m: any) => (m.until ? `${m.name} ${t("home.rw.until", { date: fmtDate(m.until) })}` : m.name)).join(", ");
        return t("pets.activeMembership", { name: pet.name, cards: cards || "Membership" });
      }
      case "vaccine_needs_date":
        return t("pets.vaccineNeedsDate", { list: (body.vaccines || []).join(", ") });
      case "invalid_fields":
        return t("pets.checkFields");
      case "validation_failed":
        return body.parts?.length
          ? t("pets.refused", { list: body.parts.map((p: string) => (p === "meds" ? t("pets.meds") : p === "vet" ? t("pets.vet") : t(`pets.f.${p}` as MessageKey))).join(", ") })
          : t("pets.err");
      case "buloo_unavailable":
        return t("pets.errBuloo");
      case "not_linked":
      case "needs_shop":
        return t("pets.notLinked");
      default:
        return t("pets.err");
    }
  };

  const score = profileScore(pet);
  /** "Next: add …" opens the form that has that field */
  const openNext = () => {
    const next = score.next;
    if (next === "photo") return fileRef.current?.click();
    if (next === "weight") return editWeight();
    if (next === "personality") return setEditing("tags");
    const to: Tab = next === "food" ? "food" : next === "health" || next === "vaccines" ? "health" : next === "sizes" ? "sizes" : "about";
    setTab(to);
    setEditing(to);
  };
  const sexLabel = pet.sex ? t(pet.sex === "girl" ? "pets.girl" : "pets.boy").toLowerCase() : "";
  const line = [
    pet.breed,
    sexLabel,
    ageText(pet.birthDate, lang),
    pet.weightKg ? `${decimalText(pet.weightKg, lang)} kg` : "",
    pet.size ? `${t("share.card.size")} ${pet.size}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const tags = [...(pet.personality || []), ...(pet.loves || [])];
  const careful = pet.careful || [];

  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-3">
      <div className="mb-2 flex h-11 items-center justify-between">
        <Link href="/pets" className="-ml-1 inline-flex h-11 items-center gap-1 px-1 text-sm font-bold text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4" strokeWidth={2.4} aria-hidden />
          {t("pets.title")}
        </Link>
        <Link
          href={`/pets/${pet._id}/share`}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-bold text-ink"
        >
          <Share2 className="size-4" aria-hidden /> {t("pets.share")}
        </Link>
      </div>

      {/* header */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label={t("pets.photo")}
          className="relative shrink-0 rounded-full"
          disabled={uploading}
        >
          <PetAvatar pet={pet} size={96} className={cn("ring-4 ring-white", uploading && "opacity-50")} />
          <span className="absolute bottom-0 right-0 grid size-8 place-items-center rounded-full bg-ink text-white ring-2 ring-white">
            <Camera className="size-4" aria-hidden />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) pickPhoto(f);
            e.target.value = "";
          }}
        />
        <PhotoCrop file={cropping} onCancel={cancelCrop} onDone={uploadPhoto} />
        <div className="min-w-0">
          <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-.02em] text-ink">{pet.name}</h1>
          {line && <p className="text-[13px] text-ink-3">{line}</p>}
        </div>
      </div>

      {!pet.weightKg && <WeightReminder name={pet.name} onClick={editWeight} className="mt-4" />}

      {/* tags */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span key={tag} className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--color-line)]">
            {tagLabel(tag, lang)}
          </span>
        ))}
        <button type="button" onClick={() => setEditing("tags")} className="rounded-full bg-blush px-3 py-1.5 text-[13px] font-bold text-coral-dark">
          {t("pets.addTraits", { name: pet.name })}
        </button>
      </div>
      {/* a warning, not something the pet likes: own line, own label, own colour */}
      {careful.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-bold text-[#7a5200]">⚠️ {t("pets.like.careful")}</span>
          {careful.map((tag) => (
            <span key={tag} className="rounded-full bg-[#FFE3A6] px-3 py-1.5 text-[13px] font-semibold text-[#7a5200]">
              {tagLabel(tag, lang)}
            </span>
          ))}
        </div>
      )}

      {/* profile meter */}
      <div className="mt-4 rounded-2xl bg-white p-3.5">
        <div className="flex items-center justify-between text-[13px] font-bold text-ink">
          <span>{t("pets.profile", { p: score.percent })}</span>
          {score.percent === 100 && <span>🎉</span>}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-blush">
          <i className="block h-full rounded-full bg-coral transition-[width] duration-500" style={{ width: `${score.percent}%` }} />
        </div>
        {score.next && (
          <button type="button" onClick={openNext} disabled={uploading} className="-mb-2 flex min-h-11 w-full items-center text-left text-[13px] font-bold text-coral-dark">
            {t("pets.hint", { field: t(`pets.f.${score.next}` as MessageKey) })} ›
          </button>
        )}
      </div>

      {/* tabs */}
      <div role="tablist" aria-label={pet.name} className="mt-5 grid grid-cols-4 gap-0.5 rounded-full bg-white p-1">
        {TABS.map((k) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            onClick={() => setTab(k)}
            className={cn("h-10 rounded-full text-[13px] font-semibold", tab === k ? "bg-ink text-white" : "text-ink-2")}
          >
            {t(`pets.tab.${k}` as MessageKey)}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-3 rounded-3xl border border-line bg-white p-4">
        {tab === "about" && (
          <Rows
            rows={[
              [t("pets.breed"), pet.breed],
              [t("pets.sex"), sexLabel],
              [t("pets.birthday"), fmtDate(pet.birthDate)],
              [t("pets.weight"), pet.weightKg ? decimalText(pet.weightKg, lang) : ""],
              [t("pets.size"), pet.size],
              [t("pets.fur"), pet.furType && t(`pets.fur.${pet.furType}`)],
              [t("pets.since"), fmtMonth(since)],
            ]}
            empty={t("pets.notSet")}
            note={pet.note ? `💬 “${pet.note}”` : undefined}
          />
        )}
        {tab === "food" && (
          <Rows
            rows={[
              [t("pets.food.main"), pet.food?.main],
              [t("pets.food.portion"), pet.food?.portion],
              [t("pets.food.times"), (pet.food?.times || []).join(" & ")],
              [t("pets.food.treats"), pet.food?.treats],
              [t("pets.walks"), (pet.walks || []).join(" & ")],
            ]}
            empty={t("pets.notSet")}
            note={pet.allergies?.length ? t("pets.allergyShared", { a: pet.allergies.join(", ") }) : undefined}
          />
        )}
        {tab === "health" && (
          <Rows
            rows={[
              ...(pet.vaccines || []).map((v) => {
                const n = daysUntil(v.due);
                const given = v.given && t("pets.given", { d: fmtDate(v.given) });
                const due = v.due && `${t("pets.due", { d: fmtDate(v.due) })}${n !== null && n < 0 ? " ⚠️" : ""}`;
                return [v.name, [given, due].filter(Boolean).join("\n")] as [string, string];
              }),
              [t("pets.allergies"), allergyRows(pet).map((a) => (a.severity === "severe" ? `${a.name} (${t("pets.allergy.severe").toLowerCase()}) ⚠️` : a.name)).join(", ")],
              [t("pets.meds"), [pet.meds, pet.meds && pet.medsTime].filter(Boolean).join(" · ")],
              [t("pets.vet"), pet.vet],
            ]}
            empty={t("pets.notSet")}
          />
        )}
        {tab === "sizes" && (
          <Rows
            rows={[
              [t("pets.neck"), pet.measurements?.neckCm ? `${decimalText(pet.measurements.neckCm, lang)} cm` : ""],
              [t("pets.chest"), pet.measurements?.chestCm ? `${decimalText(pet.measurements.chestCm, lang)} cm` : ""],
              [t("pets.back"), pet.measurements?.backCm ? `${decimalText(pet.measurements.backCm, lang)} cm` : ""],
              [t("pets.size"), pet.size ? `${pet.size} ✓` : ""],
            ]}
            empty={t("pets.notSet")}
            note={pet.size ? t("pets.fitsNote", { name: pet.name }) : undefined}
            link={{ href: "/size-guide", label: t("pets.sizeGuide") }}
          />
        )}
        <button type="button" onClick={() => setEditing(tab)} className="mt-3 h-11 w-full rounded-full bg-sand text-sm font-bold text-ink">
          {t("pets.edit")}
        </button>
      </section>

            <section aria-labelledby="visits-title" className="mt-3 rounded-3xl border border-line bg-white p-4">
        <h2 id="visits-title" className="font-display text-lg font-extrabold text-ink">
          {t("pets.visits")}
          {visits && visits !== "error" && visits.count > 0 && <span className="ml-1.5 text-sm font-semibold text-ink-3">{visits.count}</span>}
        </h2>
        {!visits ? (
          <div aria-busy="true" className="mt-2 h-10 animate-pulse rounded-xl bg-line/70 motion-reduce:animate-none" />
        ) : visits === "error" ? (
          <p className="mt-1 text-[13px] text-ink-3">{t("pets.visitsErr")}</p>
        ) : !visits.items.length ? (
          <p className="mt-1 text-[13px] text-ink-3">{t("pets.visitsNone", { name: pet.name })}</p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {visits.items.map((v) => (
              <li key={v.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <b className="block text-[15px] text-ink">{v.service || t("pets.visitGroom")}</b>
                  {v.branch && <span className="block text-xs text-ink-3">{v.branch}</span>}
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-ink-2">{fmtDate(v.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" onClick={remove} className="mx-auto mt-8 block min-h-11 text-sm font-semibold text-ink-3 underline underline-offset-4">
        {t("pets.delete")}
      </button>

      {editing === "tags" && <TagsSheet pet={pet} onClose={() => setEditing(null)} onSave={save} />}
      {editing && editing !== "tags" && <EditSheet tab={editing} pet={pet} focusWeight={focusWeight} onClose={() => { setEditing(null); setFocusWeight(false); }} onSave={save} />}

      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-28 z-50 mx-auto w-max max-w-[min(calc(100%-2rem),480px)] rounded-[20px] bg-ink px-4 py-2 text-center text-sm font-bold text-white transition-opacity lg:bottom-10",
          toast ? "opacity-100" : "opacity-0",
        )}
      >
        {toast}
      </div>
    </div>
  );
}

function Rows({
  rows,
  empty,
  note,
  link,
}: {
  rows: [string, string | undefined | null][];
  empty: string;
  note?: string;
  link?: { href: string; label: string };
}) {
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
        {rows.map(([label, value], i) => (
          <div key={`${label}-${i}`}>
            <dt className="text-xs font-semibold text-ink-3">{label}</dt>
            <dd className={cn("whitespace-pre-line text-[15px] font-bold", value ? "text-ink" : "text-ink-3/70")}>{value || empty}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-3 rounded-2xl bg-cream px-3 py-2.5 text-[13px] font-semibold text-ink-2">{note}</p>}
      {link && (
        <Link href={link.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-coral-dark">
          {link.label} ›
        </Link>
      )}
    </>
  );
}

/** One sheet per tab: only that topic's fields. */
function EditSheet({
  tab,
  pet,
  onClose,
  onSave,
  focusWeight = false,
}: {
  tab: Tab;
  pet: PetView;
  /** opened from "Add weight": put the cursor in the weight field */
  focusWeight?: boolean;
  onClose: () => void;
  onSave: Save;
}) {
  const { t, lang } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SaveError>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [f, setF] = useState(() => ({
    name: pet.name,
    breed: pet.breed || "",
    sex: pet.sex || "",
    birthDate: pet.birthDate ? pet.birthDate.slice(0, 10) : "",
    weightKg: pet.weightKg ? decimalText(pet.weightKg, lang) : "",
    size: pet.size || "",
    furType: pet.furType || ("" as const),
    note: pet.note || "",
    foodMain: pet.food?.main || "",
    foodPortion: pet.food?.portion || "",
    foodTimes: pet.food?.times || [],
    foodTreats: pet.food?.treats || "",
    walks: pet.walks || [],
    allergies: allergyRows(pet),
    vaccines: (pet.vaccines || []).map((v) => ({ name: v.name, given: v.given ? v.given.slice(0, 10) : "", due: v.due ? v.due.slice(0, 10) : "" })),
    meds: pet.meds || "",
    medsTime: pet.medsTime || "",
    vet: pet.vet || "",
    neckCm: pet.measurements?.neckCm ? decimalText(pet.measurements.neckCm, lang) : "",
    chestCm: pet.measurements?.chestCm ? decimalText(pet.measurements.chestCm, lang) : "",
    backCm: pet.measurements?.backCm ? decimalText(pet.measurements.backCm, lang) : "",
  }));
  const set = (k: keyof typeof f, v: any) => setF((p) => ({ ...p, [k]: v }));

  const filled = (v: string[]) => v.filter(Boolean);
  const submit = async () => {
    const patch: Record<string, unknown> =
      tab === "about"
        ? { name: f.name, breed: f.breed, sex: f.sex, birthDate: f.birthDate, weightKg: f.weightKg, size: f.size, furType: f.furType, note: f.note }
        : tab === "food"
          ? { food: { main: f.foodMain, portion: f.foodPortion, times: filled(f.foodTimes), treats: f.foodTreats }, walks: filled(f.walks), allergies: allergyPatch(f.allergies) }
          : tab === "health"
            ? { vaccines: f.vaccines.filter((v) => v.name.trim() || v.given || v.due), allergies: allergyPatch(f.allergies), meds: f.meds, medsTime: f.meds.trim() ? f.medsTime : "", vet: f.vet }
            : { measurements: { neckCm: f.neckCm, chestCm: f.chestCm, backCm: f.backCm }, size: f.size };
    // same check as the API: nothing the pawrent typed is dropped without saying so
    const fields = petPatchErrors(patch);
    if (tab === "about" && pet.weightKg && !f.weightKg.trim()) fields.weightKg = "weightEmpty";
    if (Object.keys(fields).length) return refuse({ text: t("pets.checkFields"), fields });
    setError(null);
    setBusy(true);
    const failed = await onSave(patch);
    setBusy(false);
    if (failed) refuse(failed);
    else onClose();
  };
  const refuse = (e: NonNullable<SaveError>) => {
    setError(e);
    // bring the first refused field into view (it may be scrolled away)
    setTimeout(() => formRef.current?.querySelector("[data-field-error]")?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
  };
  const bad = (k: keyof PetFieldErrors) =>
    error?.fields?.[k] ? (
      <p data-field-error className="mt-1 text-xs font-semibold text-coral-dark">{t(`pets.bad.${error.fields[k]}` as MessageKey)}</p>
    ) : null;

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // the phone's own date
  const setVaccine = (i: number, part: Partial<(typeof f.vaccines)[number]>) => set("vaccines", f.vaccines.map((x, j) => (j === i ? { ...x, ...part } : x)));
  const sizePicker = (
    <>
      <span className={LABEL}>{t("pets.size")}</span>
      <div className="grid grid-cols-6 gap-1.5">
        {petSizeChoices(pet.size).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={f.size === s}
            onClick={() => set("size", f.size === s ? "" : s)}
            className={cn("h-10 rounded-xl text-sm font-semibold", f.size === s ? "bg-coral text-white" : "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]")}
          >
            {s}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={t(`pets.tab.${tab}` as MessageKey)}
      labelledBy="pet-edit-title"
      desktop="modal"
      footer={
        <>
          {error && <p role="alert" className="mb-2 rounded-2xl bg-blush px-3 py-2.5 text-[13px] font-semibold text-coral-dark">{error.text}</p>}
          <button type="button" onClick={submit} disabled={busy} className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-60">
            {t(busy ? "common.saving" : "common.save")}
          </button>
        </>
      }
    >
      <div ref={formRef} className="pb-2">
        {tab === "about" && (
          <>
            <label className={LABEL} htmlFor="pe-name">{t("pets.name")}</label>
            <input id="pe-name" className={INPUT} maxLength={40} value={f.name} onChange={(e) => set("name", e.target.value)} />
            {bad("name")}
            <label className={LABEL} htmlFor="pe-breed">{t("pets.breed")}</label>
            <input id="pe-breed" className={INPUT} maxLength={60} placeholder={t("pets.breedPh")} value={f.breed} onChange={(e) => set("breed", e.target.value)} />
            <span className={LABEL}>{t("pets.sex")}</span>
            <div className="grid grid-cols-2 gap-2">
              {(["girl", "boy"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={f.sex === s}
                  onClick={() => set("sex", f.sex === s ? "" : s)}
                  className={cn("h-11 rounded-2xl border text-sm font-bold", f.sex === s ? "border-coral bg-blush" : "border-line bg-white text-ink-2")}
                >
                  {t(s === "girl" ? "pets.girl" : "pets.boy")}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-x-2 min-[420px]:grid-cols-2">
              <div className="min-w-0">
                <label className={LABEL} htmlFor="pe-bday">{t("pets.birthday")}</label>
                <input id="pe-bday" type="date" max={today} className={PICKER} value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
                {bad("birthDate")}
              </div>
              <div className="min-w-0">
                <label className={LABEL} htmlFor="pe-weight">{t("pets.weight")}</label>
                <input id="pe-weight" inputMode="decimal" autoFocus={focusWeight} className={INPUT} placeholder={t("pets.weightPh")} value={f.weightKg} onChange={(e) => set("weightKg", e.target.value)} />
                {bad("weightKg")}
              </div>
            </div>
            {sizePicker}
            <FurField value={f.furType} onChange={(v) => set("furType", v)} labelClass={LABEL} />
            <label className={LABEL} htmlFor="pe-note">{t("pets.note")}</label>
            <textarea id="pe-note" rows={2} maxLength={300} className={cn(INPUT, "h-auto py-3")} value={f.note} onChange={(e) => set("note", e.target.value)} />
          </>
        )}
        {tab === "food" && (
          <>
            <label className={LABEL} htmlFor="pe-food">{t("pets.food.main")}</label>
            <input id="pe-food" className={INPUT} maxLength={80} placeholder={t("pets.food.mainPh")} value={f.foodMain} onChange={(e) => set("foodMain", e.target.value)} />
            <label className={LABEL} htmlFor="pe-portion">{t("pets.food.portion")}</label>
            <input id="pe-portion" className={INPUT} maxLength={40} placeholder={t("pets.food.portionPh")} value={f.foodPortion} onChange={(e) => set("foodPortion", e.target.value)} />
            <span className={LABEL}>{t("pets.food.times")}</span>
            <TimesField id="pe-times" label={t("pets.food.times")} values={f.foodTimes} max={6} suggest={["08:00", "18:00", "13:00"]} onChange={(v) => set("foodTimes", v)} inputClass={PICKER} />
            {bad("foodTimes")}
            <label className={LABEL} htmlFor="pe-treats">{t("pets.food.treats")}</label>
            <input id="pe-treats" className={INPUT} maxLength={80} placeholder={t("pets.food.treatsPh")} value={f.foodTreats} onChange={(e) => set("foodTreats", e.target.value)} />
            <span className={LABEL}>{t("pets.walks")}</span>
            <TimesField id="pe-walks" label={t("pets.walks")} values={f.walks} max={4} suggest={["07:30", "17:00"]} onChange={(v) => set("walks", v)} inputClass={PICKER} />
            {bad("walks")}
            <span className={LABEL}>{t("pets.allergies")}</span>
            <AllergiesField rows={f.allergies} onChange={(v) => set("allergies", v)} inputClass={INPUT} />
            {bad("allergies")}
          </>
        )}
        {tab === "health" && (
          <>
            <span className={LABEL}>{t("pets.vaccines")}</span>
            <div className="grid gap-2">
              {f.vaccines.map((v, i) => (
                <div key={i} className="rounded-2xl border border-line bg-cream p-3">
                  <div className="flex items-center gap-1">
                    <input
                      aria-label={t("pets.vaccineName")}
                      className={INPUT}
                      maxLength={120}
                      placeholder={t("pets.vaccinePh")}
                      value={v.name}
                      onChange={(e) => setVaccine(i, { name: e.target.value })}
                    />
                    <button type="button" aria-label={t("pets.removeVaccine", { name: v.name })} onClick={() => set("vaccines", f.vaccines.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center text-ink-3">
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                    <label className="block min-w-0 text-xs font-bold text-ink-2">
                      {t("pets.vaccineGiven")}
                      <input type="date" max={today} required className={cn(PICKER, "mt-1 font-normal")} value={v.given} onChange={(e) => setVaccine(i, { given: e.target.value })} />
                    </label>
                    <label className="block min-w-0 text-xs font-bold text-ink-2">
                      {t("pets.vaccineDueOpt")}
                      <input type="date" min={v.given || undefined} className={cn(PICKER, "mt-1 font-normal")} value={v.due} onChange={(e) => setVaccine(i, { due: e.target.value })} />
                    </label>
                  </div>
                </div>
              ))}
              {bad("vaccines")}
              {f.vaccines.length < MAX_VACCINES && (
                <button type="button" onClick={() => set("vaccines", [...f.vaccines, { name: "", given: "", due: "" }])} className="h-11 rounded-2xl border border-dashed border-line text-sm font-bold text-coral-dark">
                  {t("pets.addVaccine")}
                </button>
              )}
            </div>
            <span className={LABEL}>{t("pets.allergies")}</span>
            <AllergiesField rows={f.allergies} onChange={(v) => set("allergies", v)} inputClass={INPUT} />
            {bad("allergies")}
            <label className={LABEL} htmlFor="pe-meds">{t("pets.meds")}</label>
            <input id="pe-meds" className={INPUT} maxLength={120} placeholder={t("pets.medsPh")} value={f.meds} onChange={(e) => set("meds", e.target.value)} />
            {f.meds.trim() && (
              <>
                <label className={LABEL} htmlFor="pe-medstime">{t("pets.medsTime")}</label>
                <input id="pe-medstime" type="time" className={PICKER} value={f.medsTime} onChange={(e) => set("medsTime", e.target.value)} />
                {bad("medsTime")}
              </>
            )}
            <label className={LABEL} htmlFor="pe-vet">{t("pets.vet")}</label>
            <input id="pe-vet" className={INPUT} maxLength={80} value={f.vet} onChange={(e) => set("vet", e.target.value)} />
          </>
        )}
        {tab === "sizes" && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {(["neckCm", "chestCm", "backCm"] as const).map((k) => (
                <div key={k}>
                  <label className={LABEL} htmlFor={`pe-${k}`}>{t(k === "neckCm" ? "pets.neck" : k === "chestCm" ? "pets.chest" : "pets.back")}</label>
                  <input id={`pe-${k}`} inputMode="decimal" className={INPUT} value={f[k]} onChange={(e) => set(k, e.target.value)} />
                  {bad(k)}
                </div>
              ))}
            </div>
            {sizePicker}
          </>
        )}
      </div>
    </BottomSheet>
  );
}

/** "What is Mochi like?": tap suggested tags or type your own. */
function TagsSheet({ pet, onClose, onSave }: { pet: PetView; onClose: () => void; onSave: Save }) {
  const { t, lang } = useLanguage();
  const [error, setError] = useState<SaveError>(null);
  const [sel, setSel] = useState({ personality: pet.personality || [], loves: pet.loves || [], careful: pet.careful || [] });
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (k: keyof typeof sel, tag: string) =>
    setSel((p) => ({ ...p, [k]: p[k].includes(tag) ? p[k].filter((x) => x !== tag) : [...p[k], tag].slice(0, 8) }));

  const groups: [keyof typeof sel, MessageKey][] = [
    ["personality", "pets.like.personality"],
    ["loves", "pets.like.loves"],
    ["careful", "pets.like.careful"],
  ];

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={t("pets.like.title", { name: pet.name })}
      labelledBy="pet-tags-title"
      desktop="modal"
      footer={
        <>
          {error && <p role="alert" className="mb-2 rounded-2xl bg-blush px-3 py-2.5 text-[13px] font-semibold text-coral-dark">{error.text}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setError(null);
              setBusy(true);
              const failed = await onSave(sel);
              setBusy(false);
              if (failed) setError(failed);
              else onClose();
            }}
            className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-60"
          >
            {t(busy ? "common.saving" : "common.save")}
          </button>
        </>
      }
    >
      <div className="pb-2">
        {groups.map(([k, label]) => {
          const options = [...new Set([...TAGS[k], ...sel[k]])];
          return (
            <div key={k} className="mb-3">
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-[.06em] text-ink-3">{t(label)}</p>
              <div className="flex flex-wrap gap-1.5">
                {options.map((tag) => {
                  const on = sel[k].includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(k, tag)}
                      className={cn("min-h-9 rounded-full px-3 text-[13px] font-semibold", on ? (k === "careful" ? "bg-[#FFE3A6] text-[#7a5200] shadow-[inset_0_0_0_1.5px_#7a5200]" : "bg-coral text-white") : "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]")}
                    >
                      {tagLabel(tag, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = own.trim().slice(0, 30);
            if (v && !sel.personality.includes(v)) setSel((p) => ({ ...p, personality: [...p.personality, v].slice(0, 8) }));
            setOwn("");
          }}
          className="flex gap-2"
        >
          <input aria-label={t("pets.like.own")} placeholder={t("pets.like.own")} maxLength={30} value={own} onChange={(e) => setOwn(e.target.value)} className={INPUT} />
          <button type="submit" className="h-12 shrink-0 rounded-2xl bg-sand px-4 text-sm font-bold text-ink">
            {t("pets.addCta")}
          </button>
        </form>
      </div>
    </BottomSheet>
  );
}
