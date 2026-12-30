/**
 * LL-046 / PLAN §7: TARIK-BALIK (rollback). Hanya dipakai kalau harus kembali
 * ke BULOO_DATA_SOURCE=local setelah mode buloo berjalan: perubahan selama mode
 * buloo hanya ada di Buloo, skrip ini menyalinnya ke salinan website.
 *
 * ⚠️ MENIMPA salinan website (nama, alamat, pet) dengan data Buloo. Buloo tidak diubah.
 *
 * Dry run (default):  npm run pull:from-buloo
 * Tulis:              npm run pull:from-buloo -- --apply
 * Satu akun:          --user <id|email>   --limit 20
 */
const { mongoose, dbConnect } = require("./_bootstrap");
const { bulooEnabled, bulooFetch, BulooError, configureBuloo } = require("@/lib/buloo");
const { pullUserFromBuloo } = require("@/lib/buloo-migrate");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const opt = (n) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : undefined);
const maskEmail = (e) => (e && e.includes("@") ? `${e.split("@")[0].slice(0, 2)}***@${e.split("@")[1]}` : "***");
const errText = (e) => (e instanceof BulooError ? `${e.code}${e.requestId ? ` (${e.requestId})` : ""}` : String(e?.message || e));

(async () => {
  if (!bulooEnabled()) throw new Error("BULOO_API_URL / BULOO_API_KEY belum diisi di .env");
  configureBuloo({ minGapMs: 600, retry429: true });
  await dbConnect();
  const { data: ping } = await bulooFetch("/ping");
  console.log(APPLY ? "✍️  APPLY (menimpa salinan website)" : "👀 DRY RUN (tidak menulis apa-apa)");
  console.log(`DB: ${process.env.MONGODB_DATABASE_NAME} · Buloo: ${ping.tenant.name} (${ping.tenant.code}), key ${ping.client.environment}\n`);
  const filter = { role: "retail", deleted: { $ne: true }, bulooCustomerId: { $type: "string" } };
  const only = opt("--user");
  if (only) Object.assign(filter, mongoose.Types.ObjectId.isValid(only) ? { _id: new mongoose.Types.ObjectId(only) } : { email: only.trim().toLowerCase() });
  let cursor = mongoose.connection.collection("users").find(filter).project({ email: 1 }).sort({ createdAt: 1 });
  if (Number(opt("--limit"))) cursor = cursor.limit(Number(opt("--limit")));
  const users = await cursor.toArray();
  for (const [i, u] of users.entries()) {
    try {
      const r = await pullUserFromBuloo(String(u._id), { apply: APPLY });
      console.log(`[${i + 1}/${users.length}] ${maskEmail(u.email)} → ${r.status}${r.profile.length ? ` · profil: ${r.profile.join(", ")}` : ""}`);
      for (const p of r.pets) console.log(`    ${p.name}: ${p.action}`);
    } catch (e) {
      console.log(`[${i + 1}/${users.length}] ${maskEmail(u.email)} → error (${errText(e)})`);
    }
  }
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error("pull:from-buloo gagal:", errText(e));
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
