import crypto from "crypto";
import { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import { json } from "@/lib/auth-otp";
import { WA_VERIFICATION } from "@/lib/auth-config";
import { handleInboundWhatsApp } from "@/lib/wa-verify";

/**
 * LL-045: inbound WhatsApp messages → verify PAW-codes.
 *
 * O-11 (open) — which provider. Two shapes are accepted:
 *  1. WhatsApp Cloud API (Meta): GET handshake with WA_WEBHOOK_VERIFY_TOKEN,
 *     POST signed with X-Hub-Signature-256 using WA_APP_SECRET.
 *  2. Any other provider / relay: POST { from, text } with header
 *     `x-webhook-secret: WA_WEBHOOK_SECRET`.
 * Without either secret configured every POST is refused.
 */
export async function GET(req: NextRequest) {
  if (!WA_VERIFICATION) return new Response("Not found", { status: 404 });
  const p = req.nextUrl.searchParams;
  const token = process.env.WA_WEBHOOK_VERIFY_TOKEN;
  if (token && p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === token) {
    return new Response(p.get("hub.challenge") || "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  if (!WA_VERIFICATION) return json({ success: false, code: "disabled" }, 404);
  const raw = await req.text();

  const appSecret = process.env.WA_APP_SECRET;
  const relaySecret = process.env.WA_WEBHOOK_SECRET;
  const sig = req.headers.get("x-hub-signature-256");
  let trusted = false;
  if (appSecret && sig) {
    const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(raw).digest("hex");
    trusted = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } else if (relaySecret) {
    const given = req.headers.get("x-webhook-secret") || "";
    trusted = given.length === relaySecret.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(relaySecret));
  }
  if (!trusted) return json({ success: false }, 401);

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ success: false }, 400);
  }

  const messages: { from: string; text: string }[] = [];
  if (Array.isArray(body?.entry)) {
    for (const e of body.entry)
      for (const c of e?.changes || [])
        for (const m of c?.value?.messages || []) if (m?.type === "text") messages.push({ from: m.from, text: m.text?.body || "" });
  } else if (body?.from && typeof body?.text === "string") {
    messages.push({ from: String(body.from), text: body.text });
  }

  await dbConnect();
  let verified = 0;
  for (const m of messages) if (await handleInboundWhatsApp(m.from, m.text)) verified++;
  // always 200 so the provider does not retry ordinary chat messages
  return json({ success: true, verified });
}
