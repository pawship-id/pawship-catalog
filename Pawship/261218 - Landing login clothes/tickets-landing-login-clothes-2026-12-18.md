# Pawship: landing, lokasi/bahasa, reseller, login & belanja baju (2026-12-18)

Sumber: demo stop-motion dari BO, `UI/mockups/landing-login-clothes-stopmotion-2026-12-18.html` (6 scene). Demo tidak berisi brief engineer, jadi tiket di bawah disusun dari demo + kondisi kode di branch `feat/product-variants-stock` per 18 Des 2026.

**32 tiket: 7 fondasi, 25 per scene.** Prioritas: **P0** = tanpa ini scene tidak jalan · **P1** = bagian utama scene · **P2** = pelengkap.
Status kode: ✅ sudah ada · 🟡 sebagian · ❌ belum ada · ⛔ terblokir keputusan/integrasi.

Buka demo lewat local web server (bukan `file://`) agar gambar muncul. Klik nomor langkah di samping HP untuk loncat ke langkah itu.

## 0. Ringkasan per scene

| Scene | Isi | Tiket | Status kode | Perkiraan |
|---|---|---|---|---|
| Fondasi | Deteksi negara, mata uang, bahasa, top bar, gate login | LL-001 – LL-007 | 🟡 | M |
| 01 Landing Indonesia | Landing pengunjung ID + layanan | LL-010 – LL-013 | ❌ | M |
| 02 Lokasi & bahasa | Ganti lokasi, mata uang, bahasa | LL-020 – LL-021 | 🟡 | S |
| 03 International & reseller | Landing INTL, harga reseller terkunci, tab Reseller | LL-030 – LL-033 | 🟡 | M |
| 04 Login (nomor terdaftar) | Cek WA → email OTP → verifikasi WA | LL-040 – LL-047 | ❌ | L |
| 05 Daftar (nomor baru) | Nama+email → OTP → lewati WA → hewan pertama | LL-050 – LL-053 | ❌ ⛔ | M |
| 06 Belanja baju | Katalog → produk → keranjang | LL-060 – LL-062 | ✅ 🟡 | S |

Urutan kerja yang disarankan: **LL-001 → LL-002 → LL-004 → Scene 01/03 → LL-040 dst. (login) → Scene 05 → gap Scene 06**. Login adalah pekerjaan terbesar dan paling berisiko; mulai lebih awal kalau keputusan O-1 s.d. O-5 sudah ada.

---

## 1. Fondasi (dipakai semua scene)

### LL-001 · Deteksi negara di server, ganti geolocation browser · P0 · 🟡
**Sekarang:** [`src/context/CurrencyContext.tsx`](../../src/context/CurrencyContext.tsx) memakai `navigator.geolocation` → pop-up izin lokasi; kalau ditolak jatuh ke `United States`/USD. Di demo, lokasi terdeteksi **tanpa pop-up**.
**Kerjakan:**
- Baca negara dari header hosting (`x-vercel-ip-country` / `cf-ipcountry`, sesuaikan dengan host produksi) di `middleware.ts` atau server layout.
- Simpan di cookie `pw_region` = `{ country: "ID", market: "ID" | "INTL", currency: "IDR" | "HKD" | "SGD" | "USD" }`. Cookie yang sudah ada **tidak ditimpa** (pilihan manual pengunjung menang).
- Pemetaan: ID → market ID, IDR · HK → INTL, HKD · SG → INTL, SGD · lainnya → INTL, USD.
- `CurrencyContext` membaca cookie ini; hapus pemanggilan `navigator.geolocation` dan `bigdatacloud`.
- Reseller yang login tetap memakai mata uang dari reseller category (perilaku sekarang dipertahankan).
- **Bug yang ditemukan (sudah ada sebelumnya):** `userCountry` berisi *nama* negara dari bigdatacloud (`"Hong Kong"`, `"Singapore"`), sedangkan `exclusive.country` di admin menyimpan `"Hongkong"`, `"Singapora"` ([`form-product.tsx`](../../src/components/admin/products/form-product.tsx)), dan komentar [`product-filter.ts`](../../src/lib/helpers/product-filter.ts) mengharapkan kode ISO. Akibatnya produk yang dikecualikan untuk SG/HK tetap tampil. Samakan semuanya ke kode ISO (`ID`, `SG`, `MY`, `HK`, `TW`, `AU`) + migrasi data `exclusive.country`.

