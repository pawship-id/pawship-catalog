# Plan pengerjaan: review BO 19 Des 2026

**Dibuat:** 20 Des 2026
**Sumber:** `261219 - Review Salwa/Engineer brief - match the zip design.md`
**Keputusan yang sudah ada:**
- App setelah login (P0-1) memang **sengaja belum dikerjakan**: fokus kemarin di halaman sebelum login.
- Verifikasi pakai **email**, bukan WhatsApp: WA butuh integrasi pihak ketiga (biaya). Langkah `lg4` (verify WA) diganti/dilewati; fitur WA tetap ada di kode tapi dimatikan (`NEXT_PUBLIC_WA_VERIFICATION`).

- **Update 20 Des:** API Buloo sudah ada tapi belum publik. Semua yang butuh Buloo ditunda; kerjakan dulu semua yang murni Pawship.

## Status (20 Des 2026, branch `fix/review-bo-fase-1`, belum di-commit)

| # | Tugas | Status |
|---|---|---|
| 1.1 | Typo lead time | ✅ |
| 1.2 | Ganti lokasi langsung refresh | ✅ |
| 1.3 | Ukuran wajib dipilih (varian tanpa attrs dibaca dari nama) | ✅ |
| 1.4 | Stok setelah ukuran dipilih | ✅ |
| 1.5 | Pengaman Rp 0 ("Price on request", disembunyikan dari daftar) | ✅ |
| 1.6 | "Log in to earn paw points" (mini-cart + halaman cart) | ✅ (poinnya sendiri belum ada, O-13) |
| 1.7 | Negara di cart terisi dari lokasi | ✅ |
| 1.8 | Pill "📍 ID · Rp" di HP | ✅ |
| 1.9 | Tile Services + "Book a groom" | ✅ (sementara ke sheet login / WhatsApp) |
| 1.10 | Kategori Indonesia | ⏸ tunggu BO: database belum punya produk Food/Snacks/Care/Toys |

### Lanjutan tanpa Buloo (sama-sama di branch ini)

| Tugas | Status |
|---|---|
| Satu angka jumlah produk (home = katalog, filter lokasi + harga) | ✅ |
| Kecepatan: halaman produk dirender server, related & isi cart lewat endpoint kecil, cache API produk | ✅ |
| Bottom navbar (ID: Home/Pets/Book/Shop/Ranks, INTL: Home/Shop/Wishlist/Cart/Account) | ✅ |
| Halaman pet (/pets, profil, foto, edit per tab) | ✅ (data di Pawship, belum sinkron Buloo) |
| Share card IG + link publik pawship.id/&lt;nama&gt; + referral (view & sign-up tercatat) | ✅ (voucher & poin dikirim setelah Buloo) |
| Request hotel (/hotel) | ✅ (masuk koleksi `hotel_requests`, belum ada layar admin) |
| "Fits Mochi" di produk & katalog | ✅ |
| Home setelah login (Hi, pets, hari pet, hotel, Shop for pet) | ✅ bagian yang datanya ada di Pawship |
| Ranks | ⏳ halaman "coming soon" sampai poin ada |
| Pengaman API admin (20 route sebelumnya tanpa login) | ✅ bug keamanan, ditemukan saat kerja |

---

## Urutan singkat

| Fase | Isi | Kenapa duluan | Perkiraan |
|---|---|---|---|
| 1 | Bug kecil di halaman sebelum login (P1/P2) | Murni kode, cepat, langsung kelihatan BO | 2–3 hari |
| 2 | Data produk + kecepatan (P0-4, P1-6) | Customer langsung lihat Rp 0 / foto rusak / loading 8 detik | 3–4 hari (data oleh admin/BO paralel) |
| 3 | Login bisa dites BO + bottom navbar (P0-3 sebagian, P0-2) | Jadi kerangka app setelah login | 3–4 hari |
| 4 | App setelah login (P0-1, P0-3) dalam beberapa rilis | Paling besar, tergantung API Buloo | per rilis 1–2 minggu |

Fase 1 dan 2 bisa jalan sambil menunggu jawaban soal API Buloo (lihat "Pertanyaan balik ke BO").

---

## Fase 1: bug kecil sebelum login (P1 + P2)

