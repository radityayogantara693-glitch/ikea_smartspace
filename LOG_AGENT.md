# Log Agent — IKEA SmartSpace

## 2026-12-22 — Mikro-animasi & transisi halus (v5)

### Ringkasan
Menambahkan mikro-interaksi ringan berbasis CSS (`transform` & `opacity` sebagai prioritas, durasi 150–320 ms, easing `ease-out`) tanpa library animasi tambahan. Semua animasi menghormati `prefers-reduced-motion: reduce`.

### Perubahan per area
- **Beranda (`/`)** — `app/page.tsx`, `app/smartspace.css`
  - Fade-up bertahap pada eyebrow, judul hero, subjudul, CTA kuning “Mulai Sekarang”, kartu badge hero, dan quick-action bar (`ss-anim-fade-up`, delay 70–320 ms).
  - Hover zoom `scale(1.04)` pada foto carousel Inspiration, kartu produk katalog, dan kartu favorit; ikon quick-action membesar `1.06`; CTA memiliki feedback tekan `scale(0.97)`.
- **Stepper & Form (`/recommend`)** — `components/recommend-wizard.tsx`, `app/smartspace.css`
  - Panel langkah 1–4 dibungkus `.ss-step-panel` dengan `key` per langkah sehingga tiap perpindahan memutar animasi slide + fade `ss-step-in` (280 ms).
  - Indikator langkah aktif memiliki ring pulse (`ss-step-ring`) pada nomor langkah; tetap berhenti otomatis pada reduced motion.
  - Saat AI memproses, kartu loading menampilkan **shimmer skeleton** (`ss-ai-skeleton`, `.ss-skeleton::after`) dengan sheen yang bergeser via `translateX` (`ss-skeleton-sweep`).
- **Hasil Rekomendasi & Before/After** — `components/recommend-results.tsx`, `components/before-after-slider.tsx`, `app/smartspace.css`
  - Kartu rekomendasi muat/belum muat memakai **staggered fade-in** (`ss-anim-reco`, delay 55 ms per kartu, maks. 8 kartu).
  - Toggle **Before / After / Bandingkan** kini menganimasikan `clip-path` layer Before dan `transform` divider (300 ms) hanya saat preset diklik (`is-animating`); geser manual range tetap instan tanpa lag.
  - Divider memakai container query unit (`cqw`) agar posisi tetap presisi saat responsif.
- **Favorit & Detail Produk (`/wishlist`, `/products/[id]`)** — `components/favorite-button.tsx`, `components/product-gallery.tsx`, `app/smartspace.css`
  - Tombol `Simpan ke Favorit` / ikon hati menjalankan **scale pop** (`ss-fav-pop`, 260 ms) setiap klik, termasuk klik cepat beruntun dan aktivasi keyboard; tombol tidak pernah di-disable atau di-remount sehingga fokus tetap terjaga.
  - Ganti thumbnail galeri memicu fade/scale halus pada foto utama (`ss-gallery-in`, 280 ms); thumbnail aktif tetap memakai transisi border/shadow.
- **Navbar & Admin (`/admin`)** — `components/admin/admin-app.tsx`, `app/smartspace.css`
  - Menu mobile dibuka dengan animasi **slide-down + fade** (`ss-menu-down`, 250 ms).
  - Perpindahan section admin (Dashboard/Products/Analytics/Settings) memakai fade-up panel (`ss-admin-panel-in`, 260 ms); tombol sidebar aktif memiliki transisi background/color/transform/box-shadow; drawer mobile memakai transisi transform 300 ms.
  - Baris tabel admin mendapat hover halus (background `#f3f7fb` + aksen garis kiri biru) dengan transisi 180 ms.
- **Aksesibilitas & performa**
  - Blok `@media (prefers-reduced-motion: reduce)` di akhir `app/smartspace.css` mematikan seluruh animasi/transisi dekoratif dan menghapus transform hover; elemen tetap langsung terlihat.
  - Semua animasi masuk memakai base state terlihat (tanpa `opacity: 0` permanen), sehingga konten tidak pernah tersembunyi bila animasi dinonaktifkan.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Playwright (Chromium):
  - Beranda: animation name/duration/delay benar, hover zoom terukur `matrix(1.04, …)`.
  - Wizard: panel langkah beranimasi `ss-step-in`, ring indikator aktif `ss-step-ring`, skeleton shimmer `ss-skeleton-sweep` muncul lalu hilang setelah hasil tampil, baris hasil `ss-reco-in` dengan delay bertingkat dan opacity akhir 1.
  - Before/After: divider berpindah presisi (tengah → kiri/After → kanan/Before), transisi `clip-path`/`transform` aktif saat toggle, range manual tetap instan.
  - Favorit: pop `ss-fav-pop` terpicu pada PDP, hasil rekomendasi, klik ganda, dan Enter; `disabled=false` selalu.
  - Galeri: foto utama berganti dengan animasi `ss-gallery-in`.
  - Admin: panel section `ss-admin-panel-in`, hover baris tabel terverifikasi; menu mobile `ss-menu-down`.
  - `prefers-reduced-motion: reduce`: seluruh animation/transition dekoratif menjadi `none`, konten dan menu tetap terlihat.

## 2026-12-22 — Aturan ketat rekomendasi per jenis ruangan (room allowlist v1)

### Ringkasan
Rekomendasi kini melewati pipeline 4 tahap yang ketat: **Room Match → fitEngine → AI Ranking & Alasan → Visualisasi Tata Letak**. Produk lintas ruangan tidak pernah dikirim ke AI, tidak masuk daftar "Sesuai", dan tidak ditempatkan di Before/After.

### Modul & aturan baru
- **`lib/room-categories.ts`** — sumber kebenaran kebijakan:
  - `ROOM_CATEGORY_MAP`: Kamar Tidur `[bed, wardrobe, side_table, clothing_storage]`; Ruang Tamu `[sofa, coffee_table, tv_shelf, display_shelf, lounge_chair]`; Ruang Kerja `[desk, office_chair, office_shelf]`; Dapur `[dining_table, dining_chair, kitchen_storage]`.
  - `ROOM_CATEGORY_ALLOWLIST`: allowlist label kategori katalog per ruangan; hard-filter memerlukan **kategori diizinkan DAN tag peran cocok**.
  - `SKU_ROOM_ROLES`: tag eksplisit 24 SKU seed agar kategori lebar (`Kursi`, `Penyimpanan`) tidak bocor lintas ruangan (mis. STRANDMON/POÄNG hanya `lounge_chair`, MARKUS hanya `office_chair`, FÖRHÖJA hanya `kitchen_storage`).
  - `normalizeRoomType`: menerima alias `Ruang Makan` / `Dining Room` / `Kitchen` → `Dapur`, `Bedroom` → `Kamar Tidur`, dll.
  - `isProductAllowedForRoom`, `filterProductsForRoom`, `getRoomPolicy`, `isRecommendationEligible`.