**Selesai jika:** buka dari IP Indonesia → Rp tanpa pop-up; dari HK → HK$; VPN US → US$; tidak ada request ke `bigdatacloud`; produk yang dikecualikan untuk HK tidak tampil di HK.

### LL-002 · Toast "lokasi terdeteksi" · P2 · ❌
Toast sekali per sesi saat cookie `pw_region` baru dibuat: ID → "Kamu di **Indonesia** · harga dalam Rp"; INTL → "Terdeteksi Hong Kong · harga dalam **HK$**". Hilang sendiri ±2,5 detik. Tidak muncul lagi setelah reload.

### LL-003 · Bahasa EN / ID · P1 · ❌
**Sekarang:** belum ada i18n; `<html lang="en">` tetap di [`(public)/layout.tsx`](../../src/app/(public)/layout.tsx).
**Kerjakan:**
- Pilih pendekatan (lihat **O-7**): `next-intl` atau kamus sederhana `messages/en.json` + `messages/id.json` + hook `useT()`.
- Bahasa disimpan di cookie `pw_lang`. Default: `id` untuk market ID, `en` untuk INTL.
- `<html lang>` mengikuti cookie.
- Cakupan fase ini: top bar, landing ID & INTL, login/daftar, sheet lokasi/bahasa, kartu produk, halaman produk, keranjang. Halaman info (FAQ, About, dll.) menyusul.
- Nama produk & deskripsi **tidak** diterjemahkan (data produk tetap satu bahasa).

**Selesai jika:** ganti bahasa → semua teks UI di cakupan berganti tanpa reload penuh, tetap setelah refresh, dan mata uang/market tidak ikut berubah (demo scene 02 langkah 9).

### LL-004 · Top bar baru: pill lokasi, pill bahasa, Masuk · P0 · 🟡
Di [`navigation-header.tsx`](../../src/components/navigation-header.tsx), versi mobile:
- Logo kiri; kanan: pill lokasi (`📍 ID · Rp` / `🌏 HK$`), pill bahasa (`🌐 EN`/`🌐 ID`), tombol gelap **Masuk** (hanya saat belum login).
- Tap pill lokasi → sheet LL-020. Tap pill bahasa → sheet LL-021. Tap Masuk → `/login`.
- Tinggi tap ≥ 44px (aturan handover 26 Nov tetap berlaku).

### LL-005 · Komponen `LoginGate` (bottom sheet "masuk dulu") · P1 · ❌
Satu komponen dipakai ulang (pakai [`site/bottom-sheet.tsx`](../../src/components/site/bottom-sheet.tsx)): judul, isi, slot tambahan (daftar perks), tombol **Masuk / daftar** → `/login?callbackUrl=<halaman sekarang>`, teks kecil "Cuma ±1 menit · pakai email, tanpa password". Dipakai di LL-012 dan LL-032.

### LL-006 · Floating bottom navbar · P2 · ⛔ (O-6)
Demo menampilkan navbar mengambang: Beranda · Hewan · (+) Booking · Belanja · Peringkat. Hewan, Booking dan Peringkat adalah fitur app P1 ("My pet's home") yang belum ada di repo ini. **Jangan dibangun penuh dulu**; tunggu O-6. Kalau BO mau sekarang: Beranda & Belanja aktif, Hewan → `LoginGate`, Booking & Peringkat disembunyikan.

### LL-007 · Normalisasi nomor WhatsApp · P0 · ❌
Helper `normalizePhone(input, defaultCountry = "ID")` → E.164.
- `0812 3456 7890`, `812-3456-7890`, `62812…`, `+62 812…` → `+6281234567890`.
- Buang spasi, strip, titik, kurung. Tolak jika < 9 atau > 15 digit.
- Nomor luar negeri (pengunjung INTL): lihat **O-4**.
- Unit test untuk semua format di atas.

---

## 2. Scene 01 · Landing Indonesia (belum login)