| # | Tugas | Ref review | Catatan teknis |
|---|---|---|---|
| 1.1 | Typo "ships in 7 - 10 Days weeks" → "ships in 7–10 days" | P1-4 | `product/[slug]/page.tsx:147` selalu menambah "weeks" padahal data `leadTime` sudah berisi satuan. Tampilkan apa adanya, rapikan "7 - 10" → "7–10", tambahkan satuan hanya kalau data cuma angka. Terjemahkan EN/ID. |
| 1.2 | Ganti lokasi langsung me-refresh halaman + label "Prices in …" | P1-3 | `router.refresh()` sudah dipanggil, tapi BO melihat konten lama. Reproduksi dulu di preview (cek urutan tulis cookie vs refresh, cache halaman). |
| 1.3 | Ukuran wajib dipilih | P1-4 | Cari kenapa Cathay Pacific Bip tidak menampilkan pilihan ukuran (struktur varian di data?). Semua produk bervarian wajib tampil pilihan ukuran; Add to cart mati sampai ukuran dipilih; cart tidak boleh mengisi "XS" sendiri. |
| 1.4 | Stok / pre-order baru tampil setelah ukuran dipilih ("📦 Pick a size to see stock") | P1-4 | |
| 1.5 | Pengaman harga Rp 0: produk tanpa harga tidak tampil di katalog/landing, atau tampil "Price on request" tanpa tombol beli | P0-4 | Pengaman di kode; datanya tetap dibetulkan di Fase 2. |
| 1.6 | Cart: "Log in to earn paw points" di bawah Checkout untuk tamu | P1-5 | Link ke `/login?callbackUrl=/cart`. |
| 1.7 | Cart: negara terisi otomatis dari lokasi | P1-5 | `checkout-view.tsx` belum membaca `useCurrency().userCountry`. |
| 1.8 | Pill lokasi di HP "📍 ID · Rp" / "🌏 HK$" | P2 | Teks "ID ·" sekarang disembunyikan di HP (`navigation-header.tsx:75`). Kembalikan, cek muat di 375 px. |
| 1.9 | Tile Services + "Book a groom" bisa diklik | P1-1 | Selama booking belum ada (Fase 4): belum login → sheet login; sudah login → WhatsApp booking. Nanti diganti ke `/book`. |
| 1.10 | Kategori landing Indonesia: Clothes · Food · Snacks · Care · Accessories · Toys | P1-2 | **Butuh jawaban BO dulu:** apakah produk Food/Snacks/Care/Toys sudah ada di katalog? Kalau belum, tile kosong lebih buruk. |

**Selesai kalau:** checklist BO no. 9–12 (ukuran, ganti lokasi, paw points di cart) lolos di HP 375 px, EN dan ID.

---

## Fase 2: data produk + kecepatan

| # | Tugas | Siapa | Catatan |
|---|---|---|---|
| 2.1 | Isi harga Pilot Bip, Singapore Airlines Bip, Yoship Bip | Admin/BO | Lewat dashboard admin. |
| 2.2 | Cek harga Argentina Bip (Rp 23.900, varian lain Rp 169.000+) | Admin/BO | Kemungkinan salah ketik di satu varian. |
| 2.3 | Foto Moana & Maui, gambar tile Basics dan Sets | Admin + engineer | Cek dulu: file hilang atau URL salah. |
| 2.4 | Satu angka jumlah produk (99 di home, 94 di katalog, 129 di pawship.id) | Engineer | Samakan filter yang dipakai home dan katalog (produk eksklusif negara, status, stok). Selisih ke 129 kemungkinan produk belum dipindah/aktif: daftar produknya dikirim ke BO. |
| 2.5 | Halaman produk dan cart tampil < 2 detik di 4G | Engineer | Ikuti `references/loading-report.md` di zip: cache data produk, jangan menunggu seluruh katalog, halaman produk dirender di server tanpa skeleton panjang. Ukur sebelum/sesudah. |

---

## Fase 3: login bisa dites BO + bottom navbar

