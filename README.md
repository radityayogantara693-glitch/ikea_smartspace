# IKEA SmartSpace — Prototipe Perencana Ruangan

Aplikasi web prototipe yang merekomendasikan furnitur **yang benar-benar muat**, mengecek **jarak aman (clearance)**, menghitung **% Fit**, dan memvisualisasikan **tata letak Before/After**. Dibangun dengan **Next.js (App Router), TypeScript, Tailwind CSS, dan Lucide React** dengan palet khas IKEA: biru `#0058A3`, kuning `#FFDB0A`, putih `#FFFFFF`, abu-abu `#F5F5F5`, dan hitam `#111111`.

> **Prototipe mandiri.** Bukan situs resmi IKEA. Semua produk, harga, rating, pengguna, dan riwayat adalah **data dummy**; jangan masukkan data pribadi asli.

---

## Halaman & fitur

| Rute | Isi |
|---|---|
| `/` | Beranda dengan top bar IKEA satu baris (logo oval IKEA, Home, Inspiration, Products, SmartSpace, kolom pencarian `Search furniture...`, ikon favorit & akun, hamburger di HP). Hero banner foto interior IKEA berisi **1 judul** (“Find the perfect furniture for your space”), **1 subjudul**, dan **CTA kuning “Mulai Sekarang”** ke `/recommend`; di bawahnya **quick-action bar** (Smart Recommendation, Room Planner, Inspiration Ideas, Our Products) dan carousel foto Inspiration. |
| `/login`, `/register` | Split-screen: foto interior IKEA di kiri (login) atau panel biru IKEA dengan foto produk di kiri (register), panel formulir di kanan. Login memakai tab Login/Register, email + kata sandi, Remember me/Forgot password, tombol sosial Google/Apple, dan **tombol masuk cepat demo** Customer & Admin. Register mengikuti referensi: Full Name, Email Address, Phone Number, City. |
| `/recommend` | Room Planner **4 langkah** dengan **stepper vertikal di kiri** (Ukuran Ruangan, Jenis Ruangan, Gaya Interior, Anggaran) + foto inspirasi, dan formulir di kanan: ukuran + clearance, 4 kartu jenis ruangan, 4 kartu foto gaya interior, anggaran + unggah sketsa opsional (JPEG/PNG/WebP maks. 4 MB). Hasil: **banner ringkasan kecocokan** di atas, **panel Before / After** (slider + tombol Before/Bandingkan/After) di kiri, dan **daftar kartu produk ringkas** di kanan berisi foto asli, `% Fit`, harga IDR, alasan singkat, **Favorit**, **Lihat Detail**, serta accordion catatan AI. Khusus jika pengguna mengunggah foto ruangan, panel kondisional **AI Room Visualization** (Sebelum / **Pratinjau Produk di Ruangan** dengan caption **Simulasi Produk pada Foto Ruangan**) tampil di atas Before/After. Hasil dapat dibuka ulang lewat `?result=<project_id>`. |
| `/products` | Katalog 29 furnitur dengan foto asli IKEA, pencarian, filter kategori, dan filter gaya; kartu mikro-kopi (pill kategori, judul, harga, ikon favorit). |
| `/products/[id]` | Detail produk: galeri foto asli IKEA + **strip thumbnail**, rating dummy, harga, varian ukuran (simulasi tampilan), spesifikasi **P × L × T**, **catatan clearance**, **satu aksi utama Simpan ke Favorit** (tanpa keranjang/beli), serta accordion **Detail ukuran** dan **Catatan AI**. |
| `/wishlist` | **Favorit Saya** — grid **3 kolom** kartu furnitur tersimpan (foto asli, nama, harga, tombol **Lihat Detail**, hapus favorit) dengan empty state dan tautan ke katalog/SmartSpace. |
| `/admin` | Panel Admin **dikunci PIN** (`NEXT_PUBLIC_ADMIN_PIN`, bawaan `1234`). Sidebar biru tua dengan logo oval IKEA: **Dashboard, Products, Analytics, Settings, Logout**; panel konten terang mengambang dengan tombol **Export Excel** di header. |