- **`lib/types.ts`** — `RecommendationItem` mendapat flag opsional `room_allowed`, `room_roles`, `within_budget`, `eligible` (kompatibel dengan data lama).
- **`lib/scoring.ts`** — `buildLocalRecommendations` memfilter katalog di Stage 1 sebelum scoring; `scoreProduct` mengisi flag; `eligible = room_allowed && fit_status && within_budget`; `fit_count`/`fit_pass_rate` dihitung dari item eligible; `buildLocalSummary` menyebut ruangan, saran anggaran/clearance, dan empty-state; `sanitizeRecommendationItems` memvalidasi ulang item tersimpan/AI terhadap katalog & ruangan saat ini.
- **`lib/validation.ts`** — `room_type` dinormalisasi via `normalizeRoomType` (mendukung alias Ruang Makan → Dapur).
- **`lib/ai.ts`** — default model Gemini `gemini-3.5-flash-lite`; `enhanceRecommendationsWithAi` hanya mengirim maksimal 8 kandidat `eligible` (Stage 1 + 2 lolos); prompt sistem & payload menyertakan `room_type`, `allowed_categories`, `allowed_roles`; AI dilarang memilih/menyebut SKU di luar candidates atau kategori ruangan lain; guard SKU/harga memakai daftar kandidat; jika 0 kandidat AI tidak dipanggil.
- **`app/api/recommend/route.ts`** — menerapkan pipeline, hanya memanggil AI jika ada kandidat eligible, menyimpan `room_policy` & stage info di log, dan menjalankan `sanitizeRecommendationItems` sekali lagi sebelum response/disimpan.
- **`app/api/visualize-layout/route.ts`** + **`lib/layout-visualization.ts`** — endpoint Tahap 4 baru: menerima `project_id` atau `room` + `skus/recommendations`; menghitung ulang Stage 1–3 dari katalog/rules; hanya item eligible yang ditempatkan; SKU lintas ruangan, tidak dikenal, tidak muat, atau over-budget masuk `rejected`; mengembalikan SVG `before`/`after`, `layout_items`, `placements`, `empty`, `message`.
- **`app/recommend/page.tsx`** — hasil tersimpan via `?result=` divalidasi ulang dengan `sanitizeRecommendationItems`.
- **`components/recommend-results.tsx`** — tab **Sesuai / Belum sesuai**; tab "Sesuai" hanya item eligible; over-budget tampil di tab kedua dengan pill "Di atas anggaran"; default tab "Sesuai" agar empty state ramah langsung terlihat dengan saran longgarkan anggaran / kurangi clearance / ubah ukuran; Before/After mengambil layout tervalidasi dari `/api/visualize-layout` (fallback ketat lokal).
- **`lib/admin-stats.ts`** — thumbnail riwayat & item teratas hanya dari item eligible/sesuai ruangan.
- **`lib/seed.ts`, `lib/seed-db.ts`, `supabase/seed.sql`** — `room_types` produk diselaraskan dengan peta ketat (mis. LACK ditambah Kamar Tidur; EKET/RASKOG tanpa Ruang Tamu; STRANDMON/POÄNG hanya Ruang Tamu; MICKE/LAGKAPTEN/ALEX hanya Ruang Kerja); seed SQL diregenerasi.
- **`AGENTS.md`, `README.md`, `.env.example`** — aturan ketat, endpoint visualisasi, dan default model Gemini didokumentasikan.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Uji API (Playwright/HTTP):
  - `/api/recommend` untuk Kamar Tidur, Ruang Tamu, Ruang Kerja, dan `Ruang Makan` (alias Dapur): tidak ada SKU lintas ruangan; `total_evaluated` = 6/11/7/6 kandidat ruangan; flag `room_allowed/within_budget/eligible` konsisten; kategori sesuai allowlist.
  - Anggaran Rp 500.000 di Dapur: `eligible_count=0`, semua item tetap Dapur dengan `within_budget=false`, summary menyarankan longgarkan anggaran/kurangi clearance; AI tidak dipanggil.
  - `/api/visualize-layout`: tanpa seleksi hanya menempatkan item eligible; injeksi SKU lintas ruangan (`MALM-01`, `SANDSBERG-01`, `MICKE-01`, `EKET-01`, `RASKOG-01`, `FORHOJA-01`) & SKU tak dikenal ditolak di `rejected` dan tidak muncul di SVG After; budget rendah → `empty=true`; `project_id` memakai urutan rekomendasi tersimpan dan tetap menolak seleksi lintas ruangan; room_type tidak valid → 422.
- Uji UI Playwright:
  - Hasil Ruang Tamu: hanya produk ruang tamu di tab "Sesuai" (11 sesuai dari 11 kandidat), Before/After terisi, request `/api/visualize-layout` terkirim.
  - Dapur budget Rp 500.000: tab "Sesuai" menampilkan empty state ramah + tombol "Longgarkan anggaran / ubah clearance"; tab "Belum sesuai" hanya menampilkan furnitur Dapur dengan pill "Di atas anggaran".

## 2026-12-22 — Snapshot rekomendasi terakhir & tombol kembali dari Detail Produk

### Ringkasan
Hasil rekomendasi terakhir kini disimpan per-tab di `sessionStorage`, sehingga pengguna dapat membuka Detail Produk lalu kembali ke `/recommend` tanpa mengisi ulang formulir. Snapshot mencakup input ruangan, daftar produk + `% Fit` + alasan, ringkasan, serta URL gambar Before/After tervalidasi.

### Perubahan
- **`lib/recommend-snapshot.ts` (baru)**
  - Key `smartspace_last_recommendation_v1`, versi 1, berisi `input` (`room_type`, `style`, panjang/lebar/tinggi, clearance, anggaran, nama rencana), `result` lengkap (`RecommendResultData`), dan `visualization` (`before_url`, `after_url`, `active_sku`, `layout_items`).
  - Helper `readRecommendSnapshot`, `writeRecommendSnapshot`, `saveRecommendSnapshot`, `saveRecommendResultPreservingVisualization`, `updateRecommendSnapshotVisualization`, `clearRecommendSnapshot`, `svgToDataUrl`, serta validasi bentuk data `isValidRecommendSnapshot`.
  - Data kosong/rusak/tidak valid dibersihkan dan fallback mulus ke form tanpa error teknis; akses storage yang diblokir tidak melempar error.
- **`components/recommend-wizard.tsx`**
  - Saat mount: memakai `initialResult` dari `?result=...` bila ada, atau memulihkan snapshot `sessionStorage` dan memulihkan nilai form + URL `?result=<project_id>` (state history Next.js dipertahankan agar `router.back()` tetap benar). Tidak ada snapshot → form normal. Placeholder singkat "Memuat hasil rekomendasi…" mencegah kedipan form.
  - Setelah `POST /api/recommend` sukses: snapshot disimpan segera; `RecommendResults` memperkaya snapshot dengan `before_url`/`after_url` dari `/api/visualize-layout`.
  - Tombol **“Ubah Kebutuhan”** (sebelumnya “Rekomendasi baru”) memanggil `clearRecommendSnapshot()`, mengosongkan hasil, mempertahankan nilai form untuk diedit, dan mengembalikan URL ke `/recommend`.
  - `restart()` dan submit memakai `window.history.replaceState(window.history.state, ...)` agar state internal router Next.js tidak terhapus.
- **`components/recommend-results.tsx`**
  - Menerima callback `onVisualization`; memanggil `/api/visualize-layout` untuk setiap hasil (termasuk empty state) dan menyimpan `before_url`/`after_url` (SVG data URL) ke snapshot.
  - Label tombol restart menjadi **“Ubah Kebutuhan”**.
  - Tautan **Lihat Detail** dari hasil menambahkan `?from=recommend` pada URL Detail Produk.
- **`components/back-to-recommendation.tsx` (baru)** + **`app/products/[id]/page.tsx`**
  - Satu tombol pill `← Kembali ke Rekomendasi` di bagian atas halaman, gaya IKEA (`#0058A3`, border biru, hover isi biru, `rounded-full`), ikon `ArrowLeft`.
  - Jika datang dari `/recommend` (`?from=recommend` atau `document.referrer` dari `/recommend`) dan ada riwayat → `router.back()`; selain itu langsung ke `/recommend` (snapshot dipulihkan; jika kosong tampil form).
  - Breadcrumb lama dan tautan alternatif “Semua produk” dihapus dari halaman Detail Produk; tetap satu tombol navigasi di atas, rapi di desktop & mobile.
- **`app/smartspace.css`** — styling `.ss-pdp-top` & `.ss-back-recommend` (termasuk reduced-motion).

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Playwright (Chromium):
  - Submit wizard → snapshot `sessionStorage` berisi input 420×360×280, clearance 40, anggaran 15 jt, 11 rekomendasi dengan skor/alasan, 4 item tata letak, serta `before_url` & `after_url` berawalan `data:image/svg+xml`.
  - Reload `/recommend?result=...` → hasil + Before/After tampil, snapshot tetap memiliki URL visualisasi.
  - Navigasi penuh ke `/recommend` tanpa query (tab yang sama) → hasil dipulihkan dari snapshot, form tidak tampil, URL kembali `?result=...`, daftar produk sama persis.
  - Dari hasil → Detail Produk (`?from=recommend`) → tombol **Kembali ke Rekomendasi** → `router.back()` → hasil & daftar produk pulih.
  - Dari katalog → Detail Produk → tombol kembali → langsung ke `/recommend` → hasil dari snapshot pulih.
  - **Ubah Kebutuhan** → snapshot `null`, form muncul dengan nilai ukuran terakhir (420/360/40), reload tetap menampilkan form.
  - Tab baru tanpa snapshot / snapshot JSON rusak / bentuk data tidak valid → form tampil tanpa error teknis; data rusak dibersihkan.
  - Mobile 390px: tombol kembali terlihat, lebar 211px, tinggi 44px, tanpa horizontal overflow.

