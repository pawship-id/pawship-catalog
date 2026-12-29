/**
 * LL-046 (PLAN §5): copy the website-only customer + pet data to Buloo.
 * Used by `npm run migrate:to-buloo` and, during the transition, for an
 * account that gets linked later (ensureMigrated).
 *
 * ONLY ADDS or fills what is empty in Buloo; staff entries are never
 * overwritten. Website data is not changed, apart from bookkeeping
 * (`bulooPetId` from the backfill path, `bulooMigratedAt`, pet_id_map,
 * pet_share_stats).
 */
import User from "@/lib/models/User";
import Pet from "@/lib/models/Pet";
import PetIdMap from "@/lib/models/PetIdMap";
import PetShareStat from "@/lib/models/PetShareStat";
import { rateLimit } from "@/lib/auth-otp";
import { slugBase } from "@/lib/pets";
import {
  BulooError,
  bulooEnabled,
  bulooFetch,
  getBulooCustomer,
  patchBulooPet,
  pushPetToBuloo,
  putBulooAppProfile,
  requestBulooShareSlug,
  updateBulooCustomer,
  uploadBulooPetPhoto,
  type BulooPet,
} from "@/lib/buloo";
import {
  addressDetailFromWeb,
  appProfileFromWeb,
  hasAppProfile,
  norm,
  petViewFromBuloo,
  toWebSize,
} from "@/lib/buloo-map";

/** Same list as src/lib/data/pets.ts RESERVED (imported lazily there to avoid a cycle). */
const isReserved = async (slug: string) => (await import("@/lib/data/pets")).RESERVED.has(slug);

const ymd = (d?: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : null);

export type PetMigration = {
  name: string;
  bulooPetId?: string;
  /** what was (apply) or would be (dry run) done */
  actions: string[];
  /** website data that could not go to Buloo, with the reason */
  skipped: string[];
};

export type UserMigration = {
  status: "done" | "dry" | "not_linked" | "not_retail" | "error";
  address: "sent" | "would_send" | "buloo_has_one" | "none";
  pets: PetMigration[];
  /** Buloo pets the user removed on the website before (hiddenBulooPetIds): still active in Buloo */
  hiddenActive: number;
  errors: string[];
};

const errText = (e: any) => (e instanceof BulooError ? `${e.code}${e.requestId ? ` (${e.requestId})` : ""}` : String(e?.message || e));