### Panel Admin
- **Dashboard** — 4 kartu KPI ringkas (**Total Produk, Total Rekomendasi, Pengguna Aktif, Fit-Pass Rate**) tanpa metrik pesanan/stok, grafik garis **Tren Penggunaan SmartSpace** 7 hari, daftar **Produk Terpopuler** dengan thumbnail dan bar persentase, **Permintaan Terbaru** dengan thumbnail tata letak, serta kartu **Info Data**.
- **Products** — cari dan saring kategori/gaya, tambah/ubah/hapus furnitur (SKU, nama, kategori, gaya, dimensi P/L/T, harga, warna, deskripsi, jenis ruang) dengan **thumbnail foto asli** di tabel; tidak ada kolom atau isian stok. Di bawahnya terdapat **Riwayat Permintaan** lengkap dengan **thumbnail tata letak**, chip ukuran ruangan, ringkasan, dan accordion **Log & ringkasan**.
- **Analytics** — rata-rata % Fit, rata-rata anggaran, total evaluasi furnitur, kategori & gaya katalog, distribusi jenis ruangan, distribusi gaya interior, dan tabel produk tersering muncul dengan thumbnail foto.
- **Settings** — aturan clearance depan/samping per kategori (langsung dipakai untuk rekomendasi berikutnya), status sistem ringkas, dan accordion **Rumus & contoh**.
- **Export Excel** — tombol di header admin mengunduh file `.xlsx` asli (`GET /api/admin/export`) berisi 5 sheet: **Ringkasan, Produk, Permintaan, Aturan Clearance, Tren 7 Hari**.
- **Logout** — menghapus sesi dan kembali ke `/login`.

### Prinsip UI (IKEA Editorial + Referensi 9 Layar)
- Micro-copy: maksimal 1–2 baris per kartu; kalimat panjang diganti pill (`97% Fit`, `Clearance aman`, `Rp 2.499.000`, `300 × 300 cm`).
- Palet putih / `#F7F7F7`, border tipis, kartu `rounded-2xl` (16px), CTA & pill `rounded-full`; biru `#0058A3`, kuning `#FFDB0A`, aksen gelap sidebar admin `#0B2447`.
- Logo memakai komponen `<IkeaLogo />` (oval biru `#0058A3`, teks kuning `#FFDB0A`, border tipis putih/biru) di navbar, halaman auth, footer, dan sidebar admin.
- **Foto produk asli IKEA** tersimpan lokal di `public/images/products/` (furnitur) dan `public/images/interiors/` (lifestyle), dipetakan per SKU di `lib/product-images.ts`. Komponen `<ProductImage />` memiliki fallback lokal `fallback.svg` sehingga tidak pernah menampilkan gambar rusak.
- Angka, harga, dan persentase memakai `tabular-nums`; judul besar dengan tight tracking.
- Catatan teknis, rumus, alasan lengkap, dan log disembunyikan di balik accordion.
- **Tanpa keranjang, checkout, pembayaran, atau fitur stok.** Kolom `stock` tetap ada di skema data/scoring untuk kompatibilitas, tetapi tidak ditampilkan di UI, KPI, tabel, maupun export Excel.

### Akun demo
- Di `/login` atau `/register`, tekan **Demo Customer** (langsung ke `/recommend`) atau **Demo Admin** (langsung ke `/admin`).
- Atau buka `/admin` dan masukkan PIN bawaan **`1234`**.
- Form daftar/masuk menerima email & kata sandi dummy; tidak ada database akun asli. Nama pengguna disimpan di cookie sesi bertanda tangan.

---

## Menjalankan lokal

Prasyarat: Node.js 20.9+ (disarankan 22/24 LTS) dan npm.

```bash
npm install
cp .env.example .env.local   # opsional; tanpa env pun aplikasi berjalan
npm run dev
```

