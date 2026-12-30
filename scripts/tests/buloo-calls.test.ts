// Run: npm run test:unit — how many Buloo calls one save costs (each takes 1–2 s). Fake Buloo, no database.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";

(globalThis as any).AsyncLocalStorage = AsyncLocalStorage; // Next's cache module expects it
process.env.MONGODB_URI ||= "mongodb://unused.invalid/test";
process.env.BULOO_API_URL = "https://buloo.invalid/api";
process.env.BULOO_API_KEY = "fake";
process.env.BULOO_DATA_SOURCE = "buloo";
(globalThis as any).mongoose = { conn: {}, promise: null }; // dbConnect: "already connected"

const USER = "64b000000000000000000001";
const CUSTOMER = "64b000000000000000000002";
const PET = "64b000000000000000000003";

// a small stand-in for Next's data cache
const entries = new Map<string, any>();
(globalThis as any).__incrementalCache = {
  isOnDemandRevalidate: false,
  generateSimpleCacheKey: async (k: string) => k,
  get: async (k: string) => (entries.has(k) ? { isStale: false, value: entries.get(k) } : null),
  set: async (k: string, v: any) => void entries.set(k, v),
};

const { default: User } = await import("../../src/lib/models/User.ts");
(User as any).findById = () => ({ select: () => ({ lean: async () => ({ bulooCustomerId: CUSTOMER, role: "retail" }) }) });
const { bulooUpdatePet } = await import("../../src/lib/buloo-pets.ts");
const { getPets } = await import("../../src/lib/buloo-data.ts");

let pet: any;
let calls: { what: string; body: any }[];
globalThis.fetch = (async (url: any, init: any = {}) => {
  const method = init.method || "GET";
  const path = String(url).replace("https://buloo.invalid/api", "").replace(CUSTOMER, "C").replace(PET, "P");
  const body = init.body ? JSON.parse(init.body) : undefined;
  calls.push({ what: `${method} ${path}`, body });
  if (path === "/pet-options") return Response.json({ data: { species: [{ id: "s1", name: "Kucing" }], breeds: [], sizes: [], furTypes: [] } });
  if (method === "PATCH") Object.assign(pet, body);
  if (method === "PUT") pet.appProfile = body;
  return Response.json({ data: path.includes("include=pets") ? { id: CUSTOMER, name: "Test", pets: [pet] } : pet });
}) as typeof fetch;
const done = () => calls.map((c) => c.what);

beforeEach(() => {
  entries.clear();
  calls = [];
  pet = {
    id: PET, customerId: CUSTOMER, name: "Cici", isActive: true, species: { id: "s1", name: "Kucing" }, breed: null, sex: "female",
    weightKg: 4, clothingSize: null, shareSlug: null,
    medical: { allergies: [], conditions: [], medications: [], vaccinations: [], vet: { clinicName: null, phone: null } },
    appProfile: { personality: [], loves: [], careful: [], food: { main: null, portion: null, times: [], treats: null }, walks: [], medsTime: null, note: null },
  };
});

test("weight edit after the page was opened: one Buloo call", async () => {
  await getPets(CUSTOMER);
  calls = [];
  const r = await bulooUpdatePet(USER, PET, { weightKg: "5" });
  assert.equal(r.status, 200);
  assert.deepEqual(done(), ["PATCH /customers/C/pets/P"]);
  assert.equal((r.body.data as any).weightKg, 5);
});

test("save without changes: no Buloo call", async () => {
  await getPets(CUSTOMER);
  calls = [];
  assert.equal((await bulooUpdatePet(USER, PET, { name: "Cici", weightKg: "4" })).status, 200);
  assert.deepEqual(done(), []);
});

test("allergy edit reads the latest medical file, so what staff added is kept", async () => {
  await getPets(CUSTOMER);
  pet = { ...pet, medical: { ...pet.medical, conditions: [{ name: "Asma" }] } }; // staff, after the page was cached
  calls = [];
  const r = await bulooUpdatePet(USER, PET, { allergies: [{ name: "Ayam", severity: "severe" }] });
  assert.equal(r.status, 200);
  assert.deepEqual(done(), ["GET /customers/C/pets/P", "PATCH /customers/C/pets/P"]);
  assert.deepEqual(calls[1].body.medical.conditions, [{ name: "Asma" }]);
});

test("nothing cached: the pet is read once, not twice", async () => {
  await bulooUpdatePet(USER, PET, { allergies: [{ name: "Ayam", severity: "mild" }] });
  assert.deepEqual(done(), ["GET /customers/C?include=pets", "PATCH /customers/C/pets/P"]);
});
