// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EBOOK_PRICE,
  OFFER_MS,
  MESSAGES,
  newOfferEnd,
  nextClientStatus,
  orderCode,
  ORDER_ID,
  parseChecklist,
  parseOrder,
  priceFor,
  readOffer,
  signOffer,
  wibTime,
} from "../../src/lib/ebook.ts";

const NOW = Date.UTC(2026, 11, 23, 3, 0, 0); // 10.00 WIB

test("offer cookie round-trips and refuses changes", () => {
  const ends = NOW + OFFER_MS;
  const c = signOffer(ends);
  assert.equal(readOffer(c), ends);
  const [v, mac] = c.split(".");
  assert.equal(readOffer(`${Number(v) + 3600e3}.${mac}`), null, "a later end time with the old signature");
  assert.equal(readOffer(`${v}.x${mac.slice(1)}`), null);
  for (const bad of [undefined, null, "", "abc", "123.456", `${v}`]) assert.equal(readOffer(bad as any), null);
});

test("first visit: 24 hours, and the page can only shorten it", () => {
  assert.equal(newOfferEnd(NOW), NOW + OFFER_MS);
  assert.equal(newOfferEnd(NOW, NOW + 3 * 3600e3), NOW + 3 * 3600e3, "earlier end kept in localStorage");
  assert.equal(newOfferEnd(NOW, NOW - 3600e3), NOW - 3600e3, "already expired stays expired");
  assert.equal(newOfferEnd(NOW, NOW + 30 * OFFER_MS), NOW + OFFER_MS, "never longer than 24 hours");
  assert.equal(newOfferEnd(NOW, "nope"), NOW + OFFER_MS);
  assert.equal(newOfferEnd(NOW, 0), NOW + OFFER_MS);
});

test("price is Rp 49.000 only while an offer runs", () => {
  assert.deepEqual(priceFor([NOW + 1000], NOW), { total: EBOOK_PRICE.today, offerEndsAt: NOW + 1000 });
  assert.deepEqual(priceFor([NOW - 1], NOW), { total: EBOOK_PRICE.normal, offerEndsAt: null });
  assert.deepEqual(priceFor([null, undefined], NOW), { total: EBOOK_PRICE.normal, offerEndsAt: null });
  // the checklist on another phone still counts
  assert.equal(priceFor([null, NOW + 5000], NOW).total, EBOOK_PRICE.today);
  assert.equal(priceFor([NOW + 100, NOW + 5000], NOW).offerEndsAt, NOW + 5000);
});

test("the page never moves an order backwards or out of paid", () => {
  assert.equal(nextClientStatus("waiting_payment", "waiting_check"), "waiting_check");
  assert.equal(nextClientStatus("waiting_check", "waiting_payment"), "waiting_check", "going back to fix details");
  assert.equal(nextClientStatus("paid", "waiting_payment"), "paid");
  assert.equal(nextClientStatus("paid", "waiting_check"), "paid");
  assert.equal(nextClientStatus("cancelled", "waiting_check"), "cancelled");
});

test("order codes", () => {
  for (let i = 0; i < 200; i++) assert.match(orderCode(), ORDER_ID);
  assert.doesNotMatch("PB-ABC1O", ORDER_ID);
});

test("checklist payload", () => {
  const ok = parseChecklist({
    type: "checklist",
    customer: { name: "  Mina  ", whatsapp: "0812 3456 7890", city: "Surabaya" },
    pet: { species: "dog", age: "0-3m" },
    marketing_consent: true,
    source: { page: "x", utm_source: "instagram", utm_medium: "bio", evil: "1" },
  });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.value.whatsapp, "+6281234567890");
    assert.equal(ok.value.name, "Mina");
    assert.deepEqual(ok.value.source, { page: "landing-anjing-baru", utm_source: "instagram", utm_medium: "bio" });
    assert.equal(ok.value.consent, true);
  }
  assert.deepEqual(parseChecklist({ customer: { name: "A", whatsapp: "123", city: "X" }, pet: { age: "0-3m" } }), { ok: false, field: "whatsapp" });
  assert.deepEqual(parseChecklist({ customer: { name: "A", whatsapp: "081234567890", city: "X" }, pet: { age: "old" } }), { ok: false, field: "age" });
  const notTicked = parseChecklist({ customer: { name: "A", whatsapp: "081234567890", city: "X" }, pet: { age: "1y+" }, marketing_consent: "yes" });
  assert.ok(notTicked.ok && notTicked.value.consent === false, "only a real true counts as consent");
});

test("order payload ignores prices from the page", () => {
  const body = {
    type: "order",
    order_id: "PB-7K2MQ",
    order_key: "a".repeat(32),
    customer: { name: "Mina", whatsapp: "+62 812 3456 7890", email: "Mina@Mail.com" },
    items: [{ price: 1, qty: 1 }],
    total: 1,
    status: "waiting_payment",
  };
  const p = parseOrder(body);
  assert.ok(p.ok);
  if (p.ok) {
    assert.equal(p.value.email, "mina@mail.com");
    assert.equal("total" in p.value, false);
  }
  assert.deepEqual(parseOrder({ ...body, status: "paid" }), { ok: false, field: "status" });
  assert.deepEqual(parseOrder({ ...body, order_id: "PB-1" }), { ok: false, field: "order_id" });
  assert.deepEqual(parseOrder({ ...body, order_key: "short" }), { ok: false, field: "order_key" });
  assert.deepEqual(parseOrder({ ...body, customer: { ...body.customer, email: "x@y" } }), { ok: false, field: "email" });
});

test("reminder message uses WIB time", () => {
  assert.deepEqual(wibTime(Date.UTC(2026, 11, 23, 7, 30), NOW), { clock: "14.30", day: "hari ini" });
  assert.deepEqual(wibTime(Date.UTC(2026, 11, 23, 18, 0), NOW), { clock: "01.00", day: "besok" });
  const m = MESSAGES.reminder("Mina Sari", Date.UTC(2026, 11, 23, 7, 30), NOW);
  assert.match(m, /^Halo Mina! /);
  assert.match(m, /sampai jam 14\.30 hari ini\. Setelah itu Rp 199\.000\./);
  assert.match(m, /Balas STOP/);
});