Buka <http://localhost:3000>.

```bash
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run typecheck  # tsc --noEmit
```

Tanpa konfigurasi apa pun:
- Penyimpanan memakai fallback lokal `.data/store.json` yang otomatis di-seed dengan **29 produk, 10 aturan clearance, 4 proyek/permintaan, dan 4 rekomendasi**.
- Sketsa yang diunggah disimpan di `.data/uploads/` dan disajikan lewat `/api/uploads/[name]`.
- Rekomendasi memakai scoring deterministik lokal (`roomfit-scoring-v1`).
- Hapus folder `.data/` untuk mengembalikan data demo ke kondisi awal.

---

## Environment variables

Lihat `.env.example`.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_ADMIN_PIN` | tidak | PIN panel admin & quick demo admin. Default `1234`. |
| `ADMIN_DEMO_PIN` | tidak | Override PIN khusus server; jika diisi, nilai ini yang diverifikasi. |
| `AUTH_SECRET` | disarankan | Secret HMAC cookie sesi; ganti dengan string acak ≥ 32 karakter di production. |
| `NEXT_PUBLIC_SUPABASE_URL` | tidak | URL proyek Supabase. Jika kosong → penyimpanan lokal. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | tidak | Anon/publishable key untuk klien Supabase (disiapkan di `.env.local`). |
| `SUPABASE_SERVICE_ROLE_KEY` | tidak | Service-role key, **hanya server**. Jangan beri prefix `NEXT_PUBLIC_`. |
| `SUPABASE_ROOM_PHOTOS_BUCKET` | tidak | Default `room-photos` — foto/sketsa ruangan unggahan (JPEG/PNG/WebP, maks. 4 MB). |
| `SUPABASE_ROOM_LAYOUTS_BUCKET` | tidak | Default `room-layouts` — gambar visualisasi tata letak After dari AI. |
| `AI_PROVIDER` | tidak | `gemini` atau `openai`; jika kosong dipilih otomatis dari key yang tersedia. |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | tidak | Default model teks `gemini-3.5-flash-lite`. Key yang sama dipakai untuk image editing bila `GEMINI_IMAGE_API_KEY` kosong. |
| `GEMINI_IMAGE_MODEL` | tidak | Model Gemini image editing untuk foto ruangan yang diunggah; default `gemini-2.5-flash-image`. |
| `GEMINI_IMAGE_API_KEY` | tidak | Opsional; key terpisah khusus image editing. Jika kosong memakai `GEMINI_API_KEY`. |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | tidak | Default model `gpt-4o-mini` (untuk teks; image editing memakai Gemini). |
| `ROOMFIT_MEMORY_STORE` | tidak | `1` untuk memaksa store in-memory; otomatis aktif di Vercel. |

> Panel admin adalah gerbang prototipe. Semua mutasi data tetap diverifikasi ulang di server melalui cookie sesi admin bertanda tangan.

---

## Supabase (Database & Storage)

1. Buat proyek Supabase.
2. Jalankan **`supabase/schema.sql`** lalu **`supabase/seed.sql`** di **SQL Editor**. Keduanya idempotent (aman dijalankan berulang).
   - `schema.sql` membuat/memigrasikan:
     - **`products`** — 29 produk seed IKEA realistis dengan `sku`, `name`, `product_type`, `allowed_rooms`, `style`, `price_idr`, dimensi `P × L × T`, `front_clearance_cm` / `side_clearance_cm` / `clearance_notes`, `rating`, `rating_count`, `image_url` (foto IKEA lokal terverifikasi), `image_verified`, `photo_credit` — **tanpa kolom stok**. Skema lama (`category`, `room_types`, `stock`) otomatis dimigrasikan/dibersihkan.
     - **`recommendation_logs`** — riwayat `room_type`, `product_types`, ukuran & clearance, gaya, anggaran, daftar rekomendasi + `% Fit` + alasan, ringkasan, serta `visualization_status` dan URL Before/After. Untuk visualisasi foto ruangan AI tersedia kolom nullable `room_photo_url`, `ai_visualization_url`, `ai_visualization_status` (migrasi terpisah: `supabase/room-visualization-migration.sql`).
     - **`wishlists`** — favorit pengguna dengan FK `product_id → products.id` dan unique `(user_key, product_id)`.
     - Tabel pendukung aplikasi: `clearance_rules`, `room_projects`, `room_recommendations`, `reservations`, `ai_logs`; RLS aktif (akses hanya via service role).
     - Dua bucket Storage publik: **`room-photos`** (JPEG/PNG/WebP, maks. 4 MB) dan **`room-layouts`** (SVG/PNG/JPEG/WebP untuk visualisasi After).
   - `seed.sql` berisi 29 produk, 10 aturan clearance, 2 contoh `recommendation_logs`, dan 4 `wishlists` dummy dengan `on conflict ... do update` (tabel riwayat lama tetap tersedia di skema dan terisi otomatis saat aplikasi dipakai).
3. Isi kredensial di **`.env.local`** (sudah disediakan templatnya; file ini di-.gitignore):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   SUPABASE_ROOM_PHOTOS_BUCKET=room-photos
   SUPABASE_ROOM_LAYOUTS_BUCKET=room-layouts
   ```
