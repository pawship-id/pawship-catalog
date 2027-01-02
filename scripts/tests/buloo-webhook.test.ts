// Run: npm run test:unit — Buloo webhook handler (route logic) with fake deps, fake secret.
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleBulooWebhook, signBulooBody, type WebhookDeps } from "../../src/lib/buloo-webhook.ts";

const SECRET = "whsec_fake_for_tests";
const NOW = 1_800_000_000;

/** In-memory stand-ins for BulooEvent, users and Buloo. */
function fakeDeps(over: Partial<WebhookDeps> = {}) {
  const events = new Map<string, { processed: boolean; error?: string }>();
  const users = [{ bulooCustomerId: "c1", phoneNumber: "+6281200000001", fullName: "Old", linkIssue: undefined as string | undefined }];
  const calls = { revalidated: [] as string[], processed: 0, getCustomer: 0 };
  const deps: WebhookDeps = {
    secret: SECRET,
    nowSec: () => NOW,
    revalidate: (t) => calls.revalidated.push(t),
    async claimEvent({ eventId }) {
      const e = events.get(eventId);
      if (!e) return events.set(eventId, { processed: false }), "new";
      if (!e.processed && e.error) return (e.error = undefined), "new"; // failed before: handle the retry
      return "duplicate";
    },
    async markProcessed(id) {
      events.get(id)!.processed = true;
      calls.processed++;
    },
    async markFailed(id, error) {
      events.get(id)!.error = error;
    },
    async slugsOfPet(petId) {
      return petId === "p1" ? ["mochi"] : [];
    },
    async getCustomer() {
      calls.getCustomer++;
      return { name: "Sarah Baru", phone: "081299990000" };
    },
    async setName(cid, name) {
      users.filter((u) => u.bulooCustomerId === cid).forEach((u) => (u.fullName = name));
    },
    async setPhone(cid, phone) {
      // the route normalises 08… → +62…; same rule here
      users.filter((u) => u.bulooCustomerId === cid).forEach((u) => (u.phoneNumber = phone.replace(/^0/, "+62")));
    },
    async unlinkRemoved(cid) {
      users.filter((u) => u.bulooCustomerId === cid).forEach((u) => ((u.bulooCustomerId = undefined as any), (u.linkIssue = "customer_removed")));
    },
    log: () => {},
    ...over,
  };
  return { deps, calls, users, events };
}

const send = (deps: WebhookDeps, event: object, sig?: (raw: string) => string) => {
  const raw = JSON.stringify(event);
  return handleBulooWebhook(raw, sig ? sig(raw) : signBulooBody(raw, SECRET, NOW), deps);
};

const petUpdated = { id: "evt_1", type: "pet.updated", occurredAt: "2026-12-27T10:00:00.000Z", data: { pet: { id: "p1", customerId: "c1" }, fields: ["name"] } };

test("webhook: correct signature → 200", async () => {
  const { deps } = fakeDeps();
  assert.equal((await send(deps, petUpdated)).status, 200);
});

test("webhook: wrong signature → 400, nothing processed", async () => {
  const { deps, calls } = fakeDeps();
  const r = await send(deps, petUpdated, (raw) => signBulooBody(raw, "whsec_wrong", NOW));
  assert.equal(r.status, 400);
  assert.deepEqual(calls.revalidated, []);
  // body changed after signing
  const raw = JSON.stringify(petUpdated);
  assert.equal((await handleBulooWebhook(raw + " ", signBulooBody(raw, SECRET, NOW), deps)).status, 400);
});

test("webhook: timestamp older than 5 minutes → 400", async () => {
  const { deps } = fakeDeps();
  assert.equal((await send(deps, petUpdated, (raw) => signBulooBody(raw, SECRET, NOW - 301))).status, 400);
  assert.equal((await send(deps, petUpdated, (raw) => signBulooBody(raw, SECRET, NOW - 299))).status, 200);
});

test("webhook: same event id twice → 200, processed once", async () => {
  const { deps, calls } = fakeDeps();
  assert.equal((await send(deps, petUpdated)).status, 200);
  const again = await send(deps, petUpdated);
  assert.equal(again.status, 200);
  assert.equal(again.body.duplicate, true);
  assert.equal(calls.processed, 1);
  assert.equal(calls.revalidated.filter((t) => t === "buloo:pets:c1").length, 1);
});

test("webhook: ping → 200 without claiming an event", async () => {
  const { deps, events } = fakeDeps();
  assert.equal((await send(deps, { id: "evt_ping", type: "ping", data: {} })).status, 200);
  assert.equal(events.size, 0);
});

test("webhook: pet.updated clears the pet tag, the customer's pets tag and the share page", async () => {
  const { deps, calls } = fakeDeps();
  await send(deps, petUpdated);
  assert.deepEqual(calls.revalidated.sort(), ["buloo:pet:p1", "buloo:pets:c1", "buloo:slug:mochi"]);
});

