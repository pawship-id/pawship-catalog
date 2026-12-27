/**
 * LL-046 / keputusan BO 26 Des 2026: semua customer & pet harus ada di Buloo.
 * Skrip sekali jalan: akun retail + pet yang sudah ada di website dikirim ke
 * Buloo tanpa menunggu user login. HANYA MENAMBAH, tidak menghapus/menimpa:
 *
 *   - Akun belum tersambung → connectBuloo (aturan K1 yang sama dengan login):
 *       verifiedEmail = email hanya kalau emailVerifiedAt terisi, phoneVerified = !!phoneVerifiedAt.
 *       Email & WA belum terbukti → dilewati ("belum terbukti").
 *       needs_shop (email_mismatch / duplicate_phone / email_taken) → tidak dipaksa, dicatat.
 *   - Akun tersambung → setiap pet tanpa bulooPetId: nama + jenis sama dengan pet
 *     di Buloo → disambungkan (hanya bulooPetId yang diisi), selain itu dibuat di
 *     Buloo (dengan atau tanpa berat).
 *   - Aman diulang: Idempotency-Key pw-cust-<userId>… / pw-pet-<petId>, dan yang
 *     sudah punya bulooCustomerId / bulooPetId dilewati.
 *   - Jeda ±600 ms antar request ke Buloo, 429 → tunggu Retry-After.
 *
 * Dry run (default, hanya baca):  npm run backfill:buloo
 * Tulis:                          npm run backfill:buloo -- --apply
 * Satu akun dulu:                 npm run backfill:buloo -- --user <id|email>
 * Batasi jumlah akun:             npm run backfill:buloo -- --limit 20
 *
 * Laporan: stdout + scripts/output/buloo-backfill-<waktu>-<dry|apply>.csv
 * (folder itu di .gitignore). Email & nomor disamarkan.
 */
const fs = require("fs");
const path = require("path");
const { mongoose, dbConnect } = require("./_bootstrap");
const { backfillPets, bulooEnabled, bulooFetch, BulooError, configureBuloo, connectBuloo } = require("@/lib/buloo");
const { decideLookup } = require("@/lib/buloo-map");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const ONLY_USER = opt("--user");
const LIMIT = Number(opt("--limit")) || 0;

const maskEmail = (e) => {
  if (!e || !e.includes("@")) return e ? "***" : "";
  const [local, domain] = e.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
};
const maskPhone = (p) => (p ? (p.length > 9 ? `${p.slice(0, 6)}****${p.slice(-3)}` : "****") : "");
const errText = (e) => (e instanceof BulooError ? `${e.code}${e.requestId ? ` (${e.requestId})` : ""}` : String(e?.message || e));

