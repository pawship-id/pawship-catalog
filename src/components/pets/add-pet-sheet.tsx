"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";
import { parseWeight, type FurType } from "@/lib/pets";
import FurField from "./fur-field";

/** "＋ Add a pet": name + dog / cat (+ weight, optional), then straight to the new pet's page. */
export default function AddPetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<"dog" | "cat">("dog");
  const [weight, setWeight] = useState("");
  const [fur, setFur] = useState<FurType | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const kg = parseWeight(weight);
  const badWeight = !!weight.trim() && kg === null;
  // weight is optional; when typed it must be a real weight
  const ready = !!name.trim() && !badWeight;

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/public/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), species, ...(kg !== null ? { weightKg: kg } : {}), ...(fur ? { furType: fur } : {}) }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) throw new Error(body?.code);
      onClose();
      setName("");
      setWeight("");
      setFur("");
      router.push(`/pets/${body.data._id}`);
      router.refresh();
    } catch (e: any) {
      // LL-046: in buloo mode the pet goes straight to Buloo
      const code = e?.message;
      setError(t(code === "not_linked" || code === "needs_shop" ? "pets.notLinked" : code === "buloo_unavailable" ? "pets.errBuloo" : "pets.err"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("pets.add")}
      labelledBy="add-pet-title"
      desktop="modal"
      footer={
        <button
          type="button"
          onClick={save}
          disabled={!ready || busy}
          className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:bg-[#E9D9D5] disabled:text-ink-2"
        >
          {t(busy ? "common.saving" : "common.save")}
        </button>
      }
    >
      <label htmlFor="new-pet-name" className="mb-1.5 block text-sm font-bold text-ink">
        {t("pets.name")}
      </label>
      <input
        id="new-pet-name"
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("pets.namePh")}
        className="h-[52px] w-full rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-coral focus:ring-4 focus:ring-coral/15"
      />
      <div role="radiogroup" aria-label={t("pets.name")} className="mt-3 grid grid-cols-2 gap-2 pb-2">
        {(["dog", "cat"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={species === s}
            onClick={() => setSpecies(s)}
            className={cn(
              "flex h-14 items-center justify-center gap-2 rounded-2xl border text-[15px] font-bold",
              species === s ? "border-coral bg-blush text-ink" : "border-line bg-white text-ink-2",
            )}
          >
            <span className="text-xl">{s === "dog" ? "🐶" : "🐱"}</span>
            {t(s === "dog" ? "pets.dog" : "pets.cat")}
          </button>
        ))}
      </div>
      <label htmlFor="new-pet-weight" className="mb-1.5 mt-1 block text-sm font-bold text-ink">
        {t("pets.weightOpt")}
      </label>
      <input
        id="new-pet-weight"
        inputMode="decimal"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save()}
        placeholder={t("pets.weightPh")}
        aria-describedby="new-pet-weight-hint"
        aria-invalid={badWeight}
        className="h-[52px] w-full rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-coral focus:ring-4 focus:ring-coral/15"
      />
      {badWeight ? (
        <p id="new-pet-weight-hint" role="alert" className="mb-2 mt-1.5 text-xs font-semibold text-coral-dark">{t("pets.bad.weight")}</p>
      ) : (
        <p id="new-pet-weight-hint" className="mb-2 mt-1.5 text-xs text-ink-3">{t("pets.weightHint")}</p>
      )}
      <div className="mb-3">
        <FurField value={fur} onChange={setFur} labelClass="mb-1.5 mt-1 block text-sm font-bold text-ink" />
      </div>
      {error && <p role="alert" className="text-[13px] font-semibold text-coral-dark">{error}</p>}
    </BottomSheet>
  );
}