4. Restart server. `getStore()` otomatis memilih `SupabaseStore` bila URL dan service-role key terisi. Upload sketsa/foto ruangan masuk ke bucket `room-photos`; `POST /api/visualize-layout` menyimpan SVG After ke `room-layouts` dan memperbarui `recommendation_logs` (status `ready`/`failed`/`skipped`). Jika foto ruangan diunggah dan `GEMINI_API_KEY` (atau `GEMINI_IMAGE_API_KEY`) terisi, `POST /api/room-visualization` menjalankan AI image editing dan menyimpan hasilnya ke bucket `room-layouts`. Jalankan `supabase/room-visualization-migration.sql` bila database sudah pernah dibuat sebelum fitur ini. Tanpa Supabase, aplikasi memakai fallback lokal & inline SVG.

Tanpa Supabase di Vercel, data hanya bertahan di memori instance; konfigurasikan Supabase untuk deployment nyata.

> **Catatan deploy Vercel:** `.env.local` tidak ikut ter-commit. Tanpa environment Supabase di Vercel, aplikasi memakai LocalStore in-memory per instance serverless. Sebagai jaring pengaman, `POST /api/room-visualization` dapat menerima konteks snapshot `{ room, skus, room_photo_url }` saat project tidak ditemukan di instance tersebut dan tetap memvalidasi ulang terhadap katalog/aturan sebelum compositing lokal. Tetap konfigurasikan env Supabase di Vercel agar project, foto (`room-photos`), dan hasil (`room-layouts`) tersimpan permanen lintas instance.


---

## AI Provider (opsional)

- **Rekomendasi** — `POST /api/recommend` memakai pipeline 4 tahap yang ketat:
  1. **Room Match** — katalog di-hard-filter dengan `ROOM_CATEGORY_MAP` + `SKU_ROOM_ROLES` (`lib/room-categories.ts`). Contoh: kamar tidur hanya bed/wardrobe/side table/clothing storage; ruang tamu hanya sofa/meja kopi/rak TV-pajangan/kursi santai; ruang kerja hanya desk/office chair/office shelf; dapur/ruang makan hanya dining table/dining chair/kitchen storage. Produk lintas ruangan tidak pernah masuk daftar.
  2. **fitEngine** — cek dimensi + clearance + anggaran. Item disimpan dengan flag `room_allowed`, `within_budget`, dan `eligible`; hanya item eligible (ruangan sesuai + muat + dalam anggaran) yang dianggap "Sesuai".
  3. **AI Ranking & Alasan** — jika provider aktif, hanya kandidat eligible (maks. 8) yang dikirim ke Gemini (`gemini-3.5-flash-lite` default) / OpenAI. Prompt menyertakan `room_type`, `allowed_categories`, dan `allowed_roles`; AI dilarang menyebut SKU/harga di luar kandidat. Hasil AI divalidasi ulang dan dibersihkan lagi sebelum dikembalikan/disimpan. Kegagalan provider → fallback mulus ke scoring lokal dan dicatat di `ai_logs`.
  4. **Visualisasi** — `POST /api/visualize-layout` hanya menempatkan item yang sudah lolos Tahap 1–3 ke gambar SVG Before/After; SKU lintas ruangan, over-budget, tidak muat, atau tidak dikenal ditolak dan dicatat di `rejected`.

  Jika tidak ada kandidat eligible, API tidak memanggil AI; UI menampilkan empty state ramah dengan saran longgarkan anggaran, kurangi clearance, atau ubah ukuran ruangan — tanpa menyusupkan produk dari ruangan lain.