## 2026-12-22 — Label tombol kembali Detail Produk
- Teks tombol navigasi di bagian atas `/products/[id]` diubah dari `Kembali ke Rekomendasi` menjadi `Kembali` (ikon panah kiri, gaya pill biru IKEA, posisi, dan logika `router.back()` / fallback `/recommend` + pemulihan snapshot tidak berubah).
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` dan `npm run build` lulus.

## 2026-12-22 — Langkah 4: field "Jenis produk" (opsional) & prioritas ranking/layout

### Ringkasan
Input "Nama rencana (opsional)" di langkah 4 (`Anggaran & Sketsa`) diganti menjadi **Jenis produk (opsional)** dengan quick-select chips, input bebas multi-pilihan, dan integrasi penuh ke `/api/recommend`, `/api/visualize-layout`, serta snapshot `sessionStorage`. Preferensi ini hanya **memprioritaskan** kandidat yang sudah lolos hard-filter ruangan + fitEngine + anggaran; tidak pernah meloloskan produk lintas ruangan.

### Perubahan
- **`lib/product-types.ts` (baru)**
  - `PRODUCT_TYPE_CHIPS = ["Kursi", "Meja", "Sofa", "Rak", "Lemari", "Tempat Tidur"]`, label `Semua`, batas 8 token / 30 karakter.
  - `normalizeProductTypes` / `parseProductTypeInput`: memecah input bebas berdasarkan koma/titik koma/baris baru, menyeragamkan chip kanonik (case-insensitive), membuang `Semua`/`all`/`apa saja`, dedupe.
  - `getProductTypePriority` (2 = cocok langsung nama/kategori, 1 = cocok role/alias seperti `lemari` → kabinet/wardrobe atau `rak` → shelf, 0 = tidak cocok) + `productMatchesProductTypes`.
- **`lib/types.ts`** — `RoomProfile.product_types?: string[]`; `RecommendationItem.product_type_priority?: number`.
- **`lib/validation.ts`** — `validateRecommendPayload` menerima `product_types` dari `room.product_types` atau top-level, menormalkannya, dan menyimpannya di `room`.
- **`lib/scoring.ts`**
  - `scoreProduct` menghitung `product_type_priority`; `sortRecommendations` mengurutkan item eligible berdasar prioritas jenis produk lalu skor (setelah cek ruangan/kecocokan).
  - `buildLocalSummary` menyebut jumlah item yang sesuai fokus jenis produk; bila tidak ada yang cocok, menjelaskan bahwa alternatif tetap sesuai jenis ruangan.
  - `sanitizeRecommendationItems` menghitung ulang `product_type_priority` untuk hasil tersimpan/API.
- **`lib/ai.ts`** — prompt & payload Gemini/OpenAI menyertakan `product_types` + instruksi mengutamakan fokus jenis produk tanpa melanggar `room_type`/`allowed_categories`; `raw_response` mencatat `requested_product_types`.
- **`app/api/recommend/route.ts`** — mencatat `requested_product_types` di log & `top_5.product_type_priority`; `room` response menyimpan `product_types`.
- **`app/api/visualize-layout/route.ts`** — menerima/menormalkan `product_types` dari `room`/top-level/proyek, meneruskannya ke `buildLocalRecommendations`, sehingga item tata letak Before/After mengutamakan jenis produk pilihan (contoh: Dapur + "Meja" → SANDSBERG/LISABO lebih dulu; Ruang Tamu + "Kursi" → POÄNG/STRANDMON lebih dulu). Hard-filter ruangan tetap berlaku (mis. Dapur + "Kursi" tidak pernah menempatkan MARKUS).
- **`components/recommend-wizard.tsx`**
  - State `planName` diganti `productTypes` + `productTypeInput`; nama proyek otomatis `${roomType} ${style}`.
  - Field langkah 4: label **Jenis produk (opsional)**, chips `Semua`, `Kursi`, `Meja`, `Sofa`, `Rak`, `Lemari`, `Tempat Tidur` (multi-pilih), input bebas dengan placeholder `Ketik jenis lain, pisahkan dengan koma…`, tag custom yang bisa dihapus, Enter/koma/blur meng-commit token, Backspace menghapus token terakhir; `Semua`/kosong = rekomendasi normal.
  - Nilai dikirim ke `POST /api/recommend` sebagai `product_types` top-level dan `room.product_types`; dipulihkan/di-simpan lewat snapshot (`input.product_types` + `result.room.product_types`).
- **`components/recommend-results.tsx`** — banner menampilkan chip `Fokus produk: …` (jika ada); request `/api/visualize-layout` menyertakan `product_types`; snapshot visualization tetap tersimpan.
- **`lib/recommend-snapshot.ts`** — `SnapshotInput.product_types` (opsional untuk snapshot lama); `buildSnapshotInput` menormalkan dari `result.room`.
- **`app/smartspace.css`** — gaya chips/tag jenis produk yang ringkas (`ss-type-field`, `ss-type-chips`, `ss-type-tag`).

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Uji API:
  - Ruang Tamu + `Kursi`: STRANDMON/POÄNG (prioritas 2) di atas item lain; + `Meja`: STOCKHOLM/LACK teratas; multi `[Kursi, Meja, Rak buku]`: semua item cocok diprioritaskan; `["Semua"]` ternormalisasi `[]` dan urutan sama dengan baseline.
  - Kamar Tidur + `Lemari` → KLEPPSTAD/PAX teratas; + `Tempat Tidur` → HEMNES/MALM teratas; Dapur + `Meja` → SANDSBERG/LISABO/NORDVIKEN teratas; Ruang Kerja + `Kursi` → MARKUS teratas.
  - Keamanan hard-filter: Ruang Tamu + `Tempat Tidur/Lemari` dan Dapur + `Kursi` tidak pernah mengembalikan/menempatkan produk ruangan lain (MALM, MARKUS, dll. tetap ditolak).
  - `/api/visualize-layout` direct room Dapur + `Meja` → 2 item pertama meja makan; via `project_id` Ruang Tamu + `Kursi` → 2 item pertama POÄNG/STRANDMON; SKU lintas ruangan tetap masuk `rejected`.
- Uji UI Playwright (desktop + mobile 390px):
  - Langkah 4 menampilkan label `Jenis produk (opsional)`, 7 chip, placeholder baru, hint 1 baris; tidak ada teks "Nama rencana".
  - Pilih chip Meja + Kursi dan ketik `Rak buku` + Enter → tag custom muncul; submit mengirim `product_types` ke `/api/recommend` dan `/api/visualize-layout`; hasil menampilkan `Fokus produk: Meja, Kursi, Rak buku` dan item cocok berada di urutan atas.
  - Snapshot `sessionStorage` menyimpan `input.product_types` dan `result.room.product_types`; reload `/recommend` tanpa query memulihkan hasil & fokus produk; **Ubah Kebutuhan** mempertahankan chip/tag terpilih di langkah 4.
  - Klik `Semua` membersihkan pilihan; submit menghasilkan `product_types: []`, tanpa chip fokus, dan urutan normal; tidak ada overflow horizontal di mobile.

## 2026-12-22 — Filter ketat `product_types` (hard-filter Tahap 1) & empty state tanpa fallback jenis lain

### Ringkasan
Aturan sebelumnya yang hanya **memprioritaskan** `product_types` diubah menjadi **hard-filter**. Jika pengguna memilih satu atau lebih jenis produk (selain `Semua`), hanya produk yang cocok dengan `room_type` **DAN** `product_types` yang boleh masuk ke fitEngine, AI, dan visualisasi Before/After. Tidak ada lagi pencampuran jenis produk lain sebagai pengganti.

### Perubahan
- **`lib/product-types.ts`**
  - `getProductTypePriority(product, productTypes, roomType?)` kini mempertimbangkan hanya role yang diizinkan untuk ruangan; pencocokan kanonik `Rak` dibatasi ke buku/display/TV shelf (bukan troli/kabinet), dan alias `Lemari` tidak lagi menarik `kabinet` (free text `kabinet` tetap bisa mencocokkan kabinet secara langsung).
  - `filterProductsByProductTypes(products, productTypes, roomType?)` baru: mengembalikan seluruh produk bila `product_types` kosong/`Semua`, atau hanya produk yang cocok untuk pilihan tertentu.
- **`lib/scoring.ts`**
  - `buildLocalRecommendations` menjalankan Tahap 1 sebagai `room_type` hard-filter → `product_types` hard-filter → Tahap 2 fitEngine; `total_evaluated` hanya menghitung kandidat yang lolos kedua filter.
  - `scoreProduct` menghitung `product_type_priority` dengan konteks ruangan.
  - `buildLocalSummary` menjelaskan empty state spesifik: `"Tidak ada produk [Jenis] untuk [Ruangan] yang cocok..."` dan menegaskan tidak ada jenis/ruangan lain yang diselipkan.
  - `sanitizeRecommendationItems` membuang item yang tidak sesuai `product_types` (perlindungan untuk hasil lama, AI, dan hasil tersimpan `?result=`).
  - `LocalEngineResult.product_types` ditambahkan.
- **`lib/ai.ts`**
  - Prompt menegaskan kandidat sudah difilter ketat untuk `room_type` + `product_types`; AI dilarang menambah/menyarankan produk atau jenis produk di luar `candidates`; payload & `raw_response` memuat `requested_product_types`.
- **`app/api/visualize-layout/route.ts`**
  - Menerima/menormalkan `product_types`; engine lokal membatasi kandidat ke jenis produk terpilih; SKU yang sesuai ruangan tetapi di luar jenis produk pilihan ditolak dengan alasan `Tidak sesuai jenis produk pilihan (...)`. Layout kosong + pesan jelas jika tidak ada produk cocok.
- **`components/recommend-results.tsx` + `components/recommend-wizard.tsx`**
  - Empty state tab **Sesuai** menampilkan pesan spesifik jenis produk, mis. `Tidak ada produk Tempat Tidur untuk Ruang Kerja` / `Tidak ada produk Meja yang cocok ...`.
  - Tombol cepat baru: **Kembali ke Semua** (menghapus filter jenis produk dan langsung menjalankan ulang rekomendasi normal di ruangan/ukuran/anggaran yang sama) dan **Ubah filter** (menghapus snapshot dan membuka langsung Langkah 4 dengan pilihan chip sebelumnya).
  - Tab **Belum sesuai** hanya memuat produk dari jenis yang dipilih; tidak ada jenis lain yang diselipkan.
  - Chip `Fokus produk: …` tetap tampil di banner; snapshot `sessionStorage` tetap menyimpan `input.product_types` + `result.room.product_types` sehingga pilihan bertahan setelah membuka `/products/[id]` dan menekan `← Kembali`.
- **`AGENTS.md`, `README.md`** — aturan `product_types` diperbarui dari prioritas menjadi hard-filter Tahap 1.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Uji API:
  - Ruang Tamu + `Kursi` → hanya STRANDMON/POÄNG (total 2); + `Meja` → hanya STOCKHOLM/LACK; + `Sofa` → hanya KIVIK/UPPLAND/FRIHETEN; + `Rak` → hanya BILLY/KALLAX/BESTA/HEMNES TV; + `Kursi, Meja` → hanya 4 produk tersebut; + `Kursi, Tempat Tidur` → hanya kursi (tidur dibuang); `Semua` → urutan normal 11 kandidat.
  - Kamar Tidur + `Lemari` → hanya KLEPPSTAD/PAX; + `Tempat Tidur` → hanya HEMNES/MALM; + `Rak` → kosong (tanpa fallback). Ruang Kerja + `Kursi` → hanya MARKUS; + `Rak` → hanya KALLAX/BILLY; + `Tempat Tidur` → kosong. Dapur + `Meja` → hanya SANDSBERG/LISABO/NORDVIKEN; + `Kursi` / `Lemari` → kosong. Dapur + `Meja` budget Rp 500.000 → hanya 3 meja (semua over-budget), `eligible_count=0`.
  - `/api/visualize-layout`: Dapur + `Meja` → hanya meja makan; Dapur + `Kursi` → `empty=true`, layout kosong, pesan jelas; Ruang Tamu + `Kursi, Meja` → hanya meja/kursi; `project_id` Kursi + injeksi `STOCKHOLM-01` → ditolak di `rejected`, layout hanya POÄNG.
- Uji UI Playwright (desktop + mobile 390px):
  - Ruang Tamu + chip `Kursi` → tab Sesuai berisi 2 produk kursi saja, `Fokus produk: Kursi`, snapshot `["Kursi"]`; buka Detail Produk → tombol `← Kembali` → hasil & fokus Kursi pulih dari snapshot.
  - Ruang Kerja + `Tempat Tidur` → empty state `Tidak ada produk Tempat Tidur untuk Ruang Kerja`, tombol **Kembali ke Semua** dan **Ubah filter**; klik Kembali ke Semua → rekomendasi normal Ruang Kerja (7 sesuai) tanpa chip fokus, snapshot `[]`.
  - Dapur + `Meja` budget Rp 500.000 → empty state `Tidak ada produk Meja yang cocok`; tab Belum sesuai hanya 3 meja dengan pill `Di atas anggaran`; klik **Ubah filter** → Langkah 4 terbuka, chip `Meja` tetap aktif, snapshot `null`.
  - Mobile: empty state & dua tombol tampil rapi tanpa overflow horizontal.

## 2026-12-22 — Supabase Database & Storage (schema idempotent, 29 produk, buckets, .env.local)

### Ringkasan
Menyiapkan skema Supabase idempotent, seed 29 produk IKEA realistis tanpa kolom stok, tabel riwayat `recommendation_logs`, tabel `wishlists`, dua bucket Storage (`room-photos`, `room-layouts`), serta template `.env.local` untuk menghubungkan aplikasi.

### Perubahan
- **`supabase/schema.sql`** (idempotent)
  - `products`: `product_type`, `allowed_rooms`, `style`, `price_idr`, `width_cm/depth_cm/height_cm`, `front_clearance_cm`, `side_clearance_cm`, `clearance_notes`, `rating`, `rating_count`, `image_url`, `image_verified`, `photo_credit`, deskripsi/warna — **tanpa kolom stok**. Blok migrasi `add column if not exists` + `drop column if exists stock/category/room_types` untuk database lama.
  - `recommendation_logs`: `room_type`, `product_types`, ukuran & clearance, gaya, anggaran, daftar rekomendasi JSON + `% Fit`/alasan, SKU, ringkasan, engine/model, `visualization_status` (`pending|ready|failed|skipped`), `visualization_before_url`, `visualization_after_url`.
  - `wishlists`: `user_key`, `product_id` FK ke `products(id)` on delete cascade, unique `(user_key, product_id)`.
  - Tabel pendukung tetap ada (`clearance_rules`, `room_projects`, `room_recommendations`, `reservations`, `ai_logs`); RLS aktif.
  - Bucket Storage: `room-photos` (JPEG/PNG/WebP, `file_size_limit` 4 MB) dan `room-layouts` (SVG/PNG/JPEG/WebP), idempotent via `on conflict (id) do update`.
- **`supabase/seed.sql`** (idempotent, seluruh insert `on conflict ... do update`)
  - 29 produk (24 sebelumnya + HYLTARP Sofa 3 Dudukan, DYVLINGE Kursi Putar, LACK Meja Samping, BRIMNES Lemari 3 Pintu, LISABO Kursi Makan) dengan foto lokal IKEA terverifikasi, clearance, rating dummy, tanpa kolom stok.
  - 10 aturan clearance, 4 proyek/permintaan, 4 `recommendation_logs`, 3 reservasi, 4 `wishlists` dummy, 4 `ai_logs`.
- **Katalog lokal** — `lib/seed.ts`, `lib/room-categories.ts`, `lib/product-images.ts`, foto baru di `public/images/products/`; total katalog aplikasi juga 29 produk.
- **Integrasi Supabase**
  - `lib/store-supabase.ts`: mapping `product_type ↔ category`, `allowed_rooms ↔ room_types`, mengabaikan `stock` saat create/update; method `createRecommendationLog` & `updateRecommendationLogVisualization`.
  - `lib/store.ts`: tipe `RecommendationLogInput`, `RecommendationVisualizationPatch`, method opsional pada `DataStore`.
  - `app/api/recommend/route.ts`: menulis audit `recommendation_logs` (status visualisasi `pending`) saat store Supabase.
  - `app/api/visualize-layout/route.ts` + `lib/upload.ts`: unggah sketsa ruangan ke bucket `room-photos`; unggah SVG After ke bucket `room-layouts`; respons menyertakan `visualization_status` & `visualization_after_url`, dan memperbarui `recommendation_logs`.
- **Environment**
  - `.env.local` (gitignored) dibuat dengan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ROOM_PHOTOS_BUCKET=room-photos`, `SUPABASE_ROOM_LAYOUTS_BUCKET=room-layouts`, `GEMINI_MODEL=gemini-3.5-flash-lite` — nilai kredensial Supabase dikosongkan agar pengguna mengisi dari dashboard; jika kosong aplikasi tetap memakai fallback lokal.
  - `.env.example` dan README diperbarui.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus.
