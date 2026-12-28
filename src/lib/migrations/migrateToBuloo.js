/**
 * LL-046 / PLAN-Website-Pawship-Data-dari-Buloo.md §5: pindahkan data customer
 * & pet yang HANYA ada di website ke Buloo, sebelum BULOO_DATA_SOURCE=buloo.
 *
 * HANYA MENAMBAH / mengisi yang kosong di Buloo. Isian staf tidak ditimpa:
 *   - alamat → addressDetail, hanya kalau Buloo belum punya;
 *   - pet tanpa bulooPetId → dibuat/disambung (jalur backfill yang sama);
 *   - vaksin & obat yang belum ada → ditambahkan ke medical (dikirim utuh);
 *   - appProfile (tag, makan, jalan, catatan, jam obat) → hanya kalau Buloo belum punya;
 *   - foto → diunduh dari Cloudinary (sebagai JPG), diunggah ke Buloo, hanya kalau Buloo belum punya;
 *   - slug share → share-slug dengan slug website sebagai preferred;
 *   - statistik share → pet_share_stats, peta id → pet_id_map (redirect URL lama).
 * Data website tidak diubah (selain penanda bulooMigratedAt, pet_id_map, pet_share_stats).
 * Akun belum tersambung dicatat; datanya dipindah saat tersambung (ensureMigrated).
 *
 * Dry run (default, hanya baca):  npm run migrate:to-buloo
 * Tulis:                          npm run migrate:to-buloo -- --apply
 * Cek setelah apply:              npm run migrate:to-buloo -- --verify
 * Satu akun / batasi:             --user <id|email>   --limit 20
 *
 * Laporan: stdout + scripts/output/buloo-migrate-<waktu>-<dry|apply|verify>.csv
 * (di .gitignore). Email & nomor disamarkan.
 */
const fs = require("fs");
const path = require("path");
const { mongoose, dbConnect } = require("./_bootstrap");
const { bulooEnabled, bulooFetch, BulooError, configureBuloo } = require("@/lib/buloo");
const { migrateUserToBuloo, verifyUserInBuloo } = require("@/lib/buloo-migrate");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const VERIFY = args.includes("--verify");
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const ONLY_USER = opt("--user");
const LIMIT = Number(opt("--limit")) || 0;
const MODE = VERIFY ? "verify" : APPLY ? "apply" : "dry";

const maskEmail = (e) => {
  if (!e || !e.includes("@")) return e ? "***" : "";
  const [local, domain] = e.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
};
const maskPhone = (p) => (p ? (p.length > 9 ? `${p.slice(0, 6)}****${p.slice(-3)}` : "****") : "");
const errText = (e) => (e instanceof BulooError ? `${e.code}${e.requestId ? ` (${e.requestId})` : ""}` : String(e?.message || e));

