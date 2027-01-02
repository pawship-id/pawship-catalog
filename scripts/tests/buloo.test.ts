// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { petPatchErrors, sanitizePetPatch, tagLabel } from "../../src/lib/pets.ts";
import {
  addressDetailFromWeb,
  addressLine,
  appProfileFromWeb,
  applyPetPatch,
  hasAppProfile,
  medicationsFromWeb,
  petViewFromBuloo,
  toIso2,
  vaccinationsFromWeb,
  vaccinesWithoutDate,
  webAddressFromBuloo,
  decideLookup,
  findFurType,
  gapFields,
  toWebFur,
  petCreateBody,
  petPatchBody,
  planPetLinks,
  sharedFieldsFromBuloo,
  toBulooSize,
  toWebSize,
  toWebSpecies,
  type BulooPet,
  type PetOptions,
} from "../../src/lib/buloo-map.ts";

const OPTS: PetOptions = {
  species: [{ id: "sp-cat", name: "Kucing" }, { id: "sp-dog", name: "Anjing" }],
  breeds: [{ id: "br-poodle", name: "Poodle", speciesId: "sp-dog" }, { id: "br-persian", name: "Persian", speciesId: "sp-cat" }],
  sizes: [],
  furTypes: [],
};

const remote = (p: Partial<BulooPet> = {}): BulooPet => ({
  id: "bp1",
  name: "Mochi",
  species: { id: "sp-dog", name: "Anjing" },
  isActive: true,
  sex: null,
  breed: null,
  birthDate: null,
  weightKg: null,
  clothingSize: { chestCm: null, neckCm: null, backCm: null, usualSize: null },
  medical: { allergies: [], conditions: [], medications: [], vaccinations: [], vet: { clinicName: null, phone: null } },
  ...p,
});

test("K1: one match is linked only with the same email or a verified WhatsApp", () => {
  const found = { matches: [{ id: "c1", email: "Sarah@Example.com " }], warning: null };
  assert.deepEqual(decideLookup(found, { phoneVerified: false, verifiedEmail: "sarah@example.com" }), { action: "link", customerId: "c1" });
  assert.deepEqual(decideLookup(found, { phoneVerified: false, verifiedEmail: "other@example.com" }), { action: "needs_shop", reason: "email_mismatch" });
  assert.deepEqual(decideLookup(found, { phoneVerified: true, verifiedEmail: null }), { action: "link", customerId: "c1" });
  // email empty in Buloo: never link on the email code alone, and never create a second customer
  assert.deepEqual(decideLookup({ matches: [{ id: "c1", email: null }], warning: null }, { phoneVerified: false, verifiedEmail: "a@b.co" }), {
    action: "needs_shop",
    reason: "email_mismatch",
  });
});

test("K1: duplicate phone is never linked; no match means create", () => {
  const dup = { matches: [{ id: "c1", email: "a@b.co" }, { id: "c2", email: "a@b.co" }], warning: "duplicate_phone" };
  assert.deepEqual(decideLookup(dup, { phoneVerified: true }), { action: "needs_shop", reason: "duplicate_phone" });
  assert.deepEqual(decideLookup({ matches: [], warning: null }, { phoneVerified: false, verifiedEmail: "a@b.co" }), { action: "create" });
});

test("species and sizes", () => {
  assert.equal(toWebSpecies("Anjing"), "dog");
  assert.equal(toWebSpecies("Kucing"), "cat");
  assert.equal(toWebSpecies("Kelinci"), null);
  assert.equal(toBulooSize("XXL"), "2L");
  assert.equal(toBulooSize("XXS"), null);
  assert.equal(toBulooSize("M"), "M");
  assert.equal(toWebSize("2L"), "XXL");
  assert.equal(toWebSize(null), undefined);
});