- `npm run build` — lulus tanpa error.
- Pemeriksaan struktur SQL: 8 tabel terdeteksi; `products` tanpa kolom `stock`; 29 insert produk dengan 29 foto unik yang semuanya ada di `public/images/products/`; 4 `recommendation_logs`; 4 `wishlists`; semua insert seed memakai `on conflict`; kedua bucket ada di schema; semua key env ada di `.env.local` & `.env.example`.
- Server lokal diuji tetap berjalan dengan katalog 29 produk (`GET /api/products` → 29, `GET /` → 200).

## 2026-12-23 — AI Room Visualization kondisional di /recommend (foto ruangan upload)

### Ringkasan
Menambahkan visualisasi foto ruangan berbasis AI image editing yang hanya aktif bila pengguna mengunggah foto ruangan. Tanpa upload, tampilan, tata letak, dan alur rekomendasi dipertahankan sepenuhnya.

### Perubahan
- **lib/ai-image.ts** — konfigurasi image editing (GEMINI_IMAGE_MODEL default gemini-2.5-flash-image, key GEMINI_API_KEY atau GEMINI_IMAGE_API_KEY) dan pemanggilan Gemini image editing dengan fallback modality; hanya menerima daftar produk eligible dari pemanggil.
- **lib/upload.ts** — saveAiRoomVisualization() menyimpan hasil AI ke Supabase bucket 
oom-layouts (i-visualizations/<tahun>/<uuid>.<ext>); loadRoomPhotoImage() memuat foto asli dari URL Supabase 
oom-photos / upload lokal / data URL dengan validasi ketat (anti-SSRF, magic bytes, maks. 4 MB).
- **pp/api/room-visualization/route.ts** — endpoint baru POST /api/room-visualization: validasi project_id, cek foto upload, ambil hanya item eligible (maks. 4) dari rekomendasi tersimpan, panggil AI, simpan hasil, dan perbarui status di 
ecommendation_logs.
- **components/ai-room-visualization.tsx** — panel kondisional **AI Room Visualization** (loading, Sebelum/Hasil AI, error + Coba lagi); URL hasil disimpan di snapshot sesi sehingga reload tidak memanggil model ulang.
- **components/recommend-results.tsx, components/recommend-wizard.tsx, lib/recommend-snapshot.ts** — panel hanya dirender saat 
oom.layout_image_url ada; snapshot visualisasi di-merge agar SVG Before/After dan URL foto AI tidak saling menimpa.
- **lib/store.ts, lib/store-supabase.ts, pp/api/recommend/route.ts** — dukungan kolom nullable 
oom_photo_url, i_visualization_url, i_visualization_status; fallback insert log lama bila migrasi belum dijalankan.
- **supabase/schema.sql + supabase/room-visualization-migration.sql** — kolom nullable dan query ALTER TABLE ... ADD COLUMN IF NOT EXISTS + komentar + grant.
- **.env.example, .env.local** — tambah GEMINI_IMAGE_MODEL=gemini-2.5-flash-image dan GEMINI_IMAGE_API_KEY= (kosong = memakai GEMINI_API_KEY). README.md & AGENTS.md diperbarui.