/** Cloudinary can convert on the fly: ask for a JPG so HEIC originals work too. */
const asJpgUrl = (url: string) => (/res\.cloudinary\.com\/.+\/upload\//.test(url) ? url.replace("/upload/", "/upload/f_jpg,q_90/") : url);

async function downloadPhoto(url: string): Promise<{ bytes: Uint8Array; type: string } | string> {
  const res = await fetch(asJpgUrl(url), { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res?.ok) return `photo download failed (${res?.status ?? "network"})`;
  const type = (res.headers.get("content-type") || "").split(";")[0];
  if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return `photo type ${type || "unknown"}`;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > 8 * 1024 * 1024) return "photo larger than 8 MB";
  return { bytes, type };
}

export async function migrateUserToBuloo(userId: string, opts: { apply: boolean }): Promise<UserMigration> {
  const out: UserMigration = { status: opts.apply ? "done" : "dry", address: "none", pets: [], hiddenActive: 0, errors: [] };
  const user: any = await User.findById(userId).select("role retailProfile bulooCustomerId hiddenBulooPetIds").lean();
  if (!user || user.role !== "retail") return { ...out, status: "not_retail" };
  if (!user.bulooCustomerId) return { ...out, status: "not_linked" };
  if (!bulooEnabled()) return { ...out, status: "error", errors: ["not_configured"] };
  const cid: string = user.bulooCustomerId;

  try {
    // 1. address → addressDetail, only when Buloo has none
    const local = user.retailProfile?.shippingAddress;
    if (local?.address?.trim()) {
      const customer = await getBulooCustomer(cid);
      if (customer.addressDetail?.street) out.address = "buloo_has_one";
      else {
        out.address = opts.apply ? "sent" : "would_send";
        if (opts.apply) await updateBulooCustomer(cid, { addressDetail: addressDetailFromWeb(local, null) });
      }
    }

    // 2. pets
    const { data: remote } = await bulooFetch<BulooPet[]>(`/customers/${cid}/pets?includeArchived=true`);
    const hidden = new Set<string>(user.hiddenBulooPetIds || []);
    out.hiddenActive = remote.filter((r) => r.isActive && hidden.has(r.id)).length;
    const pets = await Pet.find({ ownerId: userId });
    for (const pet of pets) {
      const r: PetMigration = { name: pet.name, bulooPetId: pet.bulooPetId, actions: [], skipped: [] };
      out.pets.push(r);
      try {
        await migratePet(pet, cid, userId, remote, r, opts.apply);
      } catch (e) {
        r.skipped.push(`error: ${errText(e)}`);
        out.errors.push(`${pet.name}: ${errText(e)}`);
      }
    }
  } catch (e) {
    out.status = "error";
    out.errors.push(errText(e));
  }
  return out;
}

async function migratePet(pet: any, cid: string, userId: string, remote: BulooPet[], r: PetMigration, apply: boolean) {
  if (!pet.bulooPetId) {
    if (!apply) {
      r.actions.push("create pet in Buloo");
      return; // the rest is decided once it exists
    }
    r.bulooPetId = await pushPetToBuloo(cid, pet); // links a same-name pet or creates it (backfill path)
    r.actions.push("pet created/linked in Buloo");
  }
  const id: string = r.bulooPetId!;
  let bp = remote.find((x) => x.id === id) ?? (await bulooFetch<BulooPet>(`/customers/${cid}/pets/${id}`)).data;

  // medical: add vaccines and medicine Buloo does not have yet (sent whole, staff entries kept)
  const med = bp.medical ?? { allergies: [], conditions: [], medications: [], vaccinations: [], vet: { clinicName: null, phone: null } };
  const addVacc = [];
  for (const v of pet.vaccines || []) {
    if (!v.name?.trim()) continue;
    const due = ymd(v.due);
    if (med.vaccinations.some((x) => norm(x.type) === norm(v.name) && (!due || ymd(x.nextDueAt) === due))) continue;
    const given = ymd(v.given);
    if (!given) {
      // Buloo would refuse the whole medical file (422), medicine included
      r.skipped.push(`vaccine "${v.name}" has no date given (Buloo needs one)${due ? `, due ${due}` : ""}`);
      continue;
    }
    addVacc.push({ type: v.name.trim(), givenAt: given, nextDueAt: due });
  }
  const meds = pet.meds?.trim();
  const addMed = meds && !med.medications.some((m) => norm(m.name) === norm(meds)) ? [{ name: meds.slice(0, 120), dose: null, frequency: null, since: null }] : [];
  if (addVacc.length || addMed.length) {
    r.actions.push([addVacc.length && `+${addVacc.length} vaccine(s)`, addMed.length && "+medicine"].filter(Boolean).join(", "));
    if (apply) bp = await patchBulooPet(cid, id, { medical: { ...med, vaccinations: [...med.vaccinations, ...addVacc], medications: [...med.medications, ...addMed] } });
  }

  // appProfile: only when Buloo has none
  const local = { personality: pet.personality, loves: pet.loves, careful: pet.careful, food: pet.food, walks: pet.walks, medsTime: pet.medsTime, note: pet.note };
  if (hasAppProfile(local)) {
    if (bp.appProfile) r.skipped.push("app profile: Buloo already has one (kept)");
    else {
      r.actions.push("app profile");
      if (apply) bp = await putBulooAppProfile(cid, id, appProfileFromWeb(local));
    }
  }

  // photo: only when Buloo has none
  if (pet.photo?.url) {
    if (bp.photo?.url) r.skipped.push("photo: Buloo already has one (kept)");
    else if (!apply) r.actions.push("photo");
    else {
      const file = await downloadPhoto(pet.photo.url);
      if (typeof file === "string") r.skipped.push(file);
      else {
        bp = await uploadBulooPetPhoto(cid, id, file.bytes, file.type, `${slugBase(pet.name)}.${file.type.split("/")[1]}`);
        r.actions.push("photo");
      }
    }
  }

  // XXS has no Buloo size: tell, do not round
  if (pet.size === "XXS") r.skipped.push("size XXS (not in Buloo)");

  // share slug + stats + id map
  let newSlug = bp.shareSlug || undefined;
  if (pet.slug && !newSlug) {
    r.actions.push(`share link ${pet.slug}`);
    if (apply) newSlug = await requestBulooShareSlug(cid, id, (await isReserved(pet.slug)) ? undefined : pet.slug);
  }
  if (newSlug && pet.slug && newSlug !== pet.slug) r.actions.push(`share link changes ${pet.slug} → ${newSlug} (redirected)`);
  if (!apply) return;
  if (newSlug) {
    await PetShareStat.updateOne(
      { slug: newSlug },
      {
        $set: { bulooPetId: id, bulooCustomerId: cid, ownerUserId: userId },
        $setOnInsert: { views: pet.share?.views || 0, signups: pet.share?.signups || 0 },
      },
      { upsert: true },
    );
  }
  await PetIdMap.updateOne(
    { mongoId: pet._id },
    { $set: { bulooPetId: id, ownerUserId: userId, oldSlug: pet.slug || undefined, newSlug } },
    { upsert: true },
  );
  await Pet.updateOne({ _id: pet._id }, { $set: { bulooMigratedAt: new Date() } });
}

/**
 * Transition (PLAN §5, last paragraph): an account linked after the migration
 * run still has website-only pet data. Copy it in the background, at most once
 * per 10 minutes per account.
 */
export async function ensureMigrated(userId: string) {
  if (!(await Pet.exists({ ownerId: userId, bulooMigratedAt: { $exists: false } }))) return;
  if (!(await rateLimit(`buloo-migrate:${userId}`, 1, 600))) return;
  const { after } = await import("next/server");
  const run = () =>
    migrateUserToBuloo(userId, { apply: true })
      .then(async (r) => {
        if (r.errors.length) console.warn("[buloo] migrate", userId, r.errors.join("; "));
        const u: any = await User.findById(userId).select("bulooCustomerId").lean();
        if (u?.bulooCustomerId) (await import("@/lib/buloo-data")).bustPets(u.bulooCustomerId);
      })
      .catch((e) => console.warn("[buloo] migrate", e?.message || e));
  try {
    after(run);
  } catch {
    void run();
  }
}

// ---- verify (--verify) -----------------------------------------------------

/**
 * Field-by-field comparison of every website pet with its Buloo pet. Returns
 * one line per difference. A difference where Buloo had a staff value first
 * is expected (the migration never overwrites).
 */
export async function verifyUserInBuloo(userId: string): Promise<{ pet: string; diffs: string[] }[]> {
  const user: any = await User.findById(userId).select("bulooCustomerId").lean();
  if (!user?.bulooCustomerId) return [];
  const { data: remote } = await bulooFetch<BulooPet[]>(`/customers/${user.bulooCustomerId}/pets?includeArchived=true`);
  const out: { pet: string; diffs: string[] }[] = [];
  for (const pet of await Pet.find({ ownerId: userId }).lean<any[]>()) {
    const diffs: string[] = [];
    const bp = remote.find((x) => x.id === pet.bulooPetId);
    if (!bp) {
      out.push({ pet: pet.name, diffs: ["not in Buloo"] });
      continue;
    }
    const v = petViewFromBuloo({ ...bp, isActive: true });
    if (!v) {
      out.push({ pet: pet.name, diffs: [`species ${bp.species?.name} not shown on the website`] });
      continue;
    }
    const eq = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    const list = (a?: string[]) => [...(a || [])].map(norm).sort();
    const check = (field: string, web: unknown, buloo: unknown) => !eq(web, buloo) && diffs.push(`${field}: website ${JSON.stringify(web ?? null)} ≠ Buloo ${JSON.stringify(buloo ?? null)}`);
    check("name", pet.name, v.name);
    check("sex", pet.sex, v.sex);
    check("breed", pet.breed, v.breed);
    check("birthDate", ymd(pet.birthDate), ymd(v.birthDate));
    check("weightKg", pet.weightKg || null, v.weightKg ?? null);
    check("size", toWebSize(pet.size === "XXS" ? null : pet.size) ?? null, v.size ?? null);
    for (const k of ["neckCm", "chestCm", "backCm"] as const) check(`measurements.${k}`, pet.measurements?.[k] ?? null, v.measurements[k] ?? null);
    check("allergies", list(pet.allergies), list(v.allergies));
    check("vet", pet.vet || null, v.vet || null);
    for (const k of ["personality", "loves", "careful", "walks"] as const) check(k, list(pet[k]), list(v[k]));
    check("food", [pet.food?.main, pet.food?.portion, pet.food?.treats, [...(pet.food?.times || [])].sort()], [v.food.main, v.food.portion, v.food.treats, [...v.food.times].sort()]);
    check("medsTime", pet.medsTime || null, v.medsTime || null);
    check("note", pet.note || null, v.note || null);
    const vacc = (a: { name: string; due?: any }[]) => a.filter((x) => x.due).map((x) => `${norm(x.name)}@${ymd(x.due)}`);
    const missing = vacc(pet.vaccines || []).filter((x) => !vacc(v.vaccines).includes(x));
    if (missing.length) diffs.push(`vaccines missing in Buloo: ${missing.join(", ")}`);
    if (pet.meds?.trim() && !list((v.meds || "").split(",")).includes(norm(pet.meds))) diffs.push(`meds "${pet.meds}" missing in Buloo`);
    if (pet.photo?.url && !v.photo?.url) diffs.push("photo missing in Buloo");
    if (v.photo?.url) {
      const ok = await fetch(v.photo.url, { method: "HEAD", signal: AbortSignal.timeout(10_000) }).then((r) => r.ok).catch(() => false);
      if (!ok) diffs.push("Buloo photo URL does not open");
    }
    if (pet.slug && !v.slug) diffs.push("share link missing in Buloo");
    out.push({ pet: pet.name, diffs });
  }
  return out;
}

// ---- pull back (rollback to BULOO_DATA_SOURCE=local) ------------------------

export type PullResult = { status: "done" | "dry" | "not_linked"; profile: string[]; pets: { name: string; action: string }[] };

/**
 * PLAN §7 "kembali ke cara lama": changes made while in buloo mode exist only in
 * Buloo. This copies Buloo → website for one account so the website copy is
 * current again: name + address, and every pet (shared fields, app profile,
 * vaccines, meds, photo URL, slug, archived flag). It DOES overwrite the
 * website copy (that is the point); run only when going back to local.
 */
export async function pullUserFromBuloo(userId: string, opts: { apply: boolean }): Promise<PullResult> {
  const { sharedFieldsFromBuloo, webAddressFromBuloo, toWebSpecies } = await import("@/lib/buloo-map");
  const user: any = await User.findById(userId).select("fullName bulooCustomerId retailProfile hiddenBulooPetIds").lean();
  if (!user?.bulooCustomerId) return { status: "not_linked", profile: [], pets: [] };
  const cid: string = user.bulooCustomerId;
  const out: PullResult = { status: opts.apply ? "done" : "dry", profile: [], pets: [] };

  const c = await getBulooCustomer(cid);
  const set: Record<string, unknown> = {};
  if (c.name?.trim() && c.name.trim() !== user.fullName) set.fullName = c.name.trim();
  const addr = webAddressFromBuloo(c.addressDetail);
  if (addr && JSON.stringify(addr) !== JSON.stringify({ ...addr, ...(user.retailProfile?.shippingAddress || {}) })) set["retailProfile.shippingAddress"] = addr;
  out.profile = Object.keys(set);
  if (opts.apply && out.profile.length) await User.updateOne({ _id: userId }, { $set: set });

  const { data: remote } = await bulooFetch<BulooPet[]>(`/customers/${cid}/pets?includeArchived=true`);
  for (const bp of remote) {
    const species = toWebSpecies(bp.species?.name);
    if (!species) continue;
    let local: any = await Pet.findOne({ ownerId: userId, bulooPetId: bp.id });
    if (!local) {
      const m = await PetIdMap.findOne({ bulooPetId: bp.id, ownerUserId: userId }).lean();
      if (m) local = await Pet.findById(m.mongoId);
    }
    const a = bp.appProfile;
    const fields: Record<string, unknown> = {
      ...sharedFieldsFromBuloo(bp),
      bulooPetId: bp.id,
      bulooArchived: !bp.isActive,
      personality: a?.personality || [],
      loves: a?.loves || [],
      careful: a?.careful || [],
      food: { main: a?.food?.main || undefined, portion: a?.food?.portion || undefined, times: a?.food?.times || [], treats: a?.food?.treats || undefined },
      walks: a?.walks || [],
      note: a?.note || undefined,
      medsTime: a?.medsTime || undefined,
      vaccines: (bp.medical?.vaccinations || []).filter((v) => v.type).slice(0, 10).map((v) => ({ name: v.type.slice(0, 40), given: v.givenAt ? new Date(v.givenAt) : undefined, due: v.nextDueAt ? new Date(v.nextDueAt) : undefined })),
      meds: (bp.medical?.medications || []).map((m) => m.name).join(", ").slice(0, 120) || undefined,
    };
    if (bp.photo?.url) fields.photo = { url: bp.photo.mediumUrl || bp.photo.url };
    if (bp.shareSlug && !(await Pet.exists({ slug: bp.shareSlug, _id: { $ne: local?._id } }))) fields.slug = bp.shareSlug;
    const stat = bp.shareSlug ? await PetShareStat.findOne({ slug: bp.shareSlug }).lean() : null;
    if (stat) fields.share = { views: stat.views || 0, signups: stat.signups || 0 };
    // removed by the user on the website before the switch: do not bring it back
    if (!local && (user.hiddenBulooPetIds || []).includes(bp.id)) continue;
    out.pets.push({ name: bp.name, action: local ? "update website copy" : "create website copy" });
    if (!opts.apply) continue;
    if (local) await Pet.updateOne({ _id: local._id }, { $set: fields });
    else await Pet.create({ ownerId: userId, name: bp.name.trim().slice(0, 40) || "Pet", species, ...fields });
  }
  return out;
}
