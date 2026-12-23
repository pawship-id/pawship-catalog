# E-book landing page: Panduan Pawrent Pemula

Halaman `https://pawship.id/ebooks/panduan-pawrent-baru` memberi checklist anjing baru secara gratis untuk mengumpulkan lead, lalu menjual e-book "Panduan Pawrent Pemula" dengan harga 24 jam. Desain dan teks halaman sudah disetujui owner (handoff `pawship-ebook-landing`). Dokumen ini menjelaskan cara memasangnya di app ini.

> **Jangan online tanpa OK dari owner.** Owner yang menentukan kapan halaman ini launching.

## Isi branch

| Bagian | File |
|---|---|
| Halaman (HTML statis, tanpa build) | `public/ebooks/panduan-pawrent-baru/` (`index.html`, `img/`, checklist PDF gratis) |
| Alamat tanpa `/` + header cache | `next.config.ts` (`rewrites`, `headers`) |
| Simpan lead + pesanan | `POST /api/public/ebook` → `src/app/api/public/ebook/route.ts` |
| Harga 24 jam di server | `GET /api/public/ebook/offer` (cookie `pw_ebook_offer`, ditandatangani) |
| Link unduh privat pembeli | `GET /ebooks/unduh/<token>` → `src/app/ebooks/unduh/[token]/route.ts` |
| Dashboard staf | `/dashboard/ebooks` (Orders · Price reminders · Checklist leads) |
| API staf | `/api/admin/ebooks/orders`, `/api/admin/ebooks/leads` |
| Data | koleksi `ebook_leads`, `ebook_orders` (`src/lib/models/Ebook*.ts`) |
| Aturan harga, validasi, template WA | `src/lib/ebook.ts`, `src/lib/ebook-shared.ts`, `src/lib/ebook-server.ts` |
| Upload PDF berbayar | `npm run ebook:upload -- --file="…pdf"` |
| Tes | `scripts/tests/ebook.test.ts` (`npm run test:unit`) |

`ebooks` juga ditambahkan ke slug yang dicadangkan untuk halaman hewan (`src/lib/data/pets.ts`).

## Yang perlu disiapkan sebelum launch

### 1. PDF e-book berbayar (wajib)

PDF-nya **tidak ada** di repo dan **tidak boleh** masuk `public/`. Minta file final ke owner, lalu pilih salah satu cara:

- **Cloudinary privat (disarankan):**
  ```bash
  npm run ebook:upload -- --file="/path/Panduan-Pawrent-Pemula.pdf"
  ```
  Script mencetak `EBOOK_PANDUAN_CLOUDINARY_ID="ebooks/…pdf"`. Pasang nilai itu di environment server. Saat diunduh, pembeli diarahkan ke link Cloudinary bertanda tangan yang berlaku 10 menit. Pastikan `.env` mengarah ke akun Cloudinary produksi sebelum upload.
- **File di server (kalau app jalan di server sendiri):** `EBOOK_PANDUAN_PDF_PATH=/path/absolut/di/luar/repo.pdf`. File dikirim langsung oleh app. Jangan pakai cara ini di serverless, karena batas ukuran respons.

Kalau keduanya belum diisi, link unduh menampilkan "Bukunya lagi disiapkan", dan dashboard memberi peringatan merah saat link dibuat.

### 2. Environment

| Variabel | Isi |
|---|---|
| `NEXTAUTH_SECRET` | Sudah ada. Juga dipakai untuk menandatangani cookie harga. **Wajib** di produksi. |
| `NEXTAUTH_URL` | `https://pawship.id`. Dipakai untuk membuat link unduh. Bisa ditimpa dengan `EBOOK_SITE_URL`. |
| `EBOOK_PANDUAN_CLOUDINARY_ID` atau `EBOOK_PANDUAN_PDF_PATH` | Lihat langkah 1 |
| `EMAIL_USERNAME`, `EMAIL_PASSWORD` | Sudah ada. Dipakai kalau staf mencentang "email the download link". |

Tidak ada migrasi. Koleksi dan index dibuat otomatis saat data pertama masuk.

### 3. Tes di produksi sebelum diumumkan

- [ ] Buka halaman di iPhone (Safari) dan Android: gambar tampil, tidak ada scroll ke samping, ketiga video cerita bisa diputar.
- [ ] Isi checklist dengan nomor sendiri, lalu cek lead muncul di **Dashboard → E-book → Checklist leads** dengan kota, umur anjing, izin promo dan `utm_source`.
- [ ] Pesan buku. Di tab Orders, pesanan muncul **sekali** dan berubah dari *Waiting for payment* ke *Proof sent* setelah tombol "Sudah bayar".
- [ ] WhatsApp terbuka ke 0815-8843-760 dengan kode dan total yang benar.
- [ ] **Owner melakukan pembayaran QRIS kecil sungguhan** dan melihat uangnya masuk (belum pernah dites).
- [ ] Mark paid, lalu buka link unduhnya dan pastikan PDF berbayar yang benar yang terunduh.
- [ ] QR code di checklist PDF membuka halaman live.
- [ ] Cek setelah 24 jam (atau dengan browser lain plus `localStorage.setItem('pawship-book-offer-24h', Date.now() - 1000)` sebelum kunjungan pertama): halaman **dan** pesanan sama-sama Rp 199.000.