### LL-010 · Landing varian market ID · P1 · ❌
[`(public)/page.tsx`](../../src/app/(public)/page.tsx) merender varian berdasarkan `pw_region.market`. Varian ID, urutan dari atas:
1. Hero foto + chip `📍 Surabaya · Timur & Barat` + judul "Semua untuk anabulmu, di satu tempat" + tombol **Booking grooming** (tujuan: lihat **O-3**).
2. Banner promo pelanggan baru (LL-011).
3. **Layanan** (Surabaya): Grooming "mulai Rp 89rb", Membership "LITE Rp 1,2 jt", Pet hotel, Antar-jemput. Data dari config (lihat **O-2**), bukan diketik di komponen.
4. **Belanja**: kategori dari etalase (Pakaian, Makanan, Camilan, Perawatan, Aksesoris, Mainan). Catatan: katalog sekarang berisi pakaian saja → **O-8**.
5. Koleksi baru (grid 2 kolom, 4 produk; pakai `product-card` yang ada).
6. Kartu "Sudah pernah ke Pawship? Masuk pakai email. Kami cek nomor WhatsApp-mu…" + tombol **Masuk / daftar**.
- Layanan menampilkan cabang agar kota lain bisa ditambah tanpa halaman baru (struktur data: `branch → city`).

### LL-011 · Banner "Pelanggan baru: potongan Rp 25.000" · P2 · ⛔ (O-5)
Hanya untuk pengunjung yang belum login. Tombol **Daftar** → `/login`. Vouchernya untuk *grooming* (Buloo), bukan untuk belanja di katalog; keputusan di O-5.

### LL-012 · Gate "Masuk untuk lihat anabulmu" · P2 · ❌
Pakai `LoginGate`: "Anabul, membership & riwayat grooming ada di akunmu. Pernah ke Pawship? Kami temukan lewat nomor WhatsApp-mu." Pemicu: tap Hewan di navbar (LL-006) atau titik masuk lain yang disepakati.

### LL-013 · Varian INTL tidak menampilkan layanan · P1 · ❌
Market INTL: bagian Layanan, banner grooming, dan chip Surabaya **tidak** dirender (diatur di LL-030).

---

## 3. Scene 02 · Lokasi, mata uang & bahasa

### LL-020 · Sheet "Belanja dari mana?" · P1 · ❌
- Baris "📍 Terdeteksi otomatis: **Hong Kong**".
- Dua opsi radio: **Indonesia** (Rupiah · grooming, hotel & belanja) dan **International** (Belanja & reseller · mata uangmu).
- Jika International: segmen mata uang `HK$ | S$ | US$` muncul (animasi buka). Default = hasil deteksi.
- **Simpan** → tulis cookie `pw_region`, tutup sheet, harga & landing berganti tanpa reload penuh.
- Reseller yang login: mata uang terkunci ke reseller category (tampilkan sebagai info, tidak bisa diganti).

### LL-021 · Sheet "Bahasa" · P1 · ❌
Dua opsi radio Bahasa Indonesia / English + **Simpan** → cookie `pw_lang` (LL-003). Market & mata uang tidak berubah.

---

## 4. Scene 03 · International: retail & reseller

### LL-030 · Landing varian market INTL · P1 · 🟡
Mirip home sekarang (Hero, Shop by type, Fresh picks, Reseller row). Sesuaikan ke demo:
1. Hero + chip "✈️ Handmade di Indonesia · kirim ke seluruh dunia" + **Belanja koleksi baru**.
2. Banner gelap "Pet shop atau reseller? Masuk untuk lihat harga & info reseller" + **Daftar** → `/reseller`.
3. Belanja: tile tipe dari etalase (Shirts & Dresses, Bibs & Collars, Costumes, Harness, Basics, Sets), sub-judul "Harga dalam HK$".
4. Koleksi baru (LL-031).
5. Kartu **Program reseller** (LL-033).

### LL-031 · Label "🔒 Harga reseller: masuk" di kartu produk · P1 · ❌
Di `product-card.tsx`: hanya untuk market INTL **dan** belum login / role retail. Harga tetap (retail) tetap tampil. Reseller yang login melihat harga reseller seperti sekarang.

### LL-032 · Tab/accordion Reseller terkunci di halaman produk · P1 · 🟡
**Sekarang:** accordion "Reseller" di [`product/[slug]/page.tsx`](../../src/app/(public)/product/[slug]/page.tsx) (`Accordions`, `isReseller`) dan `PricingDisplay` (resellerPricing, `moq`) sudah ada.
**Kerjakan:**
- Guest/retail: item Reseller tampil dengan 🔒; tap → `LoginGate` "Khusus reseller" dengan perks: harga reseller · min. order {moq} pcs, folder foto produk (Google Drive), pre-order saat stok habis, promo reseller.
- Reseller login: isi = harga reseller, min. order, **link folder foto Google Drive**, status pre-order, promo reseller aktif.
- Field baru `Product.resellerAssetsUrl` (URL Drive) + input di form admin produk. Validasi URL `drive.google.com`.
- Demo pakai tab (Detail | Ukuran | 🔒 Reseller); kode sekarang pakai accordion. Pertahankan accordion kecuali BO minta tab (**O-9**).