### Verifikasi
- 	sc --noEmit --noUnusedLocals --noUnusedParameters — lulus; 
pm run build — lulus.
- Playwright tanpa upload: panel AI tidak muncul, tidak ada panggilan /api/room-visualization, Before/After tetap tampil, tanpa page error.
- Playwright dengan upload (tanpa key image): foto asli terunggah ke Supabase 
oom-photos, panel AI muncul dengan pesan konfigurasi + tombol Coba lagi; rekomendasi tetap tampil.
- Uji jalur sukses dengan mock Gemini image API (port 3001): hasil AI tersimpan ke Supabase 
oom-layouts dan dapat diakses (200), panel Sebelum/Hasil AI tampil, reload memulihkan hasil dari snapshot tanpa memanggil endpoint lagi.
- Catatan: migrasi supabase/room-visualization-migration.sql belum dijalankan di database pengguna; hingga dijalankan, update kolom AI di 
ecommendation_logs tercatat gagal di log server (tidak memblokir respons).

## 2026-12-23 — Fallback kompositing lokal saat Gemini Image gagal (429/kuota) pada jalur upload foto

### Ringkasan
Menambahkan fallback deterministik pada /api/room-visualization: bila Gemini Image gagal (mis. 429/kuota habis), foto ruangan asli dari bucket 
oom-photos ditempeli gambar produk rekomendasi yang eligible secara proporsional dengan bayangan tipis, lalu hasilnya disimpan ke 
oom-layouts. Jalur tanpa upload foto tidak berubah.

### Perubahan
- **lib/local-compositing.ts** (baru) — kompositing lokal dengan sharp: auto-orient + normalisasi foto maks. 1400px, pilih gambar produk (utamakan PNG transparan: sibling .png atau public/images/products/transparent/<basename>.png; fallback JPG dengan sudut membulat), skala tinggi proporsional berdasarkan height_cm (maks. 4 produk, clamp 16–30% tinggi foto), susun di baris bawah, bayangan tipis dari alpha produk (blur + offset), output JPEG q88. Mengembalikan used, skipped, uffer, mime.
- **pp/api/room-visualization/route.ts** — catch kegagalan Gemini memanggil compositeRoomPhotoLocally; jika berhasil simpan ke 
oom-layouts, update 
ecommendation_logs status 
eady, respons { status: ready, fallback: true, model: local-compositing-v1, message }; jika fallback juga gagal baru kirim pesan kuota/gagal. Respons sukses Gemini menambahkan allback: false.
- **components/ai-room-visualization.tsx** — payload/flag allback; label panel berubah menjadi **Hasil Komposit** / **Komposit lokal furnitur IKEA** dan alt text yang sesuai; flag disimpan di snapshot.
- **components/recommend-results.tsx, lib/recommend-snapshot.ts** — simpan i_photo_fallback di snapshot agar reload tetap menampilkan label komposit tanpa memanggil ulang endpoint.
- **package.json / package-lock.json** — sharp@0.35.6 dijadikan dependency eksplisit (sebelumnya hanya opsional transitif di Next).
- **README.md, AGENTS.md** — dokumentasi fallback, konvensi PNG transparan, dan dependency sharp.

### Verifikasi
- 	sc --noEmit --noUnusedLocals --noUnusedParameters — lulus; 
pm run build — lulus.
- Uji nyata dengan Gemini key saat ini (masih 429 free tier): POST /api/room-visualization project upload lama → 200, status: ready, allback: true, model: local-compositing-v1, 4 produk (STOCKHOLM, POÄNG, HEMNES TV Unit, STRANDMON) berhasil ditempel; hasil JPEG tersimpan di 
oom-layouts dan dapat diakses publik (200, ~380 KB); 
ecommendation_logs.ai_visualization_status=ready dan URL terisi.
- Playwright desktop: tanpa upload → panel AI tidak muncul, tidak ada panggilan /api/room-visualization, Before/After tetap; dengan upload → Gemini 429 tertangani dan panel menampilkan **Hasil Komposit**, gambar asli & hasil komposit 200, pesan kompositing lokal, snapshot i_photo_fallback: true; reload memulihkan label/gambar tanpa panggilan endpoint baru; tanpa page error.

## 2026-12-23 — Upgrade fallback penataan furnitur (furniture staging di lantai, bukan baris ikon)

### Ringkasan
Mengganti fallback kompositing baris kartu di bagian bawah foto dengan penataan furnitur (furniture staging) yang menempel di lantai ruangan: cutout transparan produk asli, skala manusiawi terhadap tinggi ruangan & kedalaman perspektif, posisi tersebar sesuai peran, soft drop shadow, dan pin label elegan.

### Perubahan
- **`lib/local-compositing.ts`** (ditulis ulang)
  - Cutout produk: tetap memprioritaskan PNG transparan (sibling `.png` atau `public/images/products/transparent/<basename>.png`); untuk JPG studio, background putih terhubung dari tepi dihapus otomatis dengan ambang adaptif (bg 255 -> threshold 249; bg 246 -> 242) + feather tepi, lalu di-trim; cache cutout di memori per path.
  - Penempatan lantai: `SLOT_CONFIG` per peran (wall: rak/lemari/TV bench di dinding belakang; sofa/bed di lapisan tengah; table di depan/samping; chair di tengah-kiri/depan); skala `pxPerCm = H * 0.72 / room.height_cm` dikali faktor kedalaman slot, clamp tinggi 9.5–42% H dan lebar maksimum per peran; urutan gambar belakang-depan berdasarkan `z`/baseline.
  - Soft drop shadow: elips alpha bertingkat di lantai (blur sigma, opacity 0.44) di bawah setiap furnitur.
  - Pin label: badge pill putih semi-transparan (90%) border biru, ikon ring ○ + titik kuning, teks nama produk, garis penunjuk ke puncak furnitur; resolusi tabrakan label (label depan diprioritaskan, label lain diangkat) dan pin miring mengikuti posisi furnitur.
  - `compositeRoomPhotoLocally` kini menerima `room.height_cm`; return `used[].placement` (x, baseline_y, depth, role).
