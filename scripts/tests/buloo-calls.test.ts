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
const { bulooArchivePet, bulooUpdatePet, membershipBlocksRemoval } = await import("../../src/lib/buloo-pets.ts");
const { getPets } = await import("../../src/lib/buloo-data.ts");
const { getNextBookings } = await import("../../src/lib/data/bookings.ts");

let pet: any;
let bookings: any[] = [];
let bookingsDown = false;
let putDown = false;
let cards: any[] | "down" = [];
let calls: { what: string; body: any }[];
globalThis.fetch = (async (url: any, init: any = {}) => {
  const method = init.method || "GET";
  const path = String(url).replace("https://buloo.invalid/api", "").replace(CUSTOMER, "C").replace(PET, "P");
  const body = init.body ? JSON.parse(init.body) : undefined;
  calls.push({ what: `${method} ${path}`, body });
  if (path === "/pet-options") return Response.json({ data: { species: [{ id: "s1", name: "Kucing" }], breeds: [], sizes: [], furTypes: [{ id: "f1", name: "Bulu panjang" }, { id: "f2", name: "Long Hair" }] } });
  if (path.includes("/bookings")) return bookingsDown ? Response.json({ code: "x" }, { status: 500 }) : Response.json({ data: { items: bookings } });
  if (path.endsWith("/memberships")) return cards === "down" ? Response.json({ code: "x" }, { status: 500 }) : Response.json({ data: { petId: PET, cards, customerCards: [{ status: "active", plan: { name: "OWNER" } }] } });
  if (path.endsWith("/archive") && cards.length)
    return Response.json({ success: false, code: "pet_has_active_membership", details: [{ membershipId: "m1", number: "MBR-1", planName: "EXPLORER", endDate: "2027-01-24T16:59:59.999Z" }] }, { status: 409 });
  if (method === "PUT" && putDown) return Response.json({ code: "x" }, { status: 500 });
  if (method === "PATCH") Object.assign(pet, body);
  if (method === "PUT") pet.appProfile = body;
  return Response.json({ data: path.includes("include=pets") ? { id: CUSTOMER, name: "Test", pets: [pet] } : pet });
}) as typeof fetch;
const done = () => calls.map((c) => c.what);

beforeEach(() => {
  entries.clear();
  bookings = [];
  bookingsDown = putDown = false;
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

test("food + allergies: pet and app profile are both sent, and the answer has both", async () => {
  await getPets(CUSTOMER);
  calls = [];
  const r = await bulooUpdatePet(USER, PET, { weightKg: "5", note: "Takut petir" });
  assert.equal(r.status, 200);
  assert.deepEqual(done().sort(), ["PATCH /customers/C/pets/P", "PUT /customers/C/pets/P/app-profile"]);
  assert.equal((r.body.data as any).weightKg, 5);
  assert.equal((r.body.data as any).note, "Takut petir");
});

test("one of the two writes fails: the save is not reported as done", async () => {
  await getPets(CUSTOMER);
  putDown = true;
  const r = await bulooUpdatePet(USER, PET, { weightKg: "5", note: "x" });
  assert.equal(r.status, 502);
});

test("coat type: sent as the preferred Buloo option; one the shop does not have is refused", async () => {
  await getPets(CUSTOMER);
  calls = [];
  assert.equal((await bulooUpdatePet(USER, PET, { furType: "long" })).status, 200);
  assert.deepEqual(calls.find((c) => c.what.startsWith("PATCH"))!.body, { furType: "f2" });
  const r = await bulooUpdatePet(USER, PET, { furType: "short" });
  assert.equal(r.status, 422);
  assert.deepEqual(r.body.parts, ["furType"]);
});

test("next up: this pawrent's pets only, soonest first; Buloo down is not 'nothing booked'", async () => {
  const b = (id: string, petId: string, scheduledAt: string) => ({ id, number: id, status: "confirmed", scheduledAt, pet: { id: petId, name: "Cici" }, branch: { id: "b", name: "Pawship Timur" }, service: { name: "Full Groom" } });
  bookings = [b("late", PET, "2027-01-05T03:00:00.000Z"), b("soon", PET, "2026-12-31T03:00:00.000Z"), b("other", "x", "2026-12-30T03:00:00.000Z")];
  const r = await getNextBookings(USER, [PET]);
  assert.deepEqual((r as any[]).map((x) => x.id), ["soon", "late"]);
  assert.deepEqual((r as any[])[0], { id: "soon", number: "soon", petId: PET, scheduledAt: "2026-12-31T03:00:00.000Z", service: "Full Groom", branch: "Pawship Timur", status: "confirmed" });
  entries.clear();
  bookingsDown = true;
  assert.equal(await getNextBookings(USER, [PET]), "unavailable");
});

const BLOCKED = { success: false, code: "pet_has_active_membership", memberships: [{ name: "EXPLORER", until: "2027-01-24T16:59:59.999Z" }] };
const running = (status: string) => ({ status, plan: { name: "EXPLORER" }, endDate: "2027-01-24T16:59:59.999Z" });

test("remove a pet with a running membership: Buloo's 409 is passed on with plan and end date", async () => {
  cards = [running("active")];
  assert.deepEqual(await bulooArchivePet(USER, PET), { status: 409, body: BLOCKED });
  cards = [];
  assert.equal((await bulooArchivePet(USER, PET)).status, 200);
});

test("local mode: every running card blocks; ended cards, owner cards and a Buloo that is down do not", async () => {
  for (const s of ["active", "scheduled", "paused", "awaiting_payment"]) {
    cards = [running(s)];
    assert.deepEqual(await membershipBlocksRemoval(USER, PET), { status: 409, body: BLOCKED }, s);
  }
  for (const c of [[running("expired")], [], "down"] as const) {
    cards = c as any;
    assert.equal(await membershipBlocksRemoval(USER, PET), null);
  }
  cards = [];
});
