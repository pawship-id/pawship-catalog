# Spek API Buloo untuk app customer Pawship

**Dibuat:** 23 Des 2026
**Dasar:** `261219 - Review Salwa/Engineer brief - match the zip design.md` (review BO 19 Des) + `plan-review-bo-2026-12-20.md`
**Kegunaan:** checklist untuk dicek di Buloo: apa yang sudah ada, apa yang harus dibuat, supaya permintaan BO bisa jalan.

Cara pakai: centang `[x]` kalau sudah ada di Buloo. Kolom **Ref BO** menunjuk ke poin di brief BO. Prioritas: **P0** = tanpa ini layar inti BO tidak bisa jalan, **P1** = dibutuhkan untuk rilis berikutnya, **P2** = belakangan.

Kondisi di kode Pawship sekarang: semua bagian Buloo masih stub dan mengembalikan `null`:
- `src/lib/buloo.ts` → `findBulooCustomerByPhone()`
- `src/lib/rewards.ts` → membership, stamp, streak
- `src/lib/data/home.ts` → booking berikutnya
- `src/lib/data/services.ts` → harga dan cabang di-hardcode (O-2)
- Penghubung yang sudah ada: `User.bulooCustomerId`, `Pet.bulooPetId`

---

## 0. Keputusan

| # | Keputusan | Hasil (23 Des 2026) | Akibatnya |
|---|---|---|---|
| K1 | **Kapan app boleh menarik data customer Buloo?** | ✅ Salah satu dari dua: **(a)** kode email benar **dan** email itu sama dengan email customer di Buloo, **atau (b)** nomor WA sudah terverifikasi | Buloo perlu bisa mencari customer by nomor WA **dan** mengembalikan email untuk dicocokkan (A1). Customer lama yang belum punya email di Buloo baru tersambung setelah verifikasi WA. Sampai itu terjadi, app tidak menampilkan data Buloo dan menawarkan tambah pet. Kode Pawship: syarat di `src/lib/buloo.ts` (sekarang hanya `phoneVerifiedAt`) harus diubah menjadi "email cocok ATAU WA terverifikasi" |
| K2 | **Ledger poin, stamp dan streak disimpan di mana?** | ✅ **Di Buloo** | B6 dan D3 dibuat di Buloo, berlaku umum untuk semua tenant. Pawship hanya membaca, dan mengirim event (referral, sign-up) untuk poin |
| K3 | **Ukuran baju pet** (dada, leher, punggung, ukuran biasa) | ✅ **Di Buloo** (field baru di pet) | A5 naik ke P0 bersama A3/A4. Data yang sudah ada di model `Pet` Pawship dipindah ke Buloo sekali, lalu Pawship membaca dan menulis lewat API |
| K4 | **Jam kosong booking** | ✅ **Dihitung di Buloo** (jam buka × sisa menit groomer × durasi layanan) | C3 mengembalikan jam yang siap dipakai. Pawship tidak menghitung apa pun. `POST /bookings` tetap mengecek ulang dan menolak bentrok (`409`) |
| K5 | **Booking dari app masuk sebagai** | ✅ **Requested**, mengikuti brief BO ("Booked, waiting for the shop to confirm") | Staf mengonfirmasi di Buloo → status Confirmed. App menampilkan "Requested" lalu "Confirmed ✓" (C6, C8) |
| K6 | **Format nomor HP** | ✅ **Dirapikan di Buloo** | Buloo menerima 08…, 62…, +62… dan menyimpan serta mencari dalam format E.164 (`+628…`). Data lama di Buloo dirapikan sekali (cek duplikat setelahnya). Pawship mengirim nomor apa adanya |
| K7 | **Pembuatan customer/pet dari app** | ✅ **Langsung ke Buloo** | A2 dan A4 masuk P0. Buloo jadi satu-satunya sumber data customer dan pet. Pawship hanya menyimpan `bulooCustomerId` / `bulooPetId` |

---

## 1. Dasar API (P0)

