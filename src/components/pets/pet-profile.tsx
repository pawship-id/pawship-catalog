"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Camera, Share2 } from "lucide-react";
import BottomSheet from "@/components/site/bottom-sheet";
import PetAvatar from "./pet-avatar";
import WeightReminder from "./weight-reminder";
import { prepareUploadPhoto } from "@/lib/image-upload";
import { useLanguage } from "@/context/LanguageContext";
import { petSizeChoices, TAGS, ageText, daysUntil, profileScore, type PetView } from "@/lib/pets";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

type Tab = "about" | "food" | "health" | "sizes";
const TABS: Tab[] = ["about", "food", "health", "sizes"];

const INPUT =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-[15px] outline-none focus:border-coral focus:ring-4 focus:ring-coral/15";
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

  const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fmtMonth = (d?: string) => (d ? new Date(d).toLocaleDateString(lang === "id" ? "id-ID" : "en-GB", { month: "short", year: "numeric" }) : "");

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  };

  const save = async (patch: Record<string, unknown>) => {
    const res = await fetch(`/api/public/pets/${pet._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.success) {
      flash(errText(body));
      return false;
    }
    setPet(body.data);
    flash(t("pets.saved"));
    router.refresh();
    return true;
  };

  const uploadPhoto = async (picked: File) => {
    // HEIC from iPhones often has an empty type: judge by the name too
    const image = /^image\/(jpeg|png|webp|heic|heif)$/.test(picked.type) || /\.(heic|heif)$/i.test(picked.name);
    if (!image || picked.size > 20 * 1024 * 1024) {
      flash(t("pets.photoErr"));
      return;
    }
    setUploading(true);
    // LL-046: Buloo takes JPG/PNG/WebP only → convert (HEIC) and shrink in the browser
    const ready = await prepareUploadPhoto(picked);
    const file = ready ?? (/^image\/(jpeg|png|webp)$/.test(picked.type) && picked.size <= 5 * 1024 * 1024 ? picked : null);
    if (!file) {
      setUploading(false);
      return flash(t("pets.photoReadErr"));
    }
    const form = new FormData();
    form.append("photo", file);
    const res = await fetch(`/api/public/pets/${pet._id}/photo`, { method: "POST", body: form }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setUploading(false);
    if (!res?.ok || !body?.success) return flash(t("pets.photoErr"));
    setPet((p) => ({ ...p, photo: body.data.photo }));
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
      case "vaccine_needs_date":
        return t("pets.vaccineNeedsDate", { list: (body.vaccines || []).join(", ") });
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
  const sexLabel = pet.sex ? t(pet.sex === "girl" ? "pets.girl" : "pets.boy").toLowerCase() : "";
  const line = [
    pet.breed,
    sexLabel,
    ageText(pet.birthDate, lang),
    pet.weightKg ? `${String(pet.weightKg).replace(".", lang === "id" ? "," : ".")} kg` : "",
    pet.size ? `${t("share.card.size")} ${pet.size}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const tags = [...(pet.personality || []), ...(pet.loves || []), ...(pet.careful || [])];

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
            if (f) uploadPhoto(f);
            e.target.value = "";
          }}
        />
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
            {tag}
          </span>
        ))}
        <button type="button" onClick={() => setEditing("tags")} className="rounded-full bg-blush px-3 py-1.5 text-[13px] font-bold text-coral-dark">
          {t("pets.addCta")}
        </button>
      </div>

      {/* profile meter */}
      <div className="mt-4 rounded-2xl bg-white p-3.5">
        <div className="flex items-center justify-between text-[13px] font-bold text-ink">
          <span>{t("pets.profile", { p: score.percent })}</span>
          {score.percent === 100 && <span>🎉</span>}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-blush">
          <i className="block h-full rounded-full bg-coral transition-[width] duration-500" style={{ width: `${score.percent}%` }} />
        </div>
        {score.next && <p className="mt-1.5 text-xs text-ink-3">{t("pets.hint", { field: t(`pets.f.${score.next}` as MessageKey) })}</p>}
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
              [t("pets.weight"), pet.weightKg ? String(pet.weightKg) : ""],
              [t("pets.size"), pet.size],
              [t("pets.since"), fmtMonth(pet.createdAt)],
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
                return [v.name, v.due ? `${t("pets.due", { d: fmtDate(v.due) })}${n !== null && n < 0 ? " ⚠️" : ""}` : ""] as [string, string];
              }),
              [t("pets.allergies"), (pet.allergies || []).join(", ")],
              [t("pets.meds"), [pet.meds, pet.meds && pet.medsTime].filter(Boolean).join(" · ")],
              [t("pets.vet"), pet.vet],
            ]}
            empty={t("pets.notSet")}
          />
        )}
        {tab === "sizes" && (
          <Rows
            rows={[
              [t("pets.neck"), pet.measurements?.neckCm ? `${pet.measurements.neckCm} cm` : ""],
              [t("pets.chest"), pet.measurements?.chestCm ? `${pet.measurements.chestCm} cm` : ""],
              [t("pets.back"), pet.measurements?.backCm ? `${pet.measurements.backCm} cm` : ""],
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

      <button type="button" onClick={remove} className="mx-auto mt-8 block min-h-11 text-sm font-semibold text-ink-3 underline underline-offset-4">
        {t("pets.delete")}
      </button>

      {editing === "tags" && <TagsSheet pet={pet} onClose={() => setEditing(null)} onSave={save} />}
      {editing && editing !== "tags" && <EditSheet tab={editing} pet={pet} focusWeight={focusWeight} onClose={() => { setEditing(null); setFocusWeight(false); }} onSave={save} />}

      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-28 z-50 mx-auto w-max rounded-full bg-ink px-4 py-2 text-sm font-bold text-white transition-opacity lg:bottom-10",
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
            <dd className={cn("text-[15px] font-bold", value ? "text-ink" : "text-ink-3/70")}>{value || empty}</dd>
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
  onSave: (patch: Record<string, unknown>) => Promise<boolean>;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(() => ({
    name: pet.name,
    breed: pet.breed || "",
    sex: pet.sex || "",
    birthDate: pet.birthDate ? pet.birthDate.slice(0, 10) : "",
    weightKg: pet.weightKg ? String(pet.weightKg) : "",
    size: pet.size || "",
    note: pet.note || "",
    foodMain: pet.food?.main || "",
    foodPortion: pet.food?.portion || "",
    foodTimes: (pet.food?.times || []).join(", "),
    foodTreats: pet.food?.treats || "",
    walks: (pet.walks || []).join(", "),
    allergies: (pet.allergies || []).join(", "),
    vaccines: (pet.vaccines || []).map((v) => ({ name: v.name, due: v.due ? v.due.slice(0, 10) : "" })),
    meds: pet.meds || "",
    medsTime: pet.medsTime || "",
    vet: pet.vet || "",
    neckCm: pet.measurements?.neckCm ? String(pet.measurements.neckCm) : "",
    chestCm: pet.measurements?.chestCm ? String(pet.measurements.chestCm) : "",
    backCm: pet.measurements?.backCm ? String(pet.measurements.backCm) : "",
  }));
  const set = (k: keyof typeof f, v: any) => setF((p) => ({ ...p, [k]: v }));
  const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  const submit = async () => {
    setBusy(true);
    const patch: Record<string, unknown> =
      tab === "about"
        ? { name: f.name, breed: f.breed, sex: f.sex, birthDate: f.birthDate, weightKg: f.weightKg, size: f.size, note: f.note }
        : tab === "food"
          ? { food: { main: f.foodMain, portion: f.foodPortion, times: split(f.foodTimes), treats: f.foodTreats }, walks: split(f.walks), allergies: split(f.allergies) }
          : tab === "health"
            ? { vaccines: f.vaccines.filter((v) => v.name.trim()), allergies: split(f.allergies), meds: f.meds, medsTime: f.meds.trim() ? f.medsTime : "", vet: f.vet }
            : { measurements: { neckCm: f.neckCm, chestCm: f.chestCm, backCm: f.backCm }, size: f.size };
    const ok = await onSave(patch);
    setBusy(false);
    if (ok) onClose();
  };

  const today = new Date().toISOString().slice(0, 10);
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
        <button type="button" onClick={submit} disabled={busy} className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-60">
          {t("common.save")}
        </button>
      }
    >
      <div className="pb-2">
        {tab === "about" && (
          <>
            <label className={LABEL} htmlFor="pe-name">{t("pets.name")}</label>
            <input id="pe-name" className={INPUT} maxLength={40} value={f.name} onChange={(e) => set("name", e.target.value)} />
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
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className={LABEL} htmlFor="pe-bday">{t("pets.birthday")}</label>
                <input id="pe-bday" type="date" max={today} className={INPUT} value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
              </div>
              <div className="min-w-0">
                <label className={LABEL} htmlFor="pe-weight">{t("pets.weight")}</label>
                <input id="pe-weight" inputMode="decimal" autoFocus={focusWeight} className={INPUT} value={f.weightKg} onChange={(e) => set("weightKg", e.target.value)} />
              </div>
            </div>
            {sizePicker}
            <label className={LABEL} htmlFor="pe-note">{t("pets.note")}</label>
            <textarea id="pe-note" rows={2} maxLength={300} className={cn(INPUT, "h-auto py-3")} value={f.note} onChange={(e) => set("note", e.target.value)} />
          </>
        )}
        {tab === "food" && (
          <>
            <label className={LABEL} htmlFor="pe-food">{t("pets.food.main")}</label>
            <input id="pe-food" className={INPUT} maxLength={80} placeholder={t("pets.food.mainPh")} value={f.foodMain} onChange={(e) => set("foodMain", e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={LABEL} htmlFor="pe-portion">{t("pets.food.portion")}</label>
                <input id="pe-portion" className={INPUT} maxLength={40} placeholder={t("pets.food.portionPh")} value={f.foodPortion} onChange={(e) => set("foodPortion", e.target.value)} />
              </div>
              <div>
                <label className={LABEL} htmlFor="pe-times">{t("pets.food.times")}</label>
                <input id="pe-times" className={INPUT} placeholder="08:00, 18:00" value={f.foodTimes} onChange={(e) => set("foodTimes", e.target.value)} />
              </div>
            </div>
            <label className={LABEL} htmlFor="pe-treats">{t("pets.food.treats")}</label>
            <input id="pe-treats" className={INPUT} maxLength={80} placeholder={t("pets.food.treatsPh")} value={f.foodTreats} onChange={(e) => set("foodTreats", e.target.value)} />
            <label className={LABEL} htmlFor="pe-walks">{t("pets.walks")}</label>
            <input id="pe-walks" className={INPUT} placeholder="07:30, 17:00" value={f.walks} onChange={(e) => set("walks", e.target.value)} />
            <label className={LABEL} htmlFor="pe-allergy">{t("pets.allergies")}</label>
            <input id="pe-allergy" className={INPUT} placeholder={t("pets.allergiesPh")} value={f.allergies} onChange={(e) => set("allergies", e.target.value)} />
          </>
        )}
        {tab === "health" && (
          <>
            <span className={LABEL}>{t("pets.vaccines")}</span>
            <div className="grid gap-2">
              {f.vaccines.map((v, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                  <input
                    aria-label={t("pets.vaccineName")}
                    className={INPUT}
                    maxLength={40}
                    placeholder={t("pets.vaccineName")}
                    value={v.name}
                    onChange={(e) => set("vaccines", f.vaccines.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <input
                    aria-label={t("pets.vaccineDue")}
                    type="date"
                    className={INPUT}
                    value={v.due}
                    onChange={(e) => set("vaccines", f.vaccines.map((x, j) => (j === i ? { ...x, due: e.target.value } : x)))}
                  />
                </div>
              ))}
              {f.vaccines.length < 10 && (
                <button type="button" onClick={() => set("vaccines", [...f.vaccines, { name: "", due: "" }])} className="h-11 rounded-2xl border border-dashed border-line text-sm font-bold text-coral-dark">
                  {t("pets.addVaccine")}
                </button>
              )}
            </div>
            <label className={LABEL} htmlFor="pe-allergy2">{t("pets.allergies")}</label>
            <input id="pe-allergy2" className={INPUT} placeholder={t("pets.allergiesPh")} value={f.allergies} onChange={(e) => set("allergies", e.target.value)} />
            <label className={LABEL} htmlFor="pe-meds">{t("pets.meds")}</label>
            <div className="grid grid-cols-[1fr_7.5rem] gap-2">
              <input id="pe-meds" className={INPUT} maxLength={120} placeholder={t("pets.medsPh")} value={f.meds} onChange={(e) => set("meds", e.target.value)} />
              <input aria-label={t("pets.medsTime")} type="time" className={INPUT} value={f.medsTime} onChange={(e) => set("medsTime", e.target.value)} />
            </div>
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
function TagsSheet({ pet, onClose, onSave }: { pet: PetView; onClose: () => void; onSave: (patch: Record<string, unknown>) => Promise<boolean> }) {
  const { t } = useLanguage();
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
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await onSave(sel);
            setBusy(false);
            if (ok) onClose();
          }}
          className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-60"
        >
          {t("common.save")}
        </button>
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
                      className={cn("min-h-9 rounded-full px-3 text-[13px] font-semibold", on ? "bg-coral text-white" : "bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]")}
                    >
                      {tag}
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
