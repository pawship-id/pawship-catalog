/**
 * LL-040: rapikan `users.phoneNumber` ke format +62… (E.164) dan laporkan
 * nomor duplikat / tidak valid SEBELUM login pakai nomor WA dinyalakan.
 *
 * - Nomor valid & unik → diubah ke +62….
 * - Nomor duplikat (dipakai >1 user aktif) → TIDAK diubah, masuk CSV untuk dicek manual.
 * - Nomor tidak valid → tidak diubah, masuk CSV.
 * - Dengan --index: setelah tidak ada duplikat, buat unique index
 *   (partial: hanya user yang belum dihapus).
 *
 * Dry run:  npm run migrate:phones
 * Simpan:   npm run migrate:phones -- --apply
 * + index:  npm run migrate:phones -- --apply --index
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { mongoose, dbConnect } = require("./_bootstrap");
const { normalizePhone } = require("@/lib/phone");

const APPLY = process.argv.includes("--apply");
const INDEX = process.argv.includes("--index");

(async () => {
  await dbConnect();
  const users = mongoose.connection.collection("users");
  const rows = await users
    .find({ deleted: { $ne: true } })
    .project({ fullName: 1, email: 1, phoneNumber: 1, role: 1 })
    .toArray();

  const byPhone = new Map();
  const invalid = [];
  for (const u of rows) {
    const n = normalizePhone(u.phoneNumber || "");
    if (!n) {
      invalid.push(u);
      continue;
    }
    if (!byPhone.has(n)) byPhone.set(n, []);
    byPhone.get(n).push(u);
  }

  const dupes = [...byPhone.entries()].filter(([, list]) => list.length > 1);
  const ops = [];
  for (const [n, list] of byPhone) {
    if (list.length > 1) continue;
    const u = list[0];
    if (u.phoneNumber !== n) ops.push({ updateOne: { filter: { _id: u._id }, update: { $set: { phoneNumber: n } } } });
  }

  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = ["masalah,nomor_asli,nomor_rapi,nama,email,role"];
  dupes.forEach(([n, list]) => list.forEach((u) => lines.push(["duplikat", u.phoneNumber, n, u.fullName, u.email, u.role].map(esc).join(","))));
  invalid.forEach((u) => lines.push(["tidak_valid", u.phoneNumber, "", u.fullName, u.email, u.role].map(esc).join(",")));
  // outside the repo: the report holds customer names, emails and numbers
  const out = path.join(os.tmpdir(), `pawship-phone-report-${new Date().toISOString().slice(0, 10)}.csv`);
  fs.writeFileSync(out, lines.join("\n"));

  console.log(`${rows.length} user aktif · ${ops.length} nomor dirapikan · ${dupes.length} nomor duplikat · ${invalid.length} tidak valid`);
  console.log(`📄 Laporan: ${out}`);

  if (!APPLY) {
    console.log("Dry run. Tambahkan --apply untuk menyimpan.");
  } else {
    if (ops.length) console.log(`✅ ${(await users.bulkWrite(ops)).modifiedCount} nomor diperbarui.`);
    if (INDEX) {
      if (dupes.length) console.log("⛔ Index unik TIDAK dibuat: selesaikan nomor duplikat dulu (lihat CSV).");
      else {
        await users.createIndex(
          { phoneNumber: 1 },
          { unique: true, name: "phoneNumber_unique_active", partialFilterExpression: { deleted: false } },
        );
        console.log("✅ Index unik phoneNumber dibuat.");
      }
    }
  }
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect();
  process.exit(1);
});