test("create body: a pet without a weight is still sent, without weightKg (BO 26 Dec 2026)", () => {
  const cici = petCreateBody({ name: "Cici", species: "cat" }, OPTS);
  assert.deepEqual(cici, { name: "Cici", species: "sp-cat" });
  assert.equal("weightKg" in cici, false);
  // 0, negative or not a number is never sent
  for (const w of [0, -1, NaN, undefined]) assert.equal("weightKg" in petCreateBody({ name: "Cilang", species: "dog", weightKg: w as any }, OPTS), false, String(w));
  assert.equal(petCreateBody({ name: "Cilang", species: "dog", weightKg: 4.5 }, OPTS).weightKg, 4.5);
});

test("create body: maps breed, sex, sizes; unknown breed goes to description", () => {
  const b = petCreateBody(
    { name: "Kopi", species: "dog", weightKg: 7, sex: "boy", breed: "poodle", size: "XXL", birthDate: "2024-03-01T00:00:00.000Z", measurements: { chestCm: 42 } },
    OPTS,
  )!;
  assert.deepEqual(b, {
    name: "Kopi",
    species: "sp-dog",
    weightKg: 7,
    sex: "male",
    birthDate: "2024-03-01",
    breed: "br-poodle",
    clothingSize: { chestCm: 42, neckCm: null, backCm: null, usualSize: "2L" },
  });
  const c = petCreateBody({ name: "Susu", species: "cat", weightKg: 4, breed: "Kampung oren", allergies: ["Ayam"] }, OPTS)!;
  assert.equal(c.breed, undefined);
  assert.equal(c.description, "Ras (dari website): Kampung oren");
  assert.deepEqual((c.medical as any).allergies, [{ name: "Ayam" }]);
});

test("patch body: medical keeps what staff entered", () => {
  const current = {
    allergies: [{ name: "Ayam", severity: "severe" as const, note: "parah" }],
    conditions: [{ name: "Kulit sensitif" }],
    medications: [],
    vaccinations: [],
    vet: { clinicName: "Klinik A", phone: "031" },
  };
  const body = petPatchBody({ name: "Mochi", species: "dog", allergies: ["ayam", "Sapi"] }, ["allergies"], null, current);
  assert.deepEqual(body.medical, {
    ...current,
    allergies: [{ name: "Ayam", severity: "severe", note: "parah" }, { name: "Sapi" }],
  });
  // weight cannot be cleared in Buloo: empty / 0 / negative is not sent
  assert.deepEqual(petPatchBody({ name: "Mochi", species: "dog" }, ["weightKg"], null, null), {});
  for (const w of [0, -2, NaN]) assert.deepEqual(petPatchBody({ name: "Mochi", species: "dog", weightKg: w }, ["weightKg"], null, null), {}, String(w));
  assert.deepEqual(petPatchBody({ name: "Mochi", species: "dog", weightKg: 5.2 }, ["weightKg"], null, null), { weightKg: 5.2 });
  // a field that did not change is not sent
  assert.deepEqual(petPatchBody({ name: "Mochi", species: "dog", sex: "girl" }, ["name"], null, null), { name: "Mochi" });
});

test("Buloo → website: empty values never clear website data", () => {
  assert.deepEqual(sharedFieldsFromBuloo(remote()), { name: "Mochi" });
  const set = sharedFieldsFromBuloo(
    remote({
      sex: "female",
      weightKg: 5,
      breed: { id: "br-poodle", name: "Poodle" },
      clothingSize: { chestCm: 40, neckCm: null, backCm: null, usualSize: "2L" },
      medical: { allergies: [{ name: "Ayam" }], conditions: [], medications: [], vaccinations: [], vet: { clinicName: "Klinik A" } },
    }),
  );
  assert.deepEqual(set, {
    name: "Mochi",
    sex: "girl",
    breed: "Poodle",
    weightKg: 5,
    size: "XXL",
    "measurements.chestCm": 40,
    allergies: ["Ayam"],
    severeAllergies: [],
    vet: "Klinik A",
  });
});

test("gap fields: what the website knows and Buloo does not", () => {
  const local = { name: "Mochi", species: "dog" as const, weightKg: 5, allergies: ["Ayam"], size: "M", vet: "Klinik A" };
  assert.deepEqual(gapFields(local, remote()), ["weightKg", "measurements", "allergies", "vet"]);
  assert.deepEqual(gapFields(local, remote({ weightKg: 6 })), ["measurements", "allergies", "vet"]);
});

