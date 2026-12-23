/**
 * E-book landing page: constants, display helpers and WhatsApp message
 * templates. Safe in the browser (the admin page uses it). Server logic is in
 * ebook.ts / ebook-server.ts.
 */
export const EBOOK_PATH = "/ebooks/panduan-pawrent-baru";
export const EBOOK_PAGE = "landing-anjing-baru";
export const EBOOK_PRODUCT = { sku: "EBOOK-PAWRENT-BUNDLE", name: "Panduan Pawrent Pemula + checklist" } as const;
export const EBOOK_PRICE = { today: 49000, normal: 199000 } as const;
/** WhatsApp number for e-book orders (0815-8843-760), digits only. */
export const EBOOK_WHATSAPP = "628158843760";

export const OFFER_MS = 24 * 60 * 60 * 1000;
export const OFFER_COOKIE = "pw_ebook_offer";
/** The cookie outlives the offer, so an expired visitor stays at the normal price. */
export const OFFER_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
/** Download links: valid this long after they are made, for this many downloads. */
export const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const LINK_MAX_DOWNLOADS = 20;

export const PET_AGES = ["not_home", "0-3m", "3-6m", "6-12m", "1y+", "unknown"] as const;
export const ORDER_ID = /^PB-[A-HJ-NP-Z2-9]{5}$/;

export type ClientStatus = "waiting_payment" | "waiting_check" | "waiting_confirmation";
export type OrderStatus = ClientStatus | "paid" | "cancelled";
export const ORDER_STATUSES: OrderStatus[] = ["waiting_payment", "waiting_check", "waiting_confirmation", "paid", "cancelled"];

// ---- Display ----

export const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");

/** "14.30 hari ini" / "09.00 besok" in Surabaya time (WIB), for the reminder message. */
export function wibTime(ms: number, now = Date.now()) {
  const f = (d: number) => new Date(d + 7 * 3600e3).toISOString();
  const t = f(ms), today = f(now).slice(0, 10), tomorrow = f(now + 864e5).slice(0, 10);
  const day = t.slice(0, 10) === today ? "hari ini" : t.slice(0, 10) === tomorrow ? "besok" : t.slice(0, 10).split("-").reverse().join("/");
  return { clock: `${t.slice(11, 13)}.${t.slice(14, 16)}`, day };
}

/** Hour of day in WIB, 0–23. Reminders go out only 09.00–20.00. */
export const wibHour = (now = Date.now()) => new Date(now + 7 * 3600e3).getUTCHours();

export const waLink = (e164: string, message: string) => `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  waiting_payment: "Waiting for payment",
  waiting_check: "Proof sent: check payment",
  waiting_confirmation: "Waiting: send QRIS on WhatsApp",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const AGE_LABEL: Record<string, string> = {
  not_home: "Belum pulang",
  "0-3m": "< 3 bulan",
  "3-6m": "3–6 bulan",
  "6-12m": "6–12 bulan",
  "1y+": "> 1 tahun",
  unknown: "Nggak tahu",
};

// ---- WhatsApp messages tim Pawship sends by hand (handoff: pesan-whatsapp.md) ----

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

export const MESSAGES = {
  /** 1. About 4 hours before the price goes up. Only with consent, no order yet, once, 09.00–20.00 WIB. */
  reminder: (name: string, endsMs: number, now = Date.now()) => {
    const { clock, day } = wibTime(endsMs, now);
    return [
      `Halo ${first(name)}! Checklist-nya sudah dibuka? 🐾`,
      "",
      "Checklist kasih tahu apa. Bukunya kasih tahu caranya.",
      "",
      `Harga ${rupiah(EBOOK_PRICE.today)} berlaku sampai jam ${clock} ${day}. Setelah itu ${rupiah(EBOOK_PRICE.normal)}.`,
      "",
      `https://pawship.id${EBOOK_PATH}?utm_source=whatsapp&utm_medium=reminder#buku`,
      "",
      "Nggak mau dapat pesan kayak gini lagi? Balas STOP ya.",
    ].join("\n");
  },
  /** 2. Proof of transfer received (check the money before going on). */
  proofReceived: (name: string) =>
    `Makasih ${first(name)}, buktinya sudah kami terima. Kami cek dulu pembayarannya ya, nanti link bukunya kami kirim ke sini dan ke emailmu.`,
  /** 3. Payment arrived: send the download link. */
  paid: (name: string, link: string) =>
    [
      `Pembayaranmu sudah masuk, ${first(name)}! Ini link bukunya: ${link}`,
      "",
      "Mulai dari halaman yang paling kamu butuhkan dulu. Kalau di Surabaya, ada potongan 10% grooming pertama, kodenya PawrentSBY 🐾",
    ].join("\n"),
  /** 4. Payment not found. */
  notFound: (name: string, orderId: string) =>
    `Halo ${first(name)}, pembayaran untuk pesanan ${orderId} belum kami temukan. Boleh kirim bukti yang kelihatan jam, nominal, dan nomor referensinya?`,
  /** 5. Ordered, no proof yet (reply, or once the next day). */
  noProof: (name: string, orderId: string, total: number) =>
    `Halo ${first(name)}, pesanan ${orderId} masih kami simpan dengan harga ${rupiah(total)}. Kalau sudah bayar, kirim bukti transfernya ke sini ya.`,
};