test("webhook: customer.updated with fields [phone] → users.phoneNumber updated from Buloo (GET), name untouched", async () => {
  const { deps, calls, users } = fakeDeps();
  const r = await send(deps, { id: "evt_2", type: "customer.updated", data: { customer: { id: "c1" }, fields: ["phone"] } });
  assert.equal(r.status, 200);
  assert.equal(calls.getCustomer, 1);
  assert.equal(users[0].phoneNumber, "+6281299990000");
  assert.equal(users[0].fullName, "Old");
  assert.ok(calls.revalidated.includes("buloo:customer:c1"));
  // other fields only: no extra read from Buloo
  await send(deps, { id: "evt_3", type: "customer.updated", data: { customer: { id: "c1" }, fields: ["addressDetail"] } });
  assert.equal(calls.getCustomer, 1);
});

test("webhook: customer.removed unlinks + flags the account and clears both tags", async () => {
  const { deps, calls, users } = fakeDeps();
  await send(deps, { id: "evt_4", type: "customer.removed", data: { customer: { id: "c1" }, mergedInto: null } });
  assert.equal(users[0].bulooCustomerId, undefined);
  assert.equal(users[0].linkIssue, "customer_removed");
  assert.deepEqual(calls.revalidated.sort(), ["buloo:customer:c1", "buloo:pets:c1"]);
});

test("webhook: booking / unknown types → 200, logged", async () => {
  const logs: string[] = [];
  const { deps } = fakeDeps({ log: (m) => logs.push(m) });
  assert.equal((await send(deps, { id: "evt_5", type: "booking.status_changed", data: {} })).status, 200);
  assert.equal((await send(deps, { id: "evt_6", type: "something.new", data: {} })).status, 200);
  assert.equal(logs.length, 2);
});

test("webhook: processing fails → 500, error kept; Buloo's retry is processed again", async () => {
  let fail = true;
  const { deps, events, users } = fakeDeps({
    async getCustomer() {
      if (fail) throw new Error("Buloo 503 timeout");
      return { name: "Sarah Baru", phone: "081299990000" };
    },
  });
  const ev = { id: "evt_7", type: "customer.updated", data: { customer: { id: "c1" }, fields: ["phone"] } };
  const r1 = await send(deps, ev);
  assert.equal(r1.status, 500);
  assert.match(events.get("evt_7")!.error || "", /timeout/);
  fail = false;
  const r2 = await send(deps, ev);
  assert.equal(r2.status, 200);
  assert.equal(r2.body.duplicate, undefined);
  assert.equal(users[0].phoneNumber, "+6281299990000");
});

test("webhook: secret not set → 500, secret never needed in the answer", async () => {
  const logs: string[] = [];
  const { deps } = fakeDeps({ secret: undefined, log: (m) => logs.push(m) });
  const r = await send(deps, petUpdated);
  assert.equal(r.status, 500);
  assert.equal(JSON.stringify(r.body).includes("whsec"), false);
  assert.match(logs[0], /not set/);
});

test("webhook: booking.status_changed → that pet's grooming history is read again", async () => {
  const { deps, calls } = fakeDeps();
  const r = await send(deps, { id: "evt_groom", type: "booking.status_changed", occurredAt: "2026-12-30T10:00:00.000Z", data: { booking: { id: "b1", petId: "p1", customerId: "c1", status: "done" } } });
  assert.equal(r.status, 200);
  assert.ok(calls.revalidated.includes("buloo:grooms:p1"));
});

test("webhook: membership.changed and booking.status_changed → the customer's memberships are read again", async () => {
  const { deps, calls } = fakeDeps();
  await send(deps, { id: "evt_m1", type: "membership.changed", data: { change: "issued", membership: { id: "m1", customerId: "c1", petId: "p1" } } });
  assert.deepEqual(calls.revalidated, ["buloo:memberships:c1"]);
  await send(deps, { id: "evt_m2", type: "booking.status_changed", data: { booking: { id: "b1", petId: "p1", customerId: "c2" } } });
  assert.ok(calls.revalidated.includes("buloo:memberships:c2"));
});

test("webhook: a booking that changes status or date → the customer's bookings are read again", async () => {
  const { deps, calls } = fakeDeps();
  await send(deps, { id: "evt_b1", type: "booking.status_changed", data: { booking: { id: "b1", petId: "p1", customerId: "c1" } } });
  await send(deps, { id: "evt_b2", type: "booking.rescheduled", data: { booking: { id: "b1", petId: "p1", customerId: "c2" } } });
  assert.ok(calls.revalidated.includes("buloo:bookings:c1"));
  assert.ok(calls.revalidated.includes("buloo:bookings:c2"));
});