(async () => {
  if (APPLY && VERIFY) {
    console.error("Pilih salah satu: --apply atau --verify");
    process.exit(1);
  }
  if (!bulooEnabled()) {
    console.error("BULOO_API_URL / BULOO_API_KEY belum diisi di .env");
    process.exit(1);
  }
  configureBuloo({ minGapMs: 600, retry429: true });
  await dbConnect();
  const db = mongoose.connection;

  const { data: ping } = await bulooFetch("/ping");
  console.log({ dry: "👀 DRY RUN (tidak menulis apa-apa)", apply: "✍️  APPLY", verify: "🔍 VERIFY (hanya baca)" }[MODE]);
  console.log(`DB: ${process.env.MONGODB_DATABASE_NAME} · Buloo: ${ping.tenant.name} (${ping.tenant.code}), key ${ping.client.environment}\n`);

  const filter = { role: "retail", deleted: { $ne: true } };
  if (ONLY_USER) {
    if (mongoose.Types.ObjectId.isValid(ONLY_USER)) filter._id = new mongoose.Types.ObjectId(ONLY_USER);
    else filter.email = ONLY_USER.trim().toLowerCase();
  }
  let cursor = db.collection("users").find(filter).project({ email: 1, phoneNumber: 1, bulooCustomerId: 1, bulooLinkIssue: 1 }).sort({ createdAt: 1 });
  if (LIMIT) cursor = cursor.limit(LIMIT);
  const users = await cursor.toArray();
  console.log(`${users.length} akun retail\n`);

  const rows = [];
  let diffTotal = 0;
  for (const [i, u] of users.entries()) {
    const userId = String(u._id);
    const pets = await db.collection("pets").countDocuments({ ownerId: u._id });
    const base = { userId, email: maskEmail(u.email), phone: maskPhone(u.phoneNumber), pets };
    const head = `[${i + 1}/${users.length}] ${base.email} ${base.phone}`;
    try {
      if (!u.bulooCustomerId) {
        const status = u.bulooLinkIssue ? `needs_shop: ${u.bulooLinkIssue}` : "belum tersambung";
        rows.push({ ...base, status, pet: "", detail: pets ? `${pets} pet menunggu akun tersambung` : "" });
        console.log(`${head} → ${status}${pets ? ` (${pets} pet menunggu)` : ""}`);
        continue;
      }
      if (VERIFY) {
        const res = await verifyUserInBuloo(userId);
        const bad = res.filter((p) => p.diffs.length);
        diffTotal += bad.reduce((n, p) => n + p.diffs.length, 0);
        console.log(`${head} → ${bad.length ? `${bad.length} pet berbeda` : "cocok"}`);
        rows.push({ ...base, status: bad.length ? "beda" : "cocok", pet: "", detail: bad.length ? `${bad.length} pet berbeda` : "" });
        for (const p of res) {
          for (const d of p.diffs) console.log(`    ${p.pet}: ${d}`);
          rows.push({ ...base, status: p.diffs.length ? "beda" : "cocok", pet: p.pet, detail: p.diffs.join("; ") });
        }
        continue;
      }
      const r = await migrateUserToBuloo(userId, { apply: APPLY });
      const addr = { sent: "alamat dikirim", would_send: "alamat akan dikirim", buloo_has_one: "alamat: Buloo sudah punya", none: "" }[r.address];
      console.log(`${head} → ${r.status}${addr ? ` · ${addr}` : ""}${r.hiddenActive ? ` · ⚠️ ${r.hiddenActive} pet pernah dihapus di website tapi masih aktif di Buloo` : ""}`);
      rows.push({ ...base, status: r.status, pet: "", detail: [addr, r.hiddenActive ? `${r.hiddenActive} pet dihapus di website, aktif di Buloo` : "", ...r.errors].filter(Boolean).join("; ") });
      for (const p of r.pets) {
        const what = [p.actions.length ? `${APPLY ? "" : "akan: "}${p.actions.join(", ")}` : "tidak ada yang perlu dipindah", ...p.skipped.map((s) => `lewati: ${s}`)];
        console.log(`    ${p.name}: ${what.join(" · ")}`);
        rows.push({ ...base, status: r.status, pet: p.name, detail: what.join("; ") });
      }
    } catch (e) {
      rows.push({ ...base, status: "error", pet: "", detail: errText(e) });
      console.log(`${head} → error (${errText(e)})`);
    }
  }

  console.log("\n── Ringkasan ──");
  const by = {};
  for (const r of rows.filter((r) => !r.pet)) by[r.status] = (by[r.status] || 0) + 1;
  for (const [k, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(28)} ${n}`);
  if (VERIFY) console.log(`  total beda: ${diffTotal} (beda karena isian staf sudah ada lebih dulu memang tidak ditimpa)`);

  const outDir = path.join(__dirname, "../../../scripts/output");
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `buloo-migrate-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${MODE}.csv`);
  const cols = ["userId", "email", "phone", "pets", "status", "pet", "detail"];
  const csv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  fs.writeFileSync(out, [cols.join(","), ...rows.map((r) => cols.map((c) => csv(r[c])).join(","))].join("\n"));
  console.log(`\nCSV: ${path.relative(process.cwd(), out)}`);

  await mongoose.disconnect();
})().catch(async (e) => {
  console.error("migrate:to-buloo gagal:", errText(e));
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
