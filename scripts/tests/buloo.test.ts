// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addressLine,
  decideLookup,
  gapFields,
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