test("address line", () => {
  assert.equal(addressLine({ address: "Jl. Kertajaya 10", district: "Gubeng", city: "Surabaya", zipCode: "60282" }), "Jl. Kertajaya 10, Gubeng, Surabaya, 60282");
  assert.equal(addressLine({}), null);
  assert.equal(addressLine(null), null);
});

test("pet links: same name + species is linked once, the rest is created", () => {
  const local = [
    { _id: "l1", name: " mochi ", species: "dog" as const },
    { _id: "l2", name: "Mochi", species: "dog" as const }, // second Mochi: Buloo has only one
    { _id: "l3", name: "Cici", species: "cat" as const },
    { _id: "l4", name: "Bento", species: "cat" as const }, // Bento in Buloo is a dog
    { _id: "l5", name: "Kopi", species: "dog" as const, bulooPetId: "bp-kopi" }, // already linked
  ];
  const r = [
    remote({ id: "bp-mochi", name: "Mochi" }),
    remote({ id: "bp-bento", name: "Bento" }),
    remote({ id: "bp-cici-old", name: "Cici", species: { id: "sp-cat", name: "Kucing" }, isActive: false }),
    remote({ id: "bp-kopi", name: "Kopi" }),
  ];
  const plan = planPetLinks(local, r);
  assert.deepEqual(plan.link.map((x) => [x.pet._id, x.remote.id]), [["l1", "bp-mochi"]]);
  assert.deepEqual(plan.create.map((p) => p._id), ["l2", "l3", "l4"]); // archived Cici is not matched
  // a Buloo pet the user removed on the website (or linked elsewhere) is not matched
  assert.deepEqual(planPetLinks([local[0]], r, new Set(["bp-mochi"])).create.map((p) => p._id), ["l1"]);
});

// ---- BULOO_DATA_SOURCE=buloo (kontrak 27 Des 2026) --------------------------

test("Buloo pet → PetView: app profile, medical, photo, slug; archived and other species → null", () => {
  const bp = remote({
    id: "bp9",
    sex: "female",
    weightKg: 0,
    description: "Ras (dari website): Mix kampung",
    breed: null,
    clothingSize: { chestCm: 40, neckCm: null, backCm: 30, usualSize: "2L" },
    medical: {
      allergies: [{ name: "Ayam", severity: "severe" }],
      conditions: [],
      medications: [{ name: "Apoquel", frequency: "1x sehari" }, { name: "Vitamin" }],
      vaccinations: [{ type: "Rabies", givenAt: null, nextDueAt: "2027-03-01" }],
      vet: { clinicName: "Klinik A", phone: null },
    },
    photo: { url: "https://x/full.webp", mediumUrl: "https://x/800.webp" },
    appProfile: { personality: ["😴 Lazy"], loves: [], careful: ["Dryer"], food: { main: "RC", times: ["07:00"] }, walks: ["17:00"], medsTime: "08:00", note: "pelan" },
    shareSlug: "mochi-2",
  });
  const v = petViewFromBuloo(bp, { views: 3, signups: 1 })!;
  assert.equal(v._id, "bp9");
  assert.equal(v.sex, "girl");
  assert.equal(v.breed, "Mix kampung"); // breed the website sent as text
  assert.equal(v.weightKg, undefined); // 0 is not a weight
  assert.equal(v.size, "XXL");
  assert.deepEqual(v.measurements, { neckCm: undefined, chestCm: 40, backCm: 30 });
  assert.deepEqual(v.allergies, ["Ayam"]);
  assert.deepEqual(v.vaccines, [{ name: "Rabies", given: undefined, due: "2027-03-01" }]);
  assert.equal(v.meds, "Apoquel, Vitamin");
  assert.equal(v.photo?.url, "https://x/800.webp");
  assert.equal(v.slug, "mochi-2");
  assert.deepEqual(v.personality, ["😴 Lazy"]);
  assert.deepEqual(v.food, { main: "RC", portion: undefined, times: ["07:00"], treats: undefined });
  assert.equal(v.medsTime, "08:00");
  assert.deepEqual(v.share, { views: 3, signups: 1 });
  assert.equal(petViewFromBuloo({ ...bp, isActive: false }), null);
  assert.equal(petViewFromBuloo({ ...bp, species: { id: "x", name: "Kelinci" } }), null);
  // no appProfile yet → empty lists, not undefined
  const empty = petViewFromBuloo(remote({ appProfile: null, medical: undefined }))!;
  assert.deepEqual([empty.personality, empty.walks, empty.food.times, empty.vaccines], [[], [], [], []]);
});