- [ ] Base URL produksi + **sandbox** (`BULOO_API_URL`)
- [ ] Auth server-to-server: API key per tenant (header), tidak pernah dipanggil dari browser
- [ ] Data uji di sandbox: customer palsu **Sarah** dengan pet **Mochi** (Poodle, Small, EXPLORER) dan **Bento** (Shih Tzu, Medium, tanpa kartu), plus 1 nomor baru yang belum terdaftar. Tidak boleh memakai customer asli
- [ ] Format error yang konsisten (`404` tidak ditemukan, `409` bentrok slot, `422` validasi)
- [ ] Rate limit / timeout yang wajar (app menampilkan cadangan kalau Buloo lambat)

---

## 2. Customer dan pet (P0, rilis 4A)

Untuk **P0-3** (login: "Welcome back, Sarah! We found Mochi and Bento") dan **P0-1** (home, halaman pet).

| # | Endpoint | Data yang dikembalikan / dikirim | Ref BO | Prio | Ada? |
|---|---|---|---|---|---|
| A1 | `GET /customers?phone=+62…` | customerId, nama, **email (untuk dicocokkan, K1)**, cabang favorit, daftar pet singkat (id, nama, foto, anjing/kucing). Pawship hanya menampilkan hasilnya kalau email cocok atau WA terverifikasi | P0-3 `lg5` | P0 | [ ] |
| A2 | `POST /customers` | nama, nomor WA (format bebas, dirapikan Buloo), email → customerId. Kalau nomor sudah ada → kembalikan customer yang ada, jangan buat duplikat | P0-3 `lgnew` | P0 | [ ] |
| A3 | `GET /customers/:id/pets` + `GET /pets/:id` | nama, jenis, kelamin, foto, ras, warna, **ukuran**, **jenis bulu**, tgl lahir, berat, microchip, tag preferensi (maks. 10), medis: alergi (+ flag berat), kondisi, obat, vaksin + jatuh tempo, dokter hewan | P0-1 `pet` (About / Health) | P0 | [ ] |
| A4 | `POST /pets`, `PATCH /pets/:id` | field yang sama. Ukuran/bulu yang diubah customer → perlu dikonfirmasi staf? | P0-3 "Meet your pet", edit profil | P0 | [ ] |
| A5 | **Field baru di pet Buloo:** ukuran baju (dada cm, leher cm, punggung cm, ukuran biasa XS–7L), ikut dibaca di A3 dan ditulis di A4 (K3) | | P0-1 tab Sizes, P2 "fits Mochi" | P0 | [ ] |
| A7 | Migrasi sekali: ukuran baju + profil pet yang sudah diisi di Pawship → Buloo (cocokkan lewat `bulooPetId`) | | | P1 | [ ] |
| A6 | `PATCH /customers/:id` | alamat (untuk zona home visit), email | Booking home | P1 | [ ] |

**Cek di Buloo:**
- [ ] Buloo merapikan nomor HP ke `+628…` saat simpan dan cari (K6), dan data lama sudah dirapikan
- [ ] Satu nomor = satu customer (tidak ada duplikat)
- [ ] Foto pet bisa diakses lewat URL publik/bertanda tangan

---

## 3. Membership dan rewards (P0, rilis 4A / 4D)

Untuk home (Rewards: kartu pet + quota tersisa, stamp x/10, streak) dan halaman `rewards`.

