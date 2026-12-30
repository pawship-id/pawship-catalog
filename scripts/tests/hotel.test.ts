// Run: npm run test:unit — hotel request rules, Buloo photo addresses and grooming history (tes staging BO 29 Des 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { carePlanFor, hotelProblem, surabayaDay } from "../../src/lib/hotel.ts";
import { bulooPhotoUrl, visitsFromBuloo } from "../../src/lib/buloo-map.ts";
import { formatLeadTime } from "../../src/lib/helpers/product.ts";
import { MESSAGES } from "../../src/lib/i18n/messages.ts";

const TODAY = "2026-12-30";
const ok = { pets: 1, branch: "barat", checkIn: "2026-12-30", checkOut: "2027-01-02" };

test("hotel: a complete request is ready, today included", () => assert.equal(hotelProblem(ok, TODAY), null));

test("hotel: missing pet, branch or wrong dates are named", () => {
  assert.equal(hotelProblem({ ...ok, pets: 0 }, TODAY), "pick_pet");
  assert.equal(hotelProblem({ ...ok, branch: null }, TODAY), "pick_branch");
  assert.equal(hotelProblem({ ...ok, checkIn: "" }, TODAY), "bad_dates");
  assert.equal(hotelProblem({ ...ok, checkOut: ok.checkIn }, TODAY), "bad_dates");
  assert.equal(hotelProblem({ ...ok, checkIn: "2027-01-05" }, TODAY), "bad_dates");
  // BO's case: a past date was counted as "28 malam"
  assert.equal(hotelProblem({ ...ok, checkIn: "2026-12-05" }, TODAY), "past_date");
  assert.equal(hotelProblem({ ...ok, checkOut: "2027-06-01" }, TODAY), "too_long");
});

test("hotel: 'today' is the day in Surabaya, not UTC", () => {
  assert.equal(surabayaDay(0, Date.parse("2026-12-29T18:00:00Z")), "2026-12-30");
  assert.equal(surabayaDay(1, Date.parse("2026-12-29T16:00:00Z")), "2026-12-30");
});

test("hotel: care plan in Bahasa and English", () => {
  const pets = [{ name: "Mochi", food: { times: [] }, allergies: ["sapi"], severeAllergies: ["sapi"], meds: undefined }] as any;
  assert.equal(carePlanFor(pets, "id")[0].text, "Mochi: alergi sapi (berat)");
  assert.equal(carePlanFor(pets, "en")[0].text, "Mochi: allergic to sapi (severe)");
});

test("photo: localhost addresses go to the Buloo API host, others stay", () => {
  const api = "https://api.example.test/v1";
  assert.equal(bulooPhotoUrl({ url: "http://localhost:5000/media/a/b.jpg" } as any, api), "https://api.example.test/media/a/b.jpg");
  assert.equal(bulooPhotoUrl({ url: "https://cdn.example.test/b.jpg" } as any, api), "https://cdn.example.test/b.jpg");
  assert.equal(bulooPhotoUrl(null, api), undefined);
});

test("grooming history: newest first, 'since' is the first visit", () => {
  const v = visitsFromBuloo({
    count: 2,
    items: [
      { bookingId: "b1", date: "2026-11-02" },
      { bookingId: "b2", date: "2026-12-19", service: "Full grooming", branch: { id: "x", name: "Timur" } },
    ],
  });
  assert.deepEqual(v.items.map((i) => i.id), ["b2", "b1"]);
  assert.equal(v.since, "2026-11-02");
  assert.equal(v.items[0].branch, "Timur");
  assert.deepEqual(visitsFromBuloo({ count: 0, items: [] }), { count: 0, since: undefined, items: [] });
});

test("lead time follows the language", () => {
  assert.equal(formatLeadTime("2-3"), "2–3 weeks");
  assert.equal(formatLeadTime("2-3", "id"), "2–3 minggu");
  assert.equal(formatLeadTime("7 - 10 Working Days weeks", "id"), "7–10 hari kerja");
});

test("translations: both languages use the same {placeholders}", () => {
  const vars = (s: string) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join();
  for (const k of Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[]) assert.equal(vars(MESSAGES.id[k]), vars(MESSAGES.en[k]), k);
});