- **Visualisasi foto ruangan AI (kondisional — compositing 2D lokal)** — hanya berjalan bila pengguna **mengunggah foto ruangan** di Langkah 4. Tanpa foto, tampilan & alur hasil rekomendasi (termasuk Before/After SVG) tidak berubah sama sekali. Dengan foto: foto asli diunggah ke bucket `room-photos`, lalu `POST /api/room-visualization` **sepenuhnya memakai compositing/penataan 2D lokal (`lib/local-compositing.ts`, sharp)** — **API image-Gemini tidak dipanggil** pada jalur upload sehingga tidak ada error kuota Gemini. Compositor mengambil maksimal 4 furnitur eligible (Tahap 1–3), membuat cutout transparan tervalidasi (PNG transparan diprioritaskan; JPG studio dihapus background-nya; trim alpha ketat, rasio transparansi & dimensi minimum divalidasi), lalu menata furnitur berbasis **zona fungsi ruang** pada pita lantai **78%–88% tinggi foto** dengan anchor bottom-center: **zona media/dinding** — KALLAX di tengah-belakang x≈60% baseline 79,5% (lebar maks. 22%) dan BESTÅ/TV bench di dinding kanan x≈86% baseline 80,5% (lebar maks. 27%) dengan jeda; **zona duduk/fokal** — DYVLINGE di kiri-depan x≈22,5% baseline 86% dengan rotasi halus ±4,5° menghadap tengah/area TV; **meja samping** (LACK Meja Samping/LACK-02) ditempatkan dinamis di sisi kursi; LACK Meja Kopi di x≈48,5% baseline 87%. Tinggi/lebar dihitung sebagai persentase tinggi kanvas dengan skala perspektif kedalaman dari garis lantai (0,74 di 78% → 1,08 di 88%) dan rotasi halus per profil; setiap furnitur mendapat **contact shadow** elips hitam semi-transparan ber-blur tepat di titik lantai. Parameter `active_sku` dari Tata Letak Ruangan diprioritaskan agar sinkron dengan Before/After. Produk yang gagal/tidak muat slot masuk `unplaced_products` (tidak digambar sebagian) dan tetap tersedia di daftar rekomendasi. **Tidak ada label yang dibakar ke gambar**; daftar furnitur yang ditata tampil sebagai pill di bawah gambar + tooltip `title`. Hasil JPEG disimpan ke bucket `room-layouts`, URL/status dicatat di `recommendation_logs`, panel berlabel **Pratinjau Produk di Ruangan** dengan caption **Simulasi Produk pada Foto Ruangan** serta keterangan **Produk IKEA divisualisasikan secara lokal (2D) ke dalam foto ruangan. Hasil merupakan ilustrasi penempatan produk, bukan tata letak akhir.**, dan URL hasil disimpan di snapshot sesi agar reload tidak memanggil endpoint lagi.
- **Ekstraksi sketsa** — `POST /api/fit-check` dengan gambar memanggil Vision LLM untuk membaca dimensi. Hasilnya hanya saran yang mengisi formulir dan tetap bisa diedit manual (kembali ke Langkah 1). Tanpa API key, sketsa tetap disimpan dan dicatat “ekstraksi otomatis nonaktif”.
- Semua panggilan AI hanya dari server, memakai timeout, dan tidak pernah dari browser.