- **`app/api/room-visualization/route.ts`** — mengirim `room.height_cm` ke compositor; pesan fallback menjadi "furnitur ditata langsung di lantai ruangan".
- **`components/ai-room-visualization.tsx`** — label badge fallback **Hasil Penataan Ruangan**, caption **Hasil Penataan AI (Visualisasi)**; jalur Gemini sukses memakai **Hasil Penataan AI**; teks loading "AI sedang menata furnitur di lantai ruangan…".
- **`README.md`, `AGENTS.md`** — dokumentasi staging, label baru, dan cutout transparan.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji nyata Gemini 429 -> fallback staging: project Ruang Tamu (STOCKHOLM, POÄNG, HEMNES TV Unit, STRANDMON) menghasilkan 4 cutout transparan di lantai: POÄNG kiri-depan, STOCKHOLM meja di depan-tengah, STRANDMON kanan-depan, HEMNES TV Unit di belakang-kanan; shadow terlihat; pin label tidak bertabrakan (HEMNES diangkat di atas STRANDMON dengan garis penunjuk). File JPEG ±418 KB tersimpan di `room-layouts`.
- Uji Ruang Kerja (EKET, KALLAX, MARKUS, LAGKAPTEN/ALEX): KALLAX cutout terbuka (lubang transparan), MARKUS di kiri-depan, meja LAGKAPTEN di depan-tengah, EKET di belakang-kanan; label rapi; tersimpan di `room-layouts`.
- Playwright desktop: tanpa upload tidak ada panel/panggilan endpoint; dengan upload panel menampilkan **Hasil Penataan Ruangan** + **Hasil Penataan AI (Visualisasi)**, gambar asli & hasil 200, snapshot `ai_photo_fallback: true`, reload tanpa panggilan endpoint baru, tanpa page error.

## 2026-12-23 — Validasi cutout, skala rasio frame, tanpa label di gambar, produk gagal masuk daftar

### Ringkasan
Memperbaiki fallback penataan lokal: label tidak lagi dibakar ke gambar (dipindah ke daftar pill di bawah gambar + tooltip), setiap cutout produk divalidasi & di-trim ketat sebelum digambar, skala dihitung dari rasio tinggi frame/tinggi ruangan, dan produk yang gagal/tidak muat slot lantai tidak digambar sebagian melainkan dikembalikan di `unplaced_products`.

### Perubahan
- **`lib/local-compositing.ts`**
  - `cropValidatedCutout`: nol-kan alpha noise <12, ambil bounding box alpha ketat (>=28), tolak jika <24px atau rasio transparansi <1.5% (mencegah blok persegi/background gagal terhapus), PNG hasil dibentuk dari buffer RGBA yang sudah di-trim.
  - `removeStudioBackground` + cutout cache tetap dipertahankan; PNG transparan asli tetap diprioritaskan.
  - Skala: `basePxPerCm = (H * 0.8) / roomHeightCm`, `targetH = height_cm * basePxPerCm * slot.depth`, clamp 10.5%–46% H, lebar maksimum per peran.
  - Penempatan: `SLOT_CONFIG` kandidat slot lebih banyak per peran, diproses prioritas wall → bed → sofa → other → table → chair; setiap kandidat diuji `overlapRatio` terhadap item yang sudah ditempatkan (maks. 20% area item terkecil); jika tidak ada yang lolos → `unplaced` dengan alasan.
  - `LocalCompositeResult` kini `{ buffer, mime, used, unplaced }` (tanpa `skipped`); tidak ada lagi penggambaran label/pin/teks di dalam gambar.
  - Soft drop shadow elips tetap ada untuk setiap item yang berhasil ditempatkan.
- **`app/api/room-visualization/route.ts`** — payload fallback `products` hanya berisi item yang benar-benar ditata (`composited.used`), plus `unplaced_products`; jalur Gemini sukses mengembalikan `unplaced_products: []`; `AiVisualizationResponse` diperluas.
- **`components/ai-room-visualization.tsx`** — state `stagedProducts`/`unplacedProducts`; panel menampilkan daftar pill **Furnitur di foto ini** di bawah gambar, catatan **Belum ditempatkan di foto** untuk item yang gagal/tidak muat, dan tooltip `title` pada gambar hasil; `onReady` mengirim daftar tersebut ke snapshot.
- **`components/recommend-results.tsx`, `lib/recommend-snapshot.ts`** — menyimpan `ai_photo_products` & `ai_photo_unplaced` di snapshot agar reload menampilkan daftar yang sama.
- **`app/smartspace.css`** — gaya `.ss-ai-photo-legend*`, `.ss-ai-photo-unplaced`.
- **`README.md`, `AGENTS.md`** — dokumentasi validasi, skala, deteksi tabrakan, daftar di bawah gambar, dan aturan tidak menggambar produk gagal.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji nyata fallback 429:
  - Ruang Tamu (HEMNES, STOCKHOLM, POÄNG, STRANDMON): semua 4 ditata tanpa tumpang tindih berat; tidak ada label di gambar; ukuran lebih besar & tersebar (POÄNG kiri, STOCKHOLM depan-tengah, STRANDMON kanan, HEMNES belakang-tengah); JPEG ±408 KB tersimpan di `room-layouts`.
  - Ruang Kerja (EKET, KALLAX, MARKUS, LAGKAPTEN/ALEX): 4 ditata; KALLAX terlihat jelas dengan lubang rak transparan; JPEG tersimpan.
  - Ruang Tamu + filter Rak (BILLY, KALLAX, HEMNES TV, BESTÅ TV Bench): 3 ditata, BESTÅ masuk `unplaced_products` dengan alasan "Tidak muat di slot lantai tanpa menutupi furnitur lain." dan tidak ada potongan acak yang digambar.
- Playwright desktop: tanpa upload panel/endpoint tidak aktif; dengan upload panel menampilkan **Hasil Penataan Ruangan**, **Hasil Penataan AI (Visualisasi)**, daftar pill furnitur di bawah gambar, gambar asli & hasil 200; snapshot `ai_photo_fallback: true`; reload memulihkan hasil + daftar tanpa panggilan endpoint baru; tanpa page error.

## 2026-12-23 — Penataan lantai berbasis garis lantai 78–88% + slot eksplisit DYVLINGE/LACK/KALLAX/BESTÅ

### Ringkasan
Mengganti penempatan fallback lokal menjadi anchor bottom-center pada pita lantai 78%–88% tinggi foto dengan profil slot eksplisit dan skala persentase tinggi kanvas, serta contact shadow yang berpusat tepat di titik lantai.

### Perubahan (`lib/local-compositing.ts`)
- **Pita lantai**: `FLOOR_MIN_Y=0.78`, `FLOOR_MAX_Y=0.88`; `baselineY` setiap item di-clamp ke pita tersebut dan `top = baselineY - height` (anchor bottom-center).
- **Profil slot (`PROFILE_SLOTS`)**: `profileFor(product, role)` memetakan produk ke profil:
  - `chair` (DYVLINGE): slot utama x=0.225, baseline=0.86, depth=0.96, z=6.
  - `coffee_table` (LACK/Meja Kopi): x=0.485, baseline=0.87, depth=0.98, z=5 (tinggi lebih rendah dari kursi).
  - `kallax` (KALLAX): x=0.65, baseline=0.795, depth=0.82, z=1 (tengah-belakang, lebih tinggi di foto).
  - `tv_bench` (BESTÅ/TV Bench): x=0.85, baseline=0.805, depth=0.82, z=2 (dinding kanan).
  - Profil lain (`wall`, `bed`, `sofa`, `table`, `other`) memiliki slot cadangan yang semuanya berada di pita lantai.