## Aturan harga (keputusan owner)

- Rp 49.000 selama 24 jam sejak kunjungan pertama, setelah itu **benar-benar** Rp 199.000. Harga coret harus nyata.
- Waktu berakhirnya disimpan di cookie httpOnly bertanda tangan (`pw_ebook_offer`, 400 hari). Halaman membaca waktu yang sama dari `/api/public/ebook/offer`, jadi harga di halaman dan di server selalu sama.
- Satu promo per orang: kalau nomor WhatsApp itu sudah mengambil checklist, waktu promo **paling awal** milik nomor itu yang dipakai di perangkat mana pun. Menghapus cookie tidak me-restart 24 jam.
- Server tidak pernah memakai `total`, `items[].price` atau `offer_ends_at` dari halaman. Harga ditentukan saat pesanan pertama kali disimpan dan tidak pernah naik, walaupun pembayarannya menyusul.
- Kalau server menghitung harga yang berbeda dari tampilan halaman, halaman memperbarui jumlah, ringkasan dan pesan WhatsApp sesuai harga server.

## Alur pesanan & keamanan

- Setiap pesanan punya kode `PB-XXXXX` (QRIS toko dipakai bersama penjualan lain) dan rahasia `order_key` yang dibuat halaman. Pesanan hanya bisa diubah oleh pemegang rahasia itu; kode saja tidak cukup.
- Pesanan dikirim dua kali (`waiting_payment`, lalu `waiting_check`) dan di-update, bukan digandakan. Halaman tidak bisa memundurkan status, dan tidak bisa mengubah pesanan yang sudah `paid` atau `cancelled`.
- Hanya staf (admin) yang bisa menandai lunas, dan wajib menulis referensi bank/QRIS yang dicek. **Screenshot bukan bukti bayar.**
- Link unduh: token acak 256-bit (yang disimpan hanya hash-nya), berlaku 7 hari dan 20 unduhan. "New link" mematikan link lama, dan "Reopen" mematikan link.
- Rate limit (koleksi `rate_limits` yang sudah ada): checklist 20/jam per IP dan 5/jam per nomor; pesanan 40 request/jam per IP dan 6 pesanan baru/hari per nomor; unduhan 60/jam per IP.
- Request dari domain lain ditolak (cek `Origin`). Halaman dan API sama-sama di pawship.id, jadi CORS tidak perlu.
- Kegagalan simpan dicatat di log server sebagai `[ebook] save failed` beserta `order_id`. Halaman tetap membuka WhatsApp kalau penyimpanan gagal.
- Lead dan pesanan dicocokkan dengan akun toko lewat nomor `+62…` (`userId`), siap dipindah ke checkout pawship.id nanti.

## Untuk tim Pawship (dashboard)

**Dashboard → E-book**

- **Orders**: kartu "Proof sent" berisi pesanan yang perlu dicek. Cocokkan nominal, jam dan kode PB di aplikasi bank/QRIS, lalu **Mark paid** dan tulis nomor referensinya. Link unduh muncul sekali: tekan **Send on WhatsApp** (pesan nomor 3 sudah terisi) dan, kalau mau, kirim juga lewat email. Tombol *More* berisi template WA lain (bukti diterima, pembayaran belum ketemu, belum kirim bukti), riwayat, Cancel dan Reopen.
- **Chat order**: untuk orang yang memesan lewat chat, misalnya halaman di HP lain menampilkan Rp 199.000 padahal 24 jamnya masih jalan. Pilih Rp 49.000.
- **Price reminders**: daftar orang yang promonya habis dalam 4 jam, sudah mencentang izin promo, belum pesan, dan belum pernah diingatkan. Kirim **sekali saja antara 09.00 dan 20.00 WIB** (di luar jam itu tombolnya mati), lalu tekan **Sent**.
- **Checklist leads**: kalau seseorang membalas STOP, tekan **STOP** di lead-nya. Mereka baru akan dapat promo lagi kalau mencentang kotaknya lagi.

## Mengubah halaman

- Teks, harga tampilan dan cerita ada di `CONFIG`, `PRICE`, `PRODUCT` dan `STORIES` di bagian bawah `public/ebooks/panduan-pawrent-baru/index.html`. **Kalau harga berubah, ubah juga `EBOOK_PRICE` di `src/lib/ebook-shared.ts`**, karena server yang menentukan harga.
- Perubahan pada salinan di repo dibanding handoff, tanpa mengubah tampilan: `<base href>` (karena Next.js menghapus `/` di akhir URL), klik anchor `#…` tetap di halaman yang sama dan query `utm_*` tidak hilang, `CONFIG.api` dan `CONFIG.offer`, sinkron waktu promo dengan server, `order_key`, dan tampilan harga mengikuti jawaban server.
- Stop motion dan `serve.js` dari handoff tidak ikut ke repo; keduanya ada di folder handoff. Kalau halaman diubah, jalankan `node assets/stop-motion/build.js` di folder handoff agar demonya ikut terbarui.
- Jangan unggah `README.md` handoff ke `public/`.
- Alamat `/ebooks/panduan-pawrent-baru` harus tetap berfungsi selamanya, karena tercetak sebagai QR di PDF checklist.