---

## Perhitungan % Fit dan clearance

0. **Room match (hard filter)** — sebelum geometri dihitung, produk wajib lolos allowlist jenis ruangan (`ROOM_CATEGORY_MAP` + tag peran produk). Produk lintas ruangan tidak pernah dievaluasi sebagai kandidat.
1. **Ruang bersih** — `W = panjang − 2 × clearance`, `D = lebar − 2 × clearance` (minimal 100 cm di tiap sisi).
2. **Cek muat per kategori** — orientasi normal: `lebar + 2 × clearance_samping ≤ W` dan `kedalaman + clearance_depan ≤ D`; orientasi diputar 90° juga diuji. Tinggi furnitur harus `≤ tinggi ruang`. Batas anggaran menjadi syarat eligible: `harga ≤ budget_idr`.
3. **Skor % Fit (0–100)** — dimensi 30, gaya 25 (cocok persis; 17 jika kompatibel; 8 jika kontras), anggaran 20, kategori 15, ketersediaan katalog 10 (field `stock` internal, tidak ditampilkan sebagai fitur stok).
4. **Aturan clearance** per kategori tersimpan di `clearance_rules` dan dapat diubah di **Admin → Settings**.

---

## API Routes

| Method & path | Akses | Fungsi |
|---|---|---|
| `POST /api/auth/login` | publik | `{ role: "customer" \| "admin", pin?, name?, email? }` → set cookie sesi. |
| `POST /api/auth/register` | publik | Validasi nama/email/kata sandi dummy lalu set sesi customer. |
| `POST /api/auth/logout` | publik | Hapus cookie sesi. |
| `GET /api/auth/session` | publik | Info sesi aktif `{ authenticated, role, name, email }`. |
| `POST /api/fit-check` | publik | Validasi geometri + upload sketsa; mengembalikan `{ room_area_cm2, usable_width_cm, usable_depth_cm, max_height_cm, extracted_notes, confidence }` + field tambahan. |
| `POST /api/recommend` | publik/customer | Menghitung rekomendasi dengan pipeline room allowlist → fitEngine → AI → sanitasi, menyimpan proyek + rekomendasi + log, mengembalikan `{ recommendations, summary, project_id, room_policy, eligible_count, … }`. `recommendations[]` memuat `sku, category, fit_status, room_allowed, room_roles, within_budget, eligible, ai_score, reason, fit, score_breakdown`. |
| `POST /api/visualize-layout` | publik/customer | Tahap 4: menerima `{ project_id, active_sku? }` atau `{ room, budget_idr?, skus?, recommendations? }`; hanya menempatkan item yang lolos Tahap 1–3 lalu mengembalikan `{ before, after, layout_items, placements, rejected, room_type, allowed_categories, allowed_roles, empty, message }` (SVG Before/After + metadata). SKU lintas ruangan/over-budget/tidak muat ditolak. |
| `POST /api/room-visualization` | publik/customer | Kondisional (hanya jika proyek punya foto ruangan): menjalankan **compositing/penataan 2D lokal** (`lib/local-compositing.ts`, sharp) untuk menata furnitur eligible (maks. 4) di lantai ruangan berdasarkan rasio tinggi kanvas, slot lantai 78%–88%, contact shadow, tanpa label di gambar; hasil JPEG disimpan ke bucket `room-layouts`. API image-Gemini tidak dipanggil pada jalur ini. Respons `{ ok, status: ready, room_photo_url, image_url, products, unplaced_products, model: local-compositing-v1, fallback: true, message }`. |
| `GET /api/products`, `POST /api/products` | publik / admin | Katalog & tambah produk. |
| `PATCH /api/products/[id]`, `DELETE /api/products/[id]` | admin | Ubah/hapus produk. |
| `GET /api/rules`, `PATCH /api/rules/[id]` | publik / admin | Aturan clearance. |
| `GET /api/admin/overview` | admin | Statistik dashboard, riwayat permintaan + item tata letak, produk, aturan, dan meta sistem. |
| `GET /api/admin/export` | admin | Mengunduh laporan `.xlsx` (5 sheet: Ringkasan, Produk, Permintaan, Aturan Clearance, Tren 7 Hari). |
| `GET /api/track?q=` | publik | Ambil proyek + rekomendasi berdasarkan ID proyek (dipakai untuk membuka ulang hasil). |
| `GET /api/uploads/[name]` | publik | Menyajikan sketsa lokal yang tervalidasi. |
| `POST /api/reservations`, `PATCH /api/reservations/[id]`, `GET /api/reservations` | publik / admin | Endpoint reservasi pickup yang dipertahankan dari iterasi sebelumnya (tidak dipakai UI SmartSpace saat ini). |