test("app profile body: whole object, limits, dedupe, HH:mm only", () => {
  const a = appProfileFromWeb({
    personality: ["Lazy", "lazy", " Zoomies ", "a".repeat(40), "1", "2", "3", "4", "5", "6"],
    food: { main: "  RC  ", times: ["18:00", "07:00", "7:00", "25:00"] },
    walks: ["07:30"],
    medsTime: "8:00",
  });
  assert.deepEqual(a.personality, ["Lazy", "Zoomies", "a".repeat(30), "1", "2", "3", "4", "5"]);
  assert.deepEqual(a.loves, []);
  assert.deepEqual(a.food, { main: "RC", portion: null, times: ["07:00", "18:00"], treats: null });
  assert.equal(a.medsTime, null);
  assert.equal(a.note, null);
  assert.equal(hasAppProfile({ personality: [], food: { times: [] }, walks: [] }), false);
  assert.equal(hasAppProfile({ note: "x" }), true);
});

test("vaccines: staff givenAt is kept, the owner's date is sent; no givenAt → refused before Buloo does (422)", () => {
  const current = [
    { type: "Rabies", givenAt: "2026-01-01", nextDueAt: "2027-01-01" },
    { type: "F3", givenAt: "2026-02-01", nextDueAt: null },
  ];
  const out = vaccinationsFromWeb(
    [{ name: "rabies", due: "2027-01-01" }, { name: "F3" }, { name: "DHPP", given: "2026-05-05", due: "2027-05-05" }, { name: " " }],
    current,
  );
  assert.deepEqual(out, [
    { type: "rabies", givenAt: "2026-01-01", nextDueAt: "2027-01-01" },
    { type: "F3", givenAt: "2026-02-01", nextDueAt: null },
    { type: "DHPP", givenAt: "2026-05-05", nextDueAt: "2027-05-05" },
  ]);
  assert.deepEqual(vaccinesWithoutDate([{ name: "F3" }, { name: "Baru", due: "2027-01-01" }], current), ["Baru"]);
});

test("meds text ↔ medications: known names keep dose/frequency", () => {
  const cur = [{ name: "Apoquel", dose: "5mg", frequency: "1x", since: null }];
  assert.deepEqual(medicationsFromWeb("apoquel, Vitamin B", cur), [cur[0], { name: "Vitamin B", dose: null, frequency: null, since: null }]);
  assert.deepEqual(medicationsFromWeb("", cur), []);
});

test("patch body carries vaccines/meds inside the whole medical file", () => {
  const medical = {
    allergies: [{ name: "Ayam", severity: "severe" as const }],
    conditions: [{ name: "Kulit" }],
    medications: [],
    vaccinations: [],
    vet: { clinicName: "A", phone: "021" },
  };
  const body: any = petPatchBody({ name: "M", species: "dog", vaccines: [{ name: "Rabies", given: "2026-01-01", due: "2027-01-01" }], meds: "Apoquel" }, ["vaccines", "meds"], null, medical);
  assert.deepEqual(body.medical.conditions, [{ name: "Kulit" }]);
  assert.deepEqual(body.medical.allergies, medical.allergies);
  assert.deepEqual(body.medical.vaccinations, [{ type: "Rabies", givenAt: "2026-01-01", nextDueAt: "2027-01-01" }]);
  assert.deepEqual(body.medical.medications, [{ name: "Apoquel", dose: null, frequency: null, since: null }]);
  // create: vaccines/meds open a medical file too
  const created: any = petCreateBody({ name: "M", species: "dog", vaccines: [{ name: "Rabies", due: "2027-01-01" }] }, OPTS);
  assert.equal(created.medical.vaccinations.length, 1);
});