### LL-033 · Kartu Program reseller · P2 · 🟡
Kartu dengan 4 poin (harga reseller per mata uang + minimal order, pre-order, tab Reseller berisi folder foto, promo khusus reseller) + tombol **Daftar jadi reseller** → link WA yang sudah ada (`WA_RESELLER` di [`reseller/page.tsx`](../../src/app/(public)/reseller/page.tsx)).

---

## 5. Scene 04 · Login: nomor sudah terdaftar

Prinsip dari BO: **login email gratis, tanpa password**. Nomor WA dicek dulu, tapi **tidak ada data pribadi yang tampil** sebelum nomor dibuktikan lewat WhatsApp.

Alur: `/login` → (1) nomor WA → (2a) terdaftar: email · (2b) baru: nama + email → (3) OTP email → (4) verifikasi WA (boleh "nanti") → (5) selesai.

### LL-040 · Model data User untuk login tanpa password · P0 · ❌
[`User.ts`](../../src/lib/models/User.ts):
- `password` jadi **opsional** (hook `pre("save")` saat ini mewajibkan `confirmPassword` jika password diubah; pastikan user baru tanpa password bisa disimpan).
- `phoneNumber` disimpan E.164 (LL-007) + **unique index** (sparse, hanya user aktif).
- Tambah `emailVerifiedAt`, `phoneVerifiedAt`, `bulooCustomerId?`.
- Script migrasi `src/lib/migrations/normalizePhoneNumbers.js`: normalisasi semua nomor lama; laporkan nomor duplikat & tidak valid ke CSV **sebelum** index dibuat. Jangan auto-merge.

### LL-041 · API cek nomor · P0 · ❌
`POST /api/auth/phone/check { phone }` → `{ normalized, registered: boolean }`. Tidak mengembalikan nama, email, atau hewan. Rate limit per IP (mis. 10/menit) karena endpoint ini bisa dipakai menebak nomor terdaftar (BO menerima risiko ini; lihat O-1).

### LL-042 · OTP email · P0 · ❌
- `POST /api/auth/otp/request { phone, email, name? }` → kirim kode 6 digit lewat `sendEmail` yang ada.
- `POST /api/auth/otp/verify { email, code }`.
- Simpan hash kode (bukan plaintext), kedaluwarsa 10 menit, maks 5 percobaan, kirim ulang setelah 45 detik (demo: "Kirim ulang 0:42"), maks 5 kirim per jam per email.
- Nomor terdaftar: email **harus** sama dengan email akun itu. Kalau beda → lihat **O-1** (pesan apa yang boleh ditampilkan).
- Template email OTP sederhana (pakai `@react-email/render` yang sudah ada).

### LL-043 · NextAuth provider passwordless · P0 · ❌
Di [`auth.ts`](../../src/lib/auth.ts) tambah `CredentialsProvider` id `email-otp` yang menerima token sekali pakai hasil LL-042 (bukan kode OTP mentah). Provider password lama **tetap ada** untuk admin & user lama sampai O-10 diputuskan. Session menambah `phoneVerified: boolean`.

### LL-044 · Layar login baru · P1 · ❌
Ganti [`login/page.tsx`](../../src/app/(public)/login/page.tsx) menjadi stepper satu halaman (state per langkah, tombol ‹ kembali ke langkah sebelumnya):
1. **Masuk atau daftar**: input nomor dengan prefix `+62`, hint "0812…, 812… atau 62812… boleh: kami rapikan jadi +62", tombol **Lanjut**, info 🔒 "Data apa pun baru tampil setelah nomor & email terverifikasi".
2. **Nomor ini sudah terdaftar**: chip ✓ nomor, input email, **Kirim kode ke email**, link "Bukan nomor saya" (→ kembali ke langkah 1; lihat O-1).
3. **Cek email-mu**: 6 kotak OTP (auto-advance, paste 6 digit sekaligus, `inputmode="numeric"`, `autocomplete="one-time-code"`), **Verifikasi**, hitung mundur kirim ulang.
4. **Verifikasi WhatsApp** (LL-045).
5. **Selamat datang kembali, {nama}!** (LL-046) → **Ke beranda** / `callbackUrl`.
- `/register` lama diarahkan ke `/login`. `/forgot-password` tetap untuk akun password lama.
- Hapus SweetAlert di alur ini; error tampil inline di bawah field.

