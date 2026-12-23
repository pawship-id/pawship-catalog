/**
 * Upload the PAID e-book PDF to Cloudinary as a PRIVATE file, so it is never
 * reachable by a public URL. Buyers get it only through their own download
 * link (/ebooks/unduh/<token>), which signs a 10-minute Cloudinary link.
 *
 *   npm run ebook:upload -- --file="/path/Panduan-Pawrent-Pemula.pdf"
 *
 * Then set the printed id in the server's environment:
 *   EBOOK_PANDUAN_CLOUDINARY_ID="ebooks/panduan-pawrent-pemula-....pdf"
 *
 * Uploading again with a new file gives a new id: update the variable.
 * Never put the paid PDF in /public.
 */
const path = require("path");
const fs = require("fs");

// --- Load .env (same loader as the other scripts) ---
const envPath = path.join(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    if (line.trim().startsWith("#") || !line.trim()) continue;
    const m = line.match(/^([^=:#]+)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1].trim()]) process.env[m[1].trim()] = v;
  }
}

const arg = process.argv.find((a) => a.startsWith("--file="));
const file = arg && path.resolve(arg.slice("--file=".length).replace(/^"|"$/g, ""));
if (!file || !fs.existsSync(file) || path.extname(file).toLowerCase() !== ".pdf") {
  console.error('Usage: npm run ebook:upload -- --file="/path/to/book.pdf"');
  process.exit(1);
}
if (file.includes(`${path.sep}public${path.sep}`)) {
  console.error("This file is inside a public folder. Move it out first: the paid PDF must never be public.");
  process.exit(1);
}

const { v2: cloudinary } = require("cloudinary");
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

(async () => {
  const mb = (fs.statSync(file).size / 1024 / 1024).toFixed(1);
  console.log(`Uploading ${path.basename(file)} (${mb} MB) to Cloudinary "${process.env.CLOUDINARY_CLOUD_NAME}" as a private file…`);
  const res = await cloudinary.uploader.upload(file, {
    resource_type: "raw",
    type: "private",
    folder: "ebooks",
    public_id: `panduan-pawrent-pemula-${Date.now()}.pdf`,
    overwrite: false,
  });
  console.log("\nDone. Set this on the server, then restart / redeploy:\n");
  console.log(`EBOOK_PANDUAN_CLOUDINARY_ID="${res.public_id}"\n`);
})().catch((e) => {
  console.error("Upload failed:", e.message || e);
  process.exit(1);
});