- **Skala persentase kanvas**: `targetHeightFraction = clamp((height_cm / roomHeightCm) * 1.05 * slot.depth, minProfile, maxProfile)`; `targetH = fraction * H`; `targetW = targetH * aspect cutout`; batas lebar per profil (`PROFILE_MAX_WIDTH`: chair 0.30, coffee_table 0.37, tv_bench 0.30, kallax 0.23, wall 0.40, bed 0.50, sofa 0.46, table 0.38, other 0.32). Range tinggi: chair 26–43% H, coffee_table 16–32% H, kallax 22–42% H, tv_bench 10–24% H, dll.
- **Contact shadow**: elips hitam semi-transparan opacity 0.5, lebar 0.82×lebar furnitur, tinggi 0.075×lebar, blur sigma 0.35×tinggi elips, berpusat tepat di `baselineY` (`shadowTop = baselineY - shadow.height / 2`).
- **Deteksi tabrakan**: `MAX_OVERLAP_RATIO=0.22`; kandidat slot terbaik dipilih; jika semua kandidat > batas → `unplaced` (tidak digambar).
- Validasi cutout (load, trim alpha ketat, rasio transparansi, dimensi minimum) dan larangan label di dalam gambar tetap dipertahankan; label tetap di daftar pill bawah foto.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji nyata Gemini 429 → fallback (Ruang Tamu Modern, filter Kursi+Meja+Penyimpanan+TV Bench): top4 KALLAX, DYVLINGE, BESTÅ, LACK-02 → keempatnya ditata: DYVLINGE kiri-depan (oranye) menapak lantai dengan contact shadow, LACK meja di tengah-depan lebih rendah dari kursi, KALLAX di tengah-belakang (x≈65%, baseline lebih tinggi), BESTÅ di kanan-belakang (x≈85%); tanpa label di gambar; JPEG ±411 KB tersimpan di `room-layouts`.
- Uji filter Kursi+Meja+TV Bench: BESTÅ, LACK-02, DYVLINGE ditata; LACK-01 masuk `unplaced_products`.
- Uji project Ruang Tamu lama (HEMNES, STOCKHOLM, POÄNG, STRANDMON): 3 ditata (HEMNES kanan-belakang, STOCKHOLM tengah-depan, POÄNG kiri-depan), STRANDMON masuk `unplaced` tanpa potongan acak.
- Tidak ada perubahan pada jalur tanpa upload foto (panel AI tetap tidak dirender dan endpoint tidak dipanggil).

## 2026-12-23 — Jalur upload foto diarahkan ke API image-to-image/editing (tanpa compositing 2D lokal)

### Ringkasan
Mengalihkan sepenuhnya jalur upload foto di `/recommend` ke API image-to-image/editing Gemini dengan prompt staging interior fotorealistis yang diminta. Compositing 2D lokal dan dependency `sharp` dihapus.

### Perubahan
- **`lib/ai-image.ts`** — `buildEditingPrompt` kini memakai instruksi persis: `Place these exact IKEA furniture items naturally onto the floor of this empty room: [daftar nama produk]. Match the room perspective, camera angle, natural daylight from the windows, and cast realistic soft shadows on the floor. Keep the walls, ceiling, doors, and windows unchanged.` ditambah guardrail: hanya produk tervalidasi, tanpa teks/logo/orang, framing/aspek dipertahankan, hasil fotorealistis dengan perspektif 3D, kontak lantai, soft cast shadow, dan arah cahaya jendela.
- **`app/api/room-visualization/route.ts`** — blok fallback `compositeRoomPhotoLocally` dihapus. Kegagalan Gemini (429/kuota/error lain) langsung mengembalikan `status: failed` + pesan kuota/retry dan mencatat `recommendation_logs.ai_visualization_status = failed`. Jalur sukses menyimpan hasil ke bucket `room-layouts`, `fallback: false`, `model: gemini:<model>`, `unplaced_products: []`.
- **`lib/local-compositing.ts`** — dihapus.
- **`package.json` / `package-lock.json`** — dependency langsung `sharp@0.35.6` dihapus (tetap sebagai optional transitif Next bila diperlukan).
- **`AGENTS.md`, `README.md`** — aturan baru: jalur upload wajib API image-to-image, dilarang compositing 2D lokal; prompt persis dicantumkan.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji nyata dengan Gemini key saat ini (masih 429 free tier): `POST /api/room-visualization` → `200`, `ok: false`, `status: failed`, pesan kuota, tanpa gambar lokal/komposit.
- Uji jalur sukses dengan mock Gemini image API (port 3001): request berisi gambar ruangan (`inline_data`) + prompt persis dengan 4 nama produk; respons `status: ready`, `fallback: false`, `model: gemini:mock-image-model`, gambar tersimpan di bucket `room-layouts` dan dapat diakses (200).
- Playwright (port 3000): tanpa upload → panel AI tidak muncul dan `/api/room-visualization` tidak dipanggil; dengan upload saat Gemini 429 → panel menampilkan pesan kuota + tombol **Coba lagi**, tidak ada gambar komposit lokal maupun label lama; tanpa page error.

## 2026-12-23 — Kembalikan jalur upload foto ke compositing 2D lokal (nonaktifkan API image-Gemini)

### Ringkasan
Jalur upload foto di `/recommend` dikembalikan sepenuhnya ke compositing/penataan 2D lokal (`lib/local-compositing.ts`) sehingga panel **Foto Ruangan + Furnitur IKEA** selalu menampilkan hasil lokal tanpa error kuota Gemini.

### Perubahan
- **`lib/local-compositing.ts`** — dipulihkan (sharp): cutout transparan tervalidasi (PNG transparan diprioritaskan, JPG studio dihapus background-nya dengan ambang adaptif, trim bounding box alpha ketat, validasi rasio transparansi & dimensi minimum, cache cutout); skala persentase tinggi kanvas (`FRAME_HEIGHT_RATIO=1,05`, range tinggi/lebar per profil); anchor bottom-center pada pita lantai 78%–88%; slot eksplisit DYVLINGE (x 0.225, baseline 0.86), LACK/Meja Kopi (x 0.485, baseline 0.87), KALLAX (x 0.65, baseline 0.795), BESTÅ/TV Bench (x 0.85, baseline 0.805); deteksi tabrakan kandidat slot maks. 22%; contact shadow elips hitam semi-transparan ber-blur berpusat di `baselineY`; tanpa label di dalam gambar; produk gagal/tidak muat masuk `unplaced`.
- **`app/api/room-visualization/route.ts`** — import `editRoomPhotoWithAi`/`getImageEditConfig` dihapus; jalur upload memanggil `compositeRoomPhotoLocally({ photo, room, products })`, menyimpan JPEG via `saveAiRoomVisualization` ke bucket `room-layouts`, memperbarui `recommendation_logs`, lalu mengembalikan `{ ok: true, status: "ready", fallback: true, model: "local-compositing-v1", products: used, unplaced_products, message: "Furnitur IKEA ditata di lantai ruangan dengan compositing 2D lokal (...)" }`. Tidak ada lagi pemanggilan API image-Gemini maupun pesan kuota pada jalur upload.
- **`components/ai-room-visualization.tsx`** — tidak perlu perubahan logika; dengan `fallback: true` panel menampilkan badge **Hasil Penataan Ruangan**, caption **Hasil Penataan AI (Visualisasi)**, daftar pill furnitur di bawah gambar, serta catatan produk yang belum ditempatkan.
- **`package.json` / `package-lock.json`** — dependency langsung `sharp@0.35.6` ditambahkan kembali.
- **`AGENTS.md`, `README.md`** — diperbarui: jalur upload wajib compositing 2D lokal; API image-Gemini tidak dipanggil pada jalur upload.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji API nyata: `POST /api/room-visualization` untuk proyek dengan foto upload → `200`, `status: ready`, `fallback: true`, `model: local-compositing-v1`, `image_url` di bucket `room-layouts`, tanpa panggilan ke Gemini image API.
- Uji `/recommend?result=...`: panel **Foto Ruangan + Furnitur IKEA** menampilkan hasil compositing lokal (gambar asli + hasil) tanpa pesan error kuota; reload memulihkan hasil dari snapshot tanpa panggilan endpoint baru.
- Playwright: tanpa upload → panel AI tidak muncul dan endpoint tidak dipanggil, Before/After "Tata Letak Ruangan" tetap tampil; dengan upload → panel menampilkan **Hasil Penataan Ruangan** / **Hasil Penataan AI (Visualisasi)** dan daftar pill furnitur, gambar hasil `200`, tanpa page error.

## 2026-12-23 — Penataan berbasis zona fungsi ruang + skala kedalaman, rotasi, dan sinkronisasi active_sku

### Ringkasan
Menata ulang logika penempatan di `lib/local-compositing.ts` agar furnitur tidak berjejer datar di dinding, melainkan terkelompok sesuai fungsi ruang (zona media/dinding, zona duduk/fokal, meja samping di sisi kursi), dengan skala perspektif kedalaman dari garis lantai, rotasi halus mengikuti zona/ruang, contact shadow di lantai, serta sinkronisasi `active_sku` dengan "Tata Letak Ruangan".