test("applyPetPatch: dotted keys, unset, only real changes reported", () => {
  const view = petViewFromBuloo(remote({ weightKg: 5, birthDate: "2024-03-01" }))!;
  const { next, changed } = applyPetPatch(view, { "food.main": "RC", weightKg: 5, birthDate: new Date("2024-03-01") }, { breed: "" });
  assert.equal(next.food.main, "RC");
  assert.deepEqual(changed.sort(), ["food"]); // same weight / date are not changes; breed was already empty
});

test("address: website ↔ addressDetail, country ISO-2, staff fields kept", () => {
  assert.equal(toIso2("Indonesia"), "ID");
  assert.equal(toIso2("UK"), "GB");
  assert.equal(toIso2(""), "ID");
  assert.equal(toIso2("Narnia"), null);
  const d = addressDetailFromWeb(
    { address: " Jl. Mawar 1 ", district: "Gubeng", city: "Surabaya", zipCode: "60281", country: "Indonesia" },
    { street: "old", province: "Jawa Timur", recipientName: "Sa", recipientPhone: "+62812" },
  );
  assert.deepEqual(d, { street: "Jl. Mawar 1", district: "Gubeng", city: "Surabaya", province: "Jawa Timur", postalCode: "60281", country: "ID", recipientName: "Sa", recipientPhone: "+62812" });
  assert.equal(addressDetailFromWeb({ address: "  ", city: "X" }), null);
  assert.deepEqual(webAddressFromBuloo(d), { address: "Jl. Mawar 1", district: "Gubeng", city: "Surabaya", zipCode: "60281", country: "Indonesia" });
  assert.equal(webAddressFromBuloo(null), null);
});

test("webhook signature: valid, tampered, old, malformed", async () => {
  const { verifyBulooSignature, signBulooBody } = await import("../../src/lib/buloo-webhook.ts");
  const body = '{"id":"evt_1","type":"pet.updated"}';
  const now = 1_800_000_000;
  const header = signBulooBody(body, "whsec_test", now);
  assert.equal(verifyBulooSignature(body, header, "whsec_test", now + 10), true);
  assert.equal(verifyBulooSignature(body + " ", header, "whsec_test", now), false); // body changed
  assert.equal(verifyBulooSignature(body, header, "whsec_other", now), false);
  assert.equal(verifyBulooSignature(body, header, "whsec_test", now + 301), false); // older than 5 minutes
  assert.equal(verifyBulooSignature(body, "t=abc,v1=zz", "whsec_test", now), false);
  assert.equal(verifyBulooSignature(body, null, "whsec_test", now), false);
});

test("petPatchErrors: what sanitizePetPatch would drop is refused (tes staging BO 28 Des 2026)", () => {
  const now = new Date("2026-12-28T05:00:00Z");
  const e = (b: unknown) => petPatchErrors(b, now);
  assert.deepEqual(e({ food: { times: ["jam 8 pagi", "18.00"] } }), { foodTimes: "time" });
  assert.deepEqual(e({ food: { times: ["8.00", "18:00"] } }), { foodTimes: "time" });
  assert.deepEqual(e({ measurements: { neckCm: "abc" } }), { neckCm: "cm" });
  assert.deepEqual(e({ measurements: { neckCm: "999" } }), { neckCm: "cm" });
  assert.deepEqual(e({ weightKg: "abc" }), { weightKg: "weight" });
  // fine or empty
  assert.deepEqual(e({ weightKg: "5,5", measurements: { neckCm: "", chestCm: "28,5" }, food: { times: ["08:00", "18:00"] }, walks: [], medsTime: "" }), {});
  // vaccines
  assert.deepEqual(e({ vaccines: [{ name: "Rabies", due: "2027-03-15" }] }), { vaccines: "vaccineGiven" });
  assert.deepEqual(e({ vaccines: [{ name: "Rabies", given: "2027-03-15" }] }), { vaccines: "vaccineFuture" });
  assert.deepEqual(e({ vaccines: [{ name: "Rabies", given: "2026-03-15", due: "2025-03-15" }] }), { vaccines: "vaccineOrder" });
  assert.deepEqual(e({ vaccines: [{ name: "", given: "2026-03-15" }] }), { vaccines: "vaccineName" });
  assert.deepEqual(e({ vaccines: [{ name: "Rabies", given: "2026-03-15", due: "2027-03-15" }, { name: "", given: "", due: "" }] }), {});
});

