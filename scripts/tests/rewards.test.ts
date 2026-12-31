// Run: npm run test:unit — Buloo memberships → the home Rewards card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardsFromBuloo, type BulooBenefit, type BulooCard } from "../../src/lib/rewards.ts";

const NOW = Date.parse("2026-12-30T05:00:00.000Z");
const benefit = (b: Partial<BulooBenefit> = {}): BulooBenefit => ({
  id: "b1", label: "Gratis Grooming Basic", summary: "Gratis · 2× per bulan", quota: 2, remaining: 1, reserved: 1,
  lifetime: { remaining: null }, resetsAt: "2027-01-24T05:31:01.035Z", ...b,
});
const card = (c: Partial<BulooCard> = {}): BulooCard => ({
  id: "c1", number: "MBR-2026-0001", plan: { name: "EXPLORER RENEW" }, tier: { code: "EXPLORER", name: "EXPLORER", rank: 3 },
  status: "active", startDate: "2026-12-24T05:29:12.121Z", endDate: "2027-01-24T16:59:59.999Z", pause: null, benefits: [benefit()], ...c,
});
const map = (cards: BulooCard[], customerCards: BulooCard[] = []) => cardsFromBuloo({ petId: "p1", cards, customerCards }, NOW);

test("rewards: the documented answer → tier, validity and quota left (reserved already taken off)", () => {
  const [c] = map([card()]);
  assert.equal(c.name, "EXPLORER");
  assert.equal(c.status, "active");
  assert.equal(c.endsInDays, undefined);
  assert.deepEqual(c.benefits[0].quota, { left: 1, total: 2, reserved: 1, resetsAt: "2027-01-24T05:31:01.035Z" });
});

test("rewards: unlimited benefits have no counter; a cap for the whole card lowers what is left", () => {
  const [c] = map([card({ benefits: [benefit({ quota: null, remaining: null, reserved: null }), benefit({ remaining: 2, lifetime: { remaining: 0 } })] })]);
  assert.equal(c.benefits[0].quota, undefined);
  assert.equal(c.benefits[1].quota?.left, 0);
});

test("rewards: a cached active card past its end date is expired; an ending card counts the days", () => {
  assert.equal(map([card({ endDate: "2026-12-29T16:59:59.999Z" })])[0].status, "expired");
  assert.equal(map([card({ endDate: "2027-01-02T04:00:00.000Z" })])[0].endsInDays, 3);
});

test("rewards: running cards first by tier, expired only when alone, cancelled never", () => {
  const old = card({ id: "old", status: "expired", endDate: "2026-01-01T00:00:00.000Z" });
  const older = card({ id: "older", status: "expired", endDate: "2025-01-01T00:00:00.000Z" });
  const lite = card({ id: "lite", tier: { code: "LITE", name: "LITE", rank: 1 } });
  assert.deepEqual(map([old, card({ id: "next", status: "scheduled" }), lite], [card({ id: "own" })]).map((c) => c.id), ["own", "lite", "next"]);
  assert.equal(map([lite], [card({ id: "own" })])[0].shared, true);
  assert.deepEqual(map([older, old]).map((c) => c.id), ["old"]);
  assert.deepEqual(map([card({ status: "cancelled" })]), []);
});

test("rewards: a plan without a tier shows the plan name", () => {
  assert.equal(map([card({ tier: null, plan: { name: "Giveaway" } })])[0].name, "Giveaway");
});