### LL-045 · Verifikasi WhatsApp (kirim kode dari WA pengguna) · P0 · ⏸ dimatikan
> **Keputusan 18 Des 2026:** untuk sekarang verifikasi hanya lewat kode email, supaya tidak perlu bayar penyedia WhatsApp. Kode sudah dibangun tapi dimatikan; nyalakan dengan `NEXT_PUBLIC_WA_VERIFICATION=1` setelah O-11 diputuskan. Selama mati, nomor WA tidak terbukti milik pengguna, jadi LL-046 (tarik data Buloo berdasarkan nomor) tidak boleh dinyalakan tanpa aturan pengganti (mis. email di Buloo harus sama).

- Server membuat kode `PAW-XXXX` (4 digit, berlaku 30 menit) terikat ke user + nomor.
- Tombol **Kirim via WhatsApp** membuka `wa.me/<nomor Pawship>?text=Halo Pawship, verifikasi akun saya: PAW-4821`.
- **Butuh webhook WhatsApp masuk** (WhatsApp Business API / penyedia lain) yang mencocokkan kode **dan** nomor pengirim → set `phoneVerifiedAt`. Tanpa ini verifikasi tidak bisa otomatis. Penyedia: O-11.
- Halaman menunggu (polling tiap 3 detik / SSE) → toast "✅ WhatsApp terverifikasi · +62 812-…".
- **Nanti saja, belanja dulu** → login tetap berhasil dengan `phoneVerified = false`; banner pengingat di profil.
- Nomor pengirim ≠ nomor akun → tolak, jangan verifikasi.

### LL-046 · Sambungkan data pelanggan Buloo setelah WA terverifikasi · P1 · ⛔ (O-12)
Demo: "Kami menemukan Mochi dan Bento. Membership, jadwal & riwayatnya sudah tersambung" + kartu membership. Butuh API Buloo (cari pelanggan berdasar nomor → hewan, membership, kuota grooming, stempel). **Hanya** dipanggil setelah `phoneVerifiedAt` terisi. Sebelum integrasi siap: layar 5 menampilkan sambutan tanpa hewan.

### LL-047 · Keamanan & log · P1 · ❌
Rate limit LL-041/042/045, log percobaan gagal, OTP & kode WA sekali pakai, tidak ada data pribadi di respons sebelum verifikasi, semua endpoint baru di bawah HTTPS saja. Uji: brute-force OTP terblokir setelah 5 kali.

---

## 6. Scene 05 · Daftar: nomor baru

### LL-050 · Buat akun dari nomor baru · P0 · ❌
Langkah 2b di stepper LL-044: chip "+62 857-… · baru", judul "Yuk, buat akun", field **Nama** + **Email** → OTP (LL-042) → user dibuat (`role: retail`, tanpa password, `emailVerifiedAt` terisi) **setelah** OTP benar, bukan sebelum.
Email sudah dipakai akun lain → lihat **O-1**.

### LL-051 · Verifikasi WA boleh dilewati · P1 · ❌
Sama dengan LL-045; "Nanti saja" langsung ke LL-052. Pengguna sudah bisa belanja. Verifikasi bisa dilakukan nanti dari profil dan saat itu LL-046 berjalan.

### LL-052 · "Kenalkan anabulmu" (hewan pertama) · P2 · ⛔ (O-12)
Satu layar: foto (opsional), **Nama anabul**, segmen 🐶 Anjing / 🐱 Kucing, **Simpan**. Perlu tempat simpan: model `Pet` baru di repo ini atau langsung ke Buloo (O-12). Boleh dilewati.

### LL-053 · Layar selesai + voucher · P2 · ⛔ (O-5)
"Profil {hewan} sudah jadi!" + konfeti + chip "🎁 Potongan Rp 25.000 grooming pertama". Voucher grooming hidup di Buloo; tampilkan chip hanya jika O-5 sudah diputuskan.

---

## 7. Scene 06 · Belanja baju: katalog sampai keranjang

Sebagian besar sudah dibangun di tiket UI-006 – UI-009 (handover 26 Nov). Tiket di sini hanya untuk **selisih** dengan demo.

### LL-060 · Cek selisih katalog · P2 · ✅/🟡
Sudah ada di [`catalog-view.tsx`](../../src/components/catalog/catalog-view.tsx) & `product-card.tsx`: judul + jumlah, Filter/Sort, chip tipe dari etalase, badge New, ♡ wishlist, grid 2 kolom. Periksa: kartu menampilkan **"mulai {harga}"** jika harga varian berbeda-beda; teks ikut bahasa (LL-003).