| # | Tugas | Ref | Catatan |
|---|---|---|---|
| 3.1 | Email kode terkirim di preview Vercel | P0-3 | Cek env email (SMTP) di project Vercel branch `development`. Siapkan **nomor + email uji** untuk BO. |
| 3.2 | Sesuaikan alur dengan keputusan "email, bukan WA" | P0-3 | Nomor baru: kode email → "Meet your pet" → profil siap + voucher (tanpa `lg4`). Kirim catatan ke BO bahwa `lg4` sengaja diganti. |
| 3.3 | "Welcome back, Sarah! We found Mochi and Bento" untuk nomor lama | P0-3 | Butuh pet dari Buloo (`src/lib/buloo.ts` masih dummy). Sementara: pakai pet yang tersimpan di Pawship; jangan pernah tampil "belum ada pet" untuk customer lama, ganti dengan ajakan tambah pet. |
| 3.4 | Bottom navbar di HP | P0-2 | Indonesia: Home · Pets · Book ＋ · Shop · Ranks; International: Home · Shop · Wishlist · Cart · Account. Belum login → Pets/Book/Ranks buka sheet login. Disembunyikan di katalog → produk → cart. Desktop tetap pakai menu atas. |
| 3.5 | Halaman yang belum jadi tidak 404 | P0-1 | Pets/Book/Ranks untuk user login: sementara halaman sederhana (mis. daftar pet dari profil, "booking via WhatsApp") sampai Fase 4 selesai. Perlu persetujuan BO. |

---

## Fase 4: app setelah login (rilis bertahap)

Semua berdasarkan `p1-stop-motion-demos.html` + `Loyalty and Membership Scheme/` + `references/03-p1-pawrent-experience.md`.

| Rilis | Layar | Butuh dari Buloo | Bisa mulai tanpa Buloo? |
|---|---|---|---|
| 4A | Home login (`home`) + halaman pet (`pet`: About/Food/Health/Sizes) + "Welcome back" sungguhan | Pet per nomor WA, membership | Ya, sebagian: profil pet disimpan di Pawship dulu (model `Pet` sudah ada) |
| 4B | Booking grooming (`svc` → `when` → `done`) | Harga per ukuran/bulu, quota membership, **slot kosong groomer**, tulis booking (status Requested) | Tidak: harus ada API slot + buat booking |
| 4C | Hotel request (`hotel`, `hotelok`) | Tulis permintaan hotel (atau kirim ke WA/admin) | Ya: bisa disimpan di Pawship + notifikasi admin, harga dikonfirmasi tim |
| 4D | Rewards + leaderboard (`rewards`, `lb`) | Ledger poin, stamp, streak, tier | Tergantung: ledger disimpan di mana (Buloo atau Pawship) |
| 4E | Share card + referral (`card`, `ig`, `pawship.id/<pet>`) | Voucher referral (Rp 25.000 teman, +100 poin) | Kartu & link ya; voucher tergantung Buloo |
| 4F | Shop for my pet (`shop`, `snacks`) | Riwayat beli (untuk "usuals/reorder") | Sebagian: "fits Mochi" dari ukuran pet + filter alergi dari profil pet |
| 4G | Groom day live (`live`, `after`) | Status grooming realtime + foto before/after | Tidak |

Saran urutan: **4A → 4C → 4F → 4B → 4D → 4E → 4G** (yang tidak tergantung Buloo duluan). Kalau API Buloo sudah siap, 4B naik ke urutan kedua karena itu inti app.

---

## Pertanyaan balik ke BO

1. **API Buloo:** endpoint apa yang sudah ada untuk: cari customer + pet per nomor WA, quota membership, harga grooming per ukuran/bulu, slot kosong groomer, buat booking, status grooming, ledger poin? Siapa kontak teknis Buloo dan apakah ada sandbox?
2. **Kategori Indonesia (P1-2):** apakah produk Food, Snacks, Care, Toys sudah dijual lewat katalog ini? Kalau belum, tile mana yang ditampilkan dulu?
3. **Halaman sementara (3.5):** boleh tampilkan halaman sederhana untuk Pets/Book/Ranks sebelum app selesai, atau navbar ditahan sampai 4A siap?
4. **Ledger poin & leaderboard:** disimpan di Buloo atau di Pawship?
5. **Voucher Rp 25.000 (O-5):** sudah aktif di Buloo?

## Draft jawaban ke pertanyaan BO di brief

1. *Was the logged-in part left out on purpose?* Ya, sengaja. Fase pertama fokus ke halaman sebelum login. App setelah login dikerjakan bertahap mulai rilis 4A; tanggal tergantung kesiapan API Buloo (lihat pertanyaan no. 1).
2. *Can the app read Buloo pets, quotas and free slots?* Belum. Koneksi Buloo di kode masih placeholder; butuh daftar endpoint dan akses dari Buloo.
3. *Is email code + WhatsApp verify built?* Kode email sudah jadi. Verifikasi WhatsApp sengaja tidak dipakai dulu karena butuh layanan pihak ketiga berbayar; verifikasi lewat email. Nomor + email uji akan dikirim setelah pengiriman email di preview dipastikan jalan (Fase 3.1).
