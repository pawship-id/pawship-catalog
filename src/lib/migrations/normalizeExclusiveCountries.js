/**
 * LL-001: ubah `exclusive.country` produk dari nama ("Singapora", "Hongkong")
 * ke kode ISO ("SG", "HK"). Filter di storefront sudah membaca keduanya,
 * jadi script ini merapikan data saja.
 *
 * Dry run:  npm run migrate:exclusive-countries
 * Simpan:   npm run migrate:exclusive-countries -- --apply
 */
const { mongoose, dbConnect } = require("./_bootstrap");
const { toCountryCode } = require("@/lib/region");

const APPLY = process.argv.includes("--apply");

(async () => {
  await dbConnect();
  const products = mongoose.connection.collection("products");
  const rows = await products
    .find({ "exclusive.country.0": { $exists: true } })
    .project({ productName: 1, exclusive: 1 })
    .toArray();

  const ops = [];
  const unknown = [];
  for (const p of rows) {
    const before = p.exclusive.country || [];
    const after = [...new Set(before.map((c) => toCountryCode(c) || c))];
    before.forEach((c) => !toCountryCode(c) && unknown.push(`${p.productName}: "${c}"`));
    if (JSON.stringify(before) === JSON.stringify(after)) continue;
    console.log(`• ${p.productName}: ${before.join(", ")} → ${after.join(", ")}`);
    ops.push({ updateOne: { filter: { _id: p._id }, update: { $set: { "exclusive.country": after } } } });
  }

  console.log(`\n${rows.length} produk punya negara dikecualikan, ${ops.length} perlu diubah.`);
  if (unknown.length) console.log(`⚠️  Nama negara tidak dikenal (dibiarkan):\n  ${unknown.join("\n  ")}`);
  if (APPLY && ops.length) {
    const r = await products.bulkWrite(ops);
    console.log(`✅ ${r.modifiedCount} produk diperbarui.`);
  } else if (!APPLY) {
    console.log("Dry run. Tambahkan --apply untuk menyimpan.");
  }
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect();
  process.exit(1);
});