### Perubahan
- **`lib/local-compositing.ts`**
  - Urutan penempatan berbasis zona: media wall (KALLAX/BESTÅ/wall) → sofa/tempat tidur → kursi → meja samping/meja kopi/meja lain.
  - **Zona media/dinding**: KALLAX primary x=0.60 baseline 0.795 lebar maks. 22% W; BESTÅ/TV bench primary x=0.86 baseline 0.805 lebar maks. 27% W → ada jeda antar-item di dinding/zona media.
  - **Zona duduk/fokal**: DYVLINGE chair primary x=0.225 baseline 0.86, rotasi +4.5° (kiri) / -4.5° (kanan) menghadap tengah/area TV.
  - **Meja samping** (`LACK-02` / nama mengandung "samping"): profil baru `side_table`; slot dihitung dinamis tepat di sisi kursi utama (`gap = 1.4% W`, sisi mengarah ke tengah ruangan, baseline kursi +0.8% H), dengan fallback slot jika tidak ada kursi; lebar maks. 18% W, tinggi 13–24% H.
  - **Skala perspektif kedalaman**: `depthScaleForBaseline(baseline)` = 0.74 + t×0.34 (t = posisi baseline dalam pita 78%–88%) → item lebih jauh (baseline lebih tinggi di foto) mengecil.
  - **Rotasi/orientasi**: `orientCutout` (cache) memutar cutout halus per profil: chair ±4.5°, sofa ±1.8°, tv_bench ±2.4°, kallax/wall ±1.4°, meja/other ±1.6°, bed 0°.
  - **Contact shadow**: elips hitam semi-transparan opacity 0.5, lebar 0.82×lebar item, tinggi 0.075×lebar, blur 0.35×tinggi elips, berpusat tepat di `baselineY`.
  - Deteksi tabrakan (maks. 22% area item terkecil), validasi cutout, larangan label di gambar, dan `unplaced` tetap dipertahankan.
- **`app/api/room-visualization/route.ts`** — membaca `active_sku` opsional; jika eligible, diprioritaskan pertama dalam daftar yang di-composite agar sinkron dengan "Tata Letak Ruangan" (Before/After). Tetap menyimpan hasil ke bucket `room-layouts` dan memperbarui `recommendation_logs`.
- **`components/ai-room-visualization.tsx`, `components/recommend-results.tsx`** — mengirim `active_sku` dari item aktif "Tata Letak Ruangan" pada permintaan compositing awal (via ref, tidak memicu re-fetch saat klik produk).
- **`AGENTS.md`, `README.md`** — dokumentasi zona penataan, skala kedalaman, rotasi, dan sinkronisasi `active_sku`.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji set KALLAX + DYVLINGE + BESTÅ + LACK Meja Samping (Ruang Tamu Modern, upload foto): keempatnya `status: ready`, `staged = [KALLAX-02, BESTA-01, DYVLINGE-01, LACK-02]`, `unplaced = []`; visual: DYVLINGE kiri-depan menghadap tengah, LACK samping tepat di sisi kursi, KALLAX & BESTÅ rapi di zona media dengan jeda; skala belakang lebih kecil; contact shadow tampak; JPEG ±411 KB tersimpan di `room-layouts`.
- Uji `active_sku`:STRANDMON-01 → STRANDMON masuk daftar staged; active_sku LACK-01 → LACK-01 masuk staged; semua `status: ready` dan URL di `room-layouts`.
- Playwright: tanpa upload → panel tidak muncul, endpoint tidak dipanggil, Before/After "Tata Letak Ruangan" tetap tampil; dengan upload → panel **Foto Ruangan + Furnitur IKEA** menampilkan **Hasil Penataan Ruangan** / **Hasil Penataan AI (Visualisasi)**, gambar asli & hasil `200`, daftar pill furnitur tampil, snapshot `fallback: true`, reload memulihkan tanpa panggilan baru, tanpa page error; `/recommend?result=...` menghasilkan `ready` dan gambar tampil normal.

## 2026-12-23 — Perbaikan error "Proyek ruangan tidak ditemukan" pada deployment Vercel (fallback konteks snapshot)

### Root cause
Deployment Vercel terdeteksi memakai `store_backend: local` (env Supabase tidak terbaca di Vercel; `.env.local` memang tidak ter-commit). `LocalStore` di Vercel bersifat in-memory per instance serverless, sehingga project yang dibuat `/api/recommend` di instance A tidak ditemukan saat `/api/room-visualization` mengenai instance B → 404 "Proyek ruangan tidak ditemukan." dan panel foto gagal.

### Perubahan
- **`app/api/room-visualization/route.ts`** — bila `store.getProject(projectId)` null, route menerima konteks snapshot `{ room, skus, room_photo_url }`; server memvalidasi ulang room policy (`normalizeRoomType`/`getRoomPolicy`), geometri (`parseRoomInput`/`runFitCheck`), anggaran, `product_types`, serta menghitung ulang kandidat eligible via `buildLocalRecommendations` terhadap katalog + clearance rules. Hanya SKU eligible (maks. 4, `active_sku` diprioritaskan) yang di-composite dengan `compositeRoomPhotoLocally`; tanpa konteks valid tetap 404. `photo_url` data URL dari upload lokal Vercel didukung `loadRoomPhotoImage`, hasil tetap disimpan via `saveAiRoomVisualization` (ke `room-layouts` bila Supabase aktif, inline data URL bila tidak).
- **`components/ai-room-visualization.tsx`** — menyimpan `fallbackContext` di ref; bila request pertama mendapat 404, otomatis mengulang sekali dengan `{ room, skus, room_photo_url }`. Tidak memicu request berulang saat render/klik produk.
- **`components/recommend-results.tsx`** — meneruskan `fallbackContext` dari `data.room`, daftar `fitItems` (SKU), dan `room.layout_image_url`.
- **`AGENTS.md`, `README.md`** — dokumentasi fallback konteks snapshot serverless dan pengingat konfigurasi env Supabase di Vercel.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Uji API dengan `project_id` acak yang tidak ada di store + konteks ruangan/SKU/foto: `200`, `status: ready`, `fallback: true`, `model: local-compositing-v1`; 4 produk KALLAX/BESTÅ/DYVLINGE/LACK-02 ditata; `image_url` di bucket `room-layouts`; SKU lintas ruangan/tidak dikenal tersaring; tanpa konteks tetap `404`.
- Uji Playwright simulasi instance berbeda: snapshot projectId diganti UUID acak lalu buka `/recommend?result=<acak>` → request pertama `404`, retry dengan konteks `200`; panel **Foto Ruangan + Furnitur IKEA** menampilkan **Hasil Penataan Ruangan**, 2 gambar termuat, daftar furnitur tampil, Before/After tetap ada, tanpa page error.

## 2026-12-24 — Pembaruan copywriting panel AI Room Visualization (compositing 2D, bukan penataan 3D)

### Perubahan (copy only, tanpa mengubah logika compositing/CSS/ukuran gambar)
- **`components/ai-room-visualization.tsx`**
  - Badge gambar kanan menjadi **Pratinjau Produk di Ruangan**.
  - Caption gambar kanan menjadi **Simulasi Produk pada Foto Ruangan**.
  - Subteks di bawah daftar produk menjadi **"Produk IKEA divisualisasikan secara lokal (2D) ke dalam foto ruangan. Hasil merupakan ilustrasi penempatan produk, bukan tata letak akhir."**
  - Loading: "Memvisualisasikan produk IKEA ke dalam foto ruangan…"; aria-label/alt/tooltip/legend disesuaikan (tidak ada lagi istilah "Hasil Penataan").
- **`app/api/room-visualization/route.ts`** — pesan respons sukses memakai teks keterangan baru; pesan error/skip memakai istilah "visualisasi produk" (tanpa "Hasil Penataan").
- **`README.md`, `AGENTS.md`** — referensi label panel diperbarui ke istilah baru. Log historis di `LOG_AGENT.md` dibiarkan sebagai catatan versi sebelumnya.

### Verifikasi
- `tsc --noEmit --noUnusedLocals --noUnusedParameters` — lulus; `npm run build` — lulus.
- Pencarian teks UI (`components`, `app`): tidak ada lagi "Hasil Penataan Ruangan", "Hasil Penataan AI (Visualisasi)", maupun "Hasil Komposit".
- Playwright upload/reload: badge **Pratinjau Produk di Ruangan**, caption **Simulasi Produk pada Foto Ruangan**, subteks baru tampil; gambar asli & hasil tetap termuat; Before/After tetap tampil; reload memulihkan dari snapshot tanpa panggilan endpoint baru; tanpa page error.