Validasi upload: MIME terdaftar + **magic bytes** JPEG/PNG/WebP, ukuran maks. 4 MB, nama file di-randomize, `X-Content-Type-Options: nosniff`.

---

## Struktur proyek

```
app/
  page.tsx                       Beranda IKEA SmartSpace
  login/page.tsx, register/      Autentikasi terbagi dua + demo login
  recommend/page.tsx             Wizard 4 langkah + hasil
  products/page.tsx              Katalog
  products/[id]/page.tsx         Detail produk
  wishlist/page.tsx              Favorit
  admin/page.tsx                 Panel Admin (PIN lock + sidebar + 4 seksi)
  api/                           Route handlers
  globals.css, smartspace.css    Token desain + komponen SmartSpace
  layout.tsx, not-found.tsx
components/
  site-header.tsx (navbar ramping), site-footer.tsx (footer ringkas), brand.tsx
  auth-screen.tsx, favorite-button.tsx, product-card.tsx, product-gallery.tsx
  editorial-carousel.tsx, before-after-slider.tsx, layout-preview.tsx
  product-browser.tsx, recommend-wizard.tsx, recommend-results.tsx
  room-plans.tsx, product-illustration.tsx
  admin/admin-app.tsx, admin-dashboard.tsx, admin-products.tsx,
  admin-analytics.tsx, admin-settings.tsx, admin/charts.tsx
  ui/modal.tsx
lib/
  types.ts, seed.ts, seed-db.ts, fit-check.ts (fitEngine deterministik), scoring.ts, ai.ts
  validation.ts, upload.ts, auth.ts, format.ts, product-display.ts
  wishlist.ts, admin-stats.ts, xlsx.ts (penulis .xlsx tanpa dependensi eksternal)
  store.ts, store-local.ts, store-supabase.ts
supabase/
  schema.sql, seed.sql
public/fonts/                    Plus Jakarta Sans + JetBrains Mono (self-hosted)
```

---

## Batasan prototipe

- Login/daftar tidak membuat akun asli; hanya cookie sesi bertanda tangan. Kata sandi tidak disimpan.
- Favorit disimpan di `localStorage` browser (`smartspace_wishlist_v1`).
- Rating, ulasan, varian ukuran simulasi, dan seluruh angka harga adalah dummy.
- Foto produk & interior berasal dari CDN gambar publik IKEA dan disimpan lokal untuk keperluan prototipe; nama produk mengikuti katalog IKEA AS.
- Grafik tren memakai tanggal rekomendasi tersimpan (7 hari terakhir, zona WIB).
- “Pengguna Aktif” = jumlah nama pelanggan unik yang memiliki proyek/permintaan rekomendasi.
- AI dan Supabase sepenuhnya opsional; tanpa keduanya aplikasi tetap berfungsi dengan data lokal.