### LL-061 · Cek selisih halaman produk · P2 · ✅/🟡
Sudah ada: eyebrow kategori, chip ukuran, panduan ukuran (sheet), baris stok per varian, tombol "Pick a size" nonaktif sampai ukuran dipilih, pre-order, accordion Description / Shipping & returns / Custom size / Reseller, related products. Periksa terhadap demo:
- Baris stok sebelum memilih ukuran: "📦 Pilih ukuran untuk lihat stok".
- Kotak atribut (Tekstur, Bukaan) di bawah ukuran (sekarang dari `extractFacts`; pastikan tampil di mobile).
- Footer sticky: harga + "Pilih ukuran" / "Ukuran S" + tombol.
- Judul related: "Mungkin kamu suka".
- Reseller 🔒 mengikuti LL-032.

### LL-062 · Keranjang: checkout tamu + ajakan masuk · P2 · 🟡
Sekarang tamu yang checkout melihat sheet sign-in dengan opsi "Order via WhatsApp" ([`checkout-view.tsx`](../../src/components/cart/checkout-view.tsx)). Demo: mini cart dengan "Tanpa akun · konfirmasi via WhatsApp" dan "**Masuk untuk dapat poin paw**". Poin paw belum ada; tampilkan baris kedua sebagai "Masuk untuk lacak pesanan" sampai poin ada (O-13).

---

## 8. Pertanyaan untuk BO (perlu dijawab sebelum / selama pengerjaan)

| # | Pertanyaan | Memblokir |
|---|---|---|
| O-1 | Nomor terdaftar tapi email yang diketik **berbeda** dari akun: tampilkan apa? (Usul: "Email tidak cocok dengan nomor ini. Hubungi kami via WhatsApp.") Dan "Bukan nomor saya": cuma kembali, atau ada alur lapor? Email baru sudah dipakai akun lain: tolak atau gabung? | LL-042, LL-044, LL-050 |
| O-2 | Harga "mulai" layanan & daftar cabang: diketik admin di katalog, atau ditarik dari Buloo? | LL-010 |
| O-3 | Tombol **Booking grooming** fase ini ke mana? (WhatsApp cabang / halaman booking Buloo / belum ada) | LL-010 |
| O-4 | Login untuk pengunjung INTL: tetap pakai nomor WA (prefix negara bisa dipilih), atau email saja? | LL-007, LL-044 |
| O-5 | Voucher Rp 25.000 grooming pertama: siapa yang menerbitkan dan di mana dipakai (Buloo)? Berlaku juga untuk belanja? | LL-011, LL-053 |
| O-6 | Navbar bawah (Hewan, Booking, Peringkat) masuk fase ini atau menunggu app P1? | LL-006 |
| O-7 | Library i18n: `next-intl` atau kamus sederhana? (Usul: `next-intl`) | LL-003 |
| O-8 | Kategori Makanan, Camilan, Perawatan, Mainan: produknya akan masuk katalog ini? Kalau belum, tile disembunyikan atau "segera hadir"? | LL-010 |
| O-9 | Reseller di halaman produk: tab (seperti demo) atau accordion (seperti sekarang)? | LL-032 |
| O-10 | Akun lama yang punya password: tetap boleh login pakai password, atau semua dialihkan ke OTP email? | LL-043, LL-044 |
| O-11 | Penyedia WhatsApp untuk menerima pesan verifikasi (WhatsApp Business API / Qontak / Wati / lainnya) dan nomor Pawship tujuannya? | LL-045 |
| O-12 | API Buloo untuk pelanggan/hewan/membership: sudah ada? Data hewan baru disimpan di mana? | LL-046, LL-052 |
| O-13 | Poin paw dari belanja di katalog: kapan & aturan perolehannya? | LL-062 |
| O-14 | Harga HK$ dan minimal order 6 pcs di demo hanya contoh. Pakai data yang sudah ada di admin? | LL-031, LL-032 |

## 9. Aturan yang tetap berlaku
Aturan handover 26 Nov (`../261126 - Engineer handover/pawship-ui-report-full-2026-11-26.md` bagian 2–3) tetap berlaku: token warna, teks ≥ 12px, tap ≥ 44px, tanpa scroll ke samping, nama rak dari etalase, cek di 375 / 768 / 1024 / 1280 / 1440.
