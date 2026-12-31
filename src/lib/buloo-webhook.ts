/**
 * LL-046 (PLAN §2c): Buloo webhook. Signature check + event handling, with the
 * side effects passed in (`WebhookDeps`) so it is unit tested without Next or
 * MongoDB (scripts/tests/buloo-webhook.test.ts). The route only wires real deps.
 *
 * Header `X-Buloo-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "${t}.${rawBody}">`.
 * The body holds ids only: data is always read again from Buloo, never taken from the event.
 * Events also come for the website's own changes and may arrive out of order: clearing a
 * cache and reading again is right in every case.
 */
import crypto from "crypto";

export const WEBHOOK_TOLERANCE_S = 300;

export function verifyBulooSignature(rawBody: string, header: string | null, secret: string, nowSec = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(nowSec - t) > WEBHOOK_TOLERANCE_S) return false;
  if (!/^[a-f0-9]+$/i.test(parts.v1 || "")) return false;
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"), "hex");
  const got = Buffer.from(parts.v1, "hex");
  return expected.length === got.length && crypto.timingSafeEqual(expected, got);
}

/** For tests and local checks: the header Buloo would send. */
export const signBulooBody = (rawBody: string, secret: string, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex")}`;

export type BulooWebhookEvent = {
  id: string;
  type: string;
  occurredAt?: string;
  tenantId?: string;
  data?: {
    customer?: { id: string; updatedAt?: string };
    pet?: { id: string; customerId?: string; updatedAt?: string };
    booking?: { id: string; petId?: string; customerId?: string };
    membership?: { id: string; customerId?: string; petId?: string | null };
    fields?: string[];
    mergedInto?: string | null;
  };
};

export type WebhookDeps = {
  /** BULOO_WEBHOOK_SECRET (never logged) */
  secret: string | undefined;
  nowSec?: () => number;
  revalidate: (tag: string) => void;
  /** "new": process it; "duplicate": already processed (or being processed right now) */
  claimEvent: (e: { eventId: string; type: string; occurredAt?: Date }) => Promise<"new" | "duplicate">;
  markProcessed: (eventId: string) => Promise<void>;
  /** keep the error and leave it unprocessed, so Buloo's retry is handled again */
  markFailed: (eventId: string, error: string) => Promise<void>;
  /** public share slugs of a Buloo pet (pawship.id/<slug> is cached by slug) */
  slugsOfPet: (petId: string) => Promise<string[]>;
  getCustomer: (customerId: string) => Promise<{ name?: string | null; phone?: string | null }>;
  /** users.fullName (display copy) of the retail accounts linked to this customer */
  setName: (customerId: string, name: string) => Promise<void>;
  /** users.phoneNumber of the linked retail accounts (normalised, never taking another account's number) */
  setPhone: (customerId: string, phone: string) => Promise<void>;
  /** customer deleted in Buloo: unlink the accounts and flag them (accounts are kept) */
  unlinkRemoved: (customerId: string) => Promise<void>;
  log: (msg: string) => void;
};

export type WebhookResult = { status: number; body: Record<string, unknown> };

/** Tags of src/lib/buloo-data.ts (+ buloo:pet:<id>, cleared for completeness; reads are cached per customer). */
const tag = {
  customer: (id: string) => `buloo:customer:${id}`,
  pets: (customerId: string) => `buloo:pets:${customerId}`,
  pet: (id: string) => `buloo:pet:${id}`,
  grooms: (petId: string) => `buloo:grooms:${petId}`,
  bookings: (customerId: string) => `buloo:bookings:${customerId}`,
  memberships: (customerId: string) => `buloo:memberships:${customerId}`,
  slug: (s: string) => `buloo:slug:${s}`,
};

export async function handleBulooWebhook(raw: string, signature: string | null, deps: WebhookDeps): Promise<WebhookResult> {
  if (!deps.secret) {
    deps.log("BULOO_WEBHOOK_SECRET is not set");
    return { status: 500, body: { ok: false, code: "not_configured" } };
  }
  const now = deps.nowSec ? deps.nowSec() : Date.now() / 1000;
  if (!verifyBulooSignature(raw, signature, deps.secret, now)) return { status: 400, body: { ok: false, code: "bad_signature" } };

  let event: BulooWebhookEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return { status: 400, body: { ok: false, code: "bad_body" } };
  }
  if (!event?.id || !event.type) return { status: 400, body: { ok: false, code: "bad_body" } };
  if (event.type === "ping") return { status: 200, body: { ok: true } };

  const occurredAt = event.occurredAt && !Number.isNaN(Date.parse(event.occurredAt)) ? new Date(event.occurredAt) : undefined;
  if ((await deps.claimEvent({ eventId: event.id, type: event.type, occurredAt })) === "duplicate") {
    return { status: 200, body: { ok: true, duplicate: true } };
  }

  try {
    await processEvent(event, deps);
    await deps.markProcessed(event.id);
    return { status: 200, body: { ok: true } };
  } catch (e: any) {
    const error = String(e?.message || e).slice(0, 300);
    deps.log(`${event.type} ${event.id} failed: ${error}`);
    await deps.markFailed(event.id, error).catch(() => {});
    return { status: 500, body: { ok: false, code: "processing_failed" } }; // Buloo retries 1m → 5m → 30m → 2h → 12h
  }
}

async function processEvent(event: BulooWebhookEvent, deps: WebhookDeps) {
  const d = event.data || {};
  switch (event.type) {
    case "customer.updated": {
      const id = d.customer?.id;
      if (!id) return;
      deps.revalidate(tag.customer(id));
      const fields = d.fields;
      const wantsName = !fields || fields.includes("name");
      const wantsPhone = !fields || fields.includes("phone");
      if (!wantsName && !wantsPhone) return;
      const c = await deps.getCustomer(id); // ids only in the body: read the current values
      if (wantsName && c.name?.trim()) await deps.setName(id, c.name.trim());
      if (wantsPhone && c.phone) await deps.setPhone(id, c.phone);
      return;
    }
    case "customer.removed": {
      const id = d.customer?.id;
      if (!id) return;
      deps.revalidate(tag.customer(id));
      deps.revalidate(tag.pets(id));
      await deps.unlinkRemoved(id); // mergedInto is always null
      return;
    }
    case "pet.created":
    case "pet.updated":
    case "pet.archived":
    case "pet.unarchived": {
      const pet = d.pet;
      if (!pet?.id) return;
      deps.revalidate(tag.pet(pet.id));
      if (pet.customerId) deps.revalidate(tag.pets(pet.customerId));
      for (const s of await deps.slugsOfPet(pet.id)) deps.revalidate(tag.slug(s));
      return;
    }
    case "booking.rescheduled":
      if (d.booking?.customerId) return deps.revalidate(tag.bookings(d.booking.customerId));
      return deps.log(`${event.type} ${event.id} received without a customer`);
    case "booking.status_changed":
      if (d.booking?.customerId) deps.revalidate(tag.bookings(d.booking.customerId));
      // a booking holds, uses or releases membership quota
      if (d.booking?.customerId) deps.revalidate(tag.memberships(d.booking.customerId));
      // a finished groom joins the pet's history
      if (d.booking?.petId) return deps.revalidate(tag.grooms(d.booking.petId));
      return deps.log(`${event.type} ${event.id} received without a pet`);
    case "membership.changed":
      if (d.membership?.customerId) return deps.revalidate(tag.memberships(d.membership.customerId));
      return deps.log(`${event.type} ${event.id} received without a customer`);
    default:
      // other booking.* events and anything new: not used by the website yet
      deps.log(`${event.type} ${event.id} received, not used`);
  }
}