| # | Endpoint | Data | Ref BO | Prio | Ada? |
|---|---|---|---|---|---|
| B1 | `GET /pets/:id/memberships` | paket (LITE/TRAVELLER/EXPLORER/VOYAGER/VIP), nomor kartu, mulai, berlaku sampai, status (aktif/pause/habis). Per benefit: nama, sisa x dari y, periode (minggu/bulan/kartu/∞), tanggal reset, jumlah yang di-hold booking | P0-1 `home`, `rewards` | P0 | [ ] |
| B2 | Flag paket internal (INFLUENCER, Giveaway, layanan Rp 1) | supaya tidak tampil / tidak dihitung untuk tier owner | P0-1 | P0 | [ ] |
| B3 | `GET /pets/:id/grooms` (riwayat) | tanggal, layanan, cabang, groomer | "14 grooms", "6 minggu sejak terakhir" (stamp dan streak dihitung Buloo, lihat B6) | P0 | [ ] |
| B4 | Quota yang segera hangus + kartu yang segera habis (≤ 30 hari) | Buloo sudah punya daftarnya | Nudge "1 Full Grooming expires in 3 days", "Renew" | P1 | [ ] |
| B5 | `GET /membership-packages?petId=` | paket yang "tampil di website", harga **untuk ukuran pet ini**, label highlight, harga Renew | `rewards` "No membership yet", bandingkan paket | P1 | [ ] |
| B6 | **Ledger di Buloo (K2):** poin per owner (saldo, riwayat +/− dengan alasan, nilai Rp), **stamp per pet** (x/10, 10 = add-on gratis), **streak groom per pet**. Aturan dapat poin mengikuti `Loyalty and Membership Scheme/` (PDF yang berlaku). `GET /customers/:id/points`, `GET /pets/:id/stamps`, `POST /points/events` (sign-up, referral, dari Pawship) | `rewards` "points worth Rp …", home, stamp x/10, streak | P1 | [ ] |
| B7 | Leaderboard: Top Dogs / Most active / Top Pawrents, battle antar cabang | `lb` (+ catatan privasi: hanya nama panggilan + nama pet) | P2 | [ ] |

Tier owner = kartu pet tertinggi (P-16: LITE < TRAVELLER < EXPLORER < VOYAGER < VIP) **dihitung di app** dari B1. Buloo tidak perlu menyimpannya.

---

## 4. Booking grooming (P0, rilis 4B, inti app)

Untuk `svc` → `when` → `done` dan "Next up" di home.

| # | Endpoint | Data | Ref BO | Prio | Ada? |
|---|---|---|---|---|---|
| C1 | `GET /branches` | Pawship Timur / Barat, alamat, jam buka, layanan yang bisa dipesan per cabang (grooming, hotel, antar-jemput) | Booking: pilih toko | P0 | [ ] |
| C2 | `GET /services?petId=&branchId=&where=store\|home` | layanan sesuai jenis pet, **harga untuk ukuran × bulu pet ini**, durasi, add-on yang diizinkan (+ harga). Kalau dicover membership: "Free with EXPLORER, 2 left" (benefit + sisa quota) | `svc` | P0 | [ ] |
| C3 | `GET /availability?branchId&serviceIds&date&petIds` | **dihitung Buloo (K4):** jam buka × sisa menit groomer × total durasi layanan + add-on → daftar jam mulai yang kosong. Untuk home visit: ikut menghitung waktu perjalanan/zona | `when` "real free times" | P0 | [ ] |
| C4 | `GET /zones?address=` atau `?lat&lng` | zona A/B/C/lainnya + tarif home visit dan jemput/antar per leg | `when` pick-up switch dengan harga zona | P0 | [ ] |
| C5 | `POST /bookings` | customer, pet(s), layanan, add-on, cabang/rumah, waktu, jemput/antar, catatan untuk groomer → bookingId, status **Requested**, quota di-hold | `done` "waiting for the shop to confirm" | P0 | [ ] |
| C6 | `GET /customers/:id/bookings?upcoming=1` | booking berikutnya: tanggal, jam, layanan, cabang, jam jemput, status (Requested/Confirmed) | home "Next up" | P0 | [ ] |
| C7 | `PATCH /bookings/:id` reschedule / `POST /bookings/:id/cancel` | hanya sebelum Arrived; quota dikembalikan | Next up | P1 | [ ] |
| C8 | Webhook (atau polling) perubahan status booking | Requested → Confirmed → Arrived → In progress → Ready | "Confirmed ✓", dasar notifikasi | P1 | [ ] |

**Cek di Buloo:**
- [ ] Booking dari app (sumber = "app") bisa dibedakan dari booking staf
- [ ] Hold quota saat Requested, dipakai saat dibayar, dikembalikan saat batal (sudah begini di kasir?)
- [ ] Bentrok slot (dua orang memesan jam yang sama) ditolak dengan `409`

---

## 5. Hari grooming (P2, rilis 4G)