test("a vaccine from the form reaches Buloo with both dates, and reads back the same", () => {
  const view = petViewFromBuloo(remote())!;
  const { set, unset } = sanitizePetPatch({ vaccines: [{ name: "Rabies", given: "2026-03-15", due: "2027-03-15" }] });
  const { next, changed } = applyPetPatch(view, set, unset);
  assert.deepEqual(changed, ["vaccines"]);
  const body: any = petPatchBody(next as any, changed, null, remote().medical!);
  assert.deepEqual(body.medical.vaccinations, [{ type: "Rabies", givenAt: "2026-03-15", nextDueAt: "2027-03-15" }]);
  const again = petViewFromBuloo(remote({ medical: body.medical }))!;
  assert.deepEqual(again.vaccines, [{ name: "Rabies", given: "2026-03-15", due: "2027-03-15" }]);
  // saving the tab again without edits changes nothing
  assert.deepEqual(applyPetPatch(again, set, unset).changed, []);
});

test("suggested tags are shown in Bahasa, stored in English; own tags stay as typed", () => {
  assert.equal(tagLabel("🤍 Belly rubs", "id"), "🤍 Diusap perutnya");
  assert.equal(tagLabel("🤍 Belly rubs", "en"), "🤍 Belly rubs");
  assert.equal(tagLabel("Suka tidur", "id"), "Suka tidur");
});

test("allergies: the owner's level reaches Buloo, staff notes stay, no level → refused", () => {
  const medical = { ...remote().medical!, allergies: [{ name: "Ayam", severity: "mild" as const, note: "gatal" }] };
  const view = petViewFromBuloo(remote({ medical }))!;
  const input = { allergies: [{ name: "Ayam", severity: "severe" }, { name: "Sapi", severity: "mild" }] };
  const { set, unset } = sanitizePetPatch(input);
  const { next, changed } = applyPetPatch(view, set, unset);
  const body: any = petPatchBody(next as any, changed, null, medical);
  assert.deepEqual(body.medical.allergies, [{ name: "Ayam", severity: "severe", note: "gatal" }, { name: "Sapi", severity: "mild" }]);
  // only the level changed
  const only = sanitizePetPatch({ allergies: [{ name: "Ayam", severity: "severe" }] });
  const r = applyPetPatch(view, only.set, only.unset);
  assert.deepEqual(r.changed, ["severeAllergies"]);
  assert.equal((petPatchBody(r.next as any, r.changed, null, medical) as any).medical.allergies[0].severity, "severe");
  assert.deepEqual(petPatchErrors(input), {});
  assert.deepEqual(petPatchErrors({ allergies: [{ name: "Ayam", severity: "" }] }), { allergies: "allergyLevel" });
  assert.deepEqual(petPatchErrors({ allergies: [] }), {});
  assert.deepEqual(sanitizePetPatch({ allergies: ["Ayam"] }).set, { allergies: ["Ayam"] }); // older open pages
});

test("coat type: the preferred of two same options, else the other; staff's choice reads back", () => {
  const both = { ...OPTS, furTypes: [{ id: "id-long", name: "Bulu panjang" }, { id: "en-long", name: "Long Hair" }] };
  assert.equal(findFurType(both, "long")?.id, "en-long");
  assert.equal(findFurType({ ...OPTS, furTypes: both.furTypes.slice(0, 1) }, "long")?.id, "id-long");
  assert.equal(findFurType(both, "short"), undefined);
  assert.equal(toWebFur("Bulu panjang"), "long");
  assert.equal(petCreateBody({ name: "A", species: "dog", furType: "long" }, both).furType, "en-long");
  assert.equal(petViewFromBuloo(remote({ furType: { id: "x", name: "Short Hair" } }))!.furType, "short");
});