(async () => {
  if (!bulooEnabled()) {
    console.error("BULOO_API_URL / BULOO_API_KEY belum diisi di .env");
    process.exit(1);
  }
  configureBuloo({ minGapMs: 600, retry429: true });
  await dbConnect();
  const db = mongoose.connection;

  // which Buloo tenant: printed so nobody runs a test key against production data by mistake (or the other way round)
  const { data: ping } = await bulooFetch("/ping");
  console.log(`${APPLY ? "✍️  APPLY" : "👀 DRY RUN (tidak menulis apa-apa)"}`);
  console.log(`DB: ${process.env.MONGODB_DATABASE_NAME} · Buloo: ${ping.tenant.name} (${ping.tenant.code}), key ${ping.client.environment}\n`);

  const filter = { role: "retail", deleted: { $ne: true } };
  if (ONLY_USER) {
    if (mongoose.Types.ObjectId.isValid(ONLY_USER)) filter._id = new mongoose.Types.ObjectId(ONLY_USER);
    else filter.email = ONLY_USER.trim().toLowerCase();
  }
  let cursor = db
    .collection("users")
    .find(filter)
    .project({ fullName: 1, email: 1, phoneNumber: 1, emailVerifiedAt: 1, phoneVerifiedAt: 1, bulooCustomerId: 1 })
    .sort({ createdAt: 1 });
  if (LIMIT) cursor = cursor.limit(LIMIT);
  const users = await cursor.toArray();
  console.log(`${users.length} akun retail\n`);

  const rows = [];
  for (const [i, u] of users.entries()) {
    const userId = String(u._id);
    const row = { userId, email: maskEmail(u.email), phone: maskPhone(u.phoneNumber), status: "", detail: "", petsLocal: 0, linked: 0, sent: 0, sentWithoutWeight: 0, failed: 0 };
    row.petsLocal = await db.collection("pets").countDocuments({ ownerId: u._id, bulooPetId: { $exists: false } });
    let customerId = u.bulooCustomerId || null;

    try {
      if (!customerId) {
        const verifiedEmail = u.emailVerifiedAt ? u.email : null;
        const phoneVerified = !!u.phoneVerifiedAt;
        if (!verifiedEmail && !phoneVerified) {
          row.status = "belum terbukti";
          row.detail = "email & WA belum terverifikasi";
        } else if (!APPLY) {
          // read only: the same K1 decision connectBuloo makes, without creating or writing anything
          const { data: found } = await bulooFetch(`/customers/lookup?phone=${encodeURIComponent(u.phoneNumber || "")}`);
          const d = decideLookup(found, { phoneVerified, verifiedEmail });
          if (d.action === "link") {
            row.status = "akan: linked";
            customerId = d.customerId;
          } else if (d.action === "create") {
            row.status = "akan: created";
            customerId = null; // no Buloo pets yet
            Object.assign(row, await backfillPets(userId, null, { apply: false }));
          } else {
            row.status = `needs_shop: ${d.reason}`;
          }
        } else {
          const r = await connectBuloo({ userId, name: u.fullName, phone: u.phoneNumber, verifiedEmail, phoneVerified, context: "page", syncPets: false });
          if (r.status === "linked") {
            row.status = r.created ? "created" : "linked";
            customerId = r.customerId;
          } else if (r.status === "needs_shop") {
            row.status = `needs_shop: ${r.reason}`;
          } else {
            row.status = "error";
            row.detail = `${r.reason}${r.requestId ? ` (${r.requestId})` : ""}`;
          }
        }
      } else {
        row.status = "sudah tersambung";
      }

      if (customerId) {
        const p = await backfillPets(userId, customerId, { apply: APPLY });
        Object.assign(row, { linked: p.linked, sent: p.sent, sentWithoutWeight: p.sentWithoutWeight, failed: p.failed });
        if (p.errors.length) row.detail = [row.detail, ...p.errors].filter(Boolean).join("; ");
      }
    } catch (e) {
      row.status = row.status ? `${row.status} + error` : "error";
      row.detail = [row.detail, errText(e)].filter(Boolean).join("; ");
    }

    rows.push(row);
    const pets = row.petsLocal ? ` · pet: ${row.linked} disambung, ${row.sent} ${APPLY ? "terkirim" : "akan dikirim"} (${row.sentWithoutWeight} tanpa berat)${row.failed ? `, ${row.failed} gagal` : ""}` : "";
    console.log(`[${i + 1}/${users.length}] ${row.email} ${row.phone} → ${row.status}${row.detail ? ` (${row.detail})` : ""}${pets}`);
  }

  // summary
  const by = {};
  for (const r of rows) by[r.status] = (by[r.status] || 0) + 1;
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  console.log("\n── Ringkasan ──");
  for (const [k, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(28)} ${n}`);
  console.log(`  pet ${APPLY ? "terkirim" : "akan dikirim"}: ${sum("sent")} (tanpa berat: ${sum("sentWithoutWeight")}) · disambung: ${sum("linked")} · gagal: ${sum("failed")}`);
  const waiting = rows.filter((r) => !/linked|created|tersambung/.test(r.status)).reduce((n, r) => n + r.petsLocal, 0);
  console.log(`  pet yang menunggu (akun belum tersambung): ${waiting}`);

  const outDir = path.join(__dirname, "../../../scripts/output");
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `buloo-backfill-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${APPLY ? "apply" : "dry"}.csv`);
  const cols = ["userId", "email", "phone", "status", "detail", "petsLocal", "linked", "sent", "sentWithoutWeight", "failed"];
  const csv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  fs.writeFileSync(out, [cols.join(","), ...rows.map((r) => cols.map((c) => csv(r[c])).join(","))].join("\n"));
  console.log(`\nCSV: ${path.relative(process.cwd(), out)}`);

  await mongoose.disconnect();
})().catch(async (e) => {
  console.error("backfill:buloo gagal:", errText(e));
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