| # | Endpoint | Data | Ref BO | Ada? |
|---|---|---|---|---|
| D1 | `GET /bookings/:id/progress` | langkah: dijemput → tiba → mandi → styling → siap, + waktu | `live` | [ ] |
| D2 | Foto before/after + catatan "readable by owner" per sesi | URL foto, catatan groomer | `after` | [ ] |
| D3 | Stamp + poin otomatis setelah booking selesai/dibayar | `after` "+1 stamp, +x pts" | [ ] |

---

## 6. Voucher dan referral (P1, rilis 4E)

| # | Endpoint | Data | Ref BO | Ada? |
|---|---|---|---|---|
| E1 | `POST /vouchers` (atau promo otomatis) | Rp 25.000 customer baru (O-5) | `lgnew` "Kopi's profile is ready + Rp 25.000" | [ ] |
| E2 | Referral: teman dapat Rp 25.000 untuk groom pertama, yang membagikan +100 poin | dipicu oleh app setelah teman sign up / groom pertama | `card`, `ig`, `pawship.id/<pet>` | [ ] |
| E3 | `GET /customers/:id/vouchers` | voucher aktif, nilai, berlaku sampai | cart / booking | [ ] |

Pawship sudah mencatat siapa yang mengajak siapa (`src/app/api/auth/otp/verify/route.ts:69`). Buloo hanya perlu menerbitkan voucher dan poinnya.

---

## 7. Shop for the pet (P2, rilis 4F)

| # | Endpoint | Data | Ref BO | Ada? |
|---|---|---|---|---|
| F1 | `GET /customers/:id/purchases` | produk yang dibeli (kasir + invoice), tanggal, pet | `shop` "usuals + reorder" | [ ] |
| F2 | Produk Food / Snacks / Care / Toys dari inventori Buloo + stok | menunjang kategori landing Indonesia | P1-2 (sekarang ⏸ karena produknya belum ada) | [ ] |
| F3 | Benefit membership untuk produk (mis. EXPLORER 10% sekali/bulan) | harga member di shop | `shop` | [ ] |

Filter alergi ("Hides beef") memakai alergi pet dari A3. Endpoint tambahan tidak perlu.

---

## 8. Hotel (tidak memblokir)

Modul hotel Buloo belum siap (belum ada kamar, harga per malam, check-in/out). Request hotel sementara disimpan di Pawship (`hotel_requests`) dan dikonfirmasi lewat WhatsApp. Nanti:
- [ ] `POST /hotel-requests` atau booking hotel di Buloo
- [ ] Rencana perawatan dari profil pet (makan, obat), yang sudah ada di A3

---

## Ringkasan: minimal untuk membuka P0 di brief BO

1. Semua keputusan K1–K7 sudah diambil
2. Sandbox + API key + customer uji (bagian 1)
3. A1 (dengan email), A2, A3, A4 + A5 (ukuran baju)
4. B1, B2, B3
5. C1–C6 (jam kosong dihitung Buloo)

Dengan ini layar berikut bisa dibuat dengan data asli: "Welcome back", home login (pets, Next up, quota), halaman pet termasuk tab Sizes, dan booking sampai "waiting for the shop to confirm". Stamp, streak, poin dan Ranks menyusul setelah ledger B6 jadi di Buloo.

## Yang berubah di kode Pawship setelah keputusan ini

- `src/lib/buloo.ts`: syarat lookup diubah dari "WA terverifikasi" menjadi "email cocok dengan Buloo ATAU WA terverifikasi" (K1)
- `src/lib/models/Pet.ts`: ukuran baju dan profil pet pindah ke Buloo. Model Pawship tinggal penghubung `bulooPetId` + cache, setelah migrasi A7 (K3)
- `src/lib/rewards.ts`: membaca stamp, streak dan poin dari Buloo (K2)
- Booking: tidak ada perhitungan slot di Pawship. Cukup tampilkan hasil C3 (K4)
- Sign-up dan "Meet your pet": langsung memanggil A2 / A4, simpan id Buloo-nya saja (K7). Nomor HP dikirim apa adanya (K6)
