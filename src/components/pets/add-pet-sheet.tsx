"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/site/bottom-sheet";
import { useT } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

/** "＋ Add a pet": name + dog / cat, then straight to the new pet's page. */
export default function AddPetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<"dog" | "cat">("dog");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/public/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), species }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) throw new Error();
      onClose();
      setName("");
      router.push(`/pets/${body.data._id}`);
      router.refresh();
    } catch {
      setError(t("pets.err"));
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
          disabled={!name.trim() || busy}
          className="h-12 w-full rounded-full bg-coral text-[15px] font-extrabold text-white disabled:bg-[#E9D9D5] disabled:text-ink-2"
        >
          {t("common.save")}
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
        onKeyDown={(e) => e.key === "Enter" && save()}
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
      {error && <p role="alert" className="text-[13px] font-semibold text-coral-dark">{error}</p>}
    </BottomSheet>
  );
}
