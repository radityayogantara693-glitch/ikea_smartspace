# AGENTS.md — IKEA RoomFit & Fit-Check Copilot

## Tujuan Proyek
Aplikasi web self-service untuk membantu pelanggan IKEA memilih furnitur yang muat di ruangan dan sesuai gaya interior (rute katalog & reservasi/pengambilan). Menggabungkan validasi dimensi deterministik (clearance & ruang gerak) dengan AI Recommendation Engine (scoring berbasis katalog database + penjelasan kecocokan) untuk menjawab masalah kesulitan memilih furnitur yang pas di ruangan.

## Tech Stack
- Framework: Next.js (App Router), TypeScript, Tailwind CSS
- Database & Storage: Supabase (PostgreSQL + Storage bucket room-layouts)
- AI Provider: Gemini API / OpenAI API (panggil hanya dari server/API route, gunakan process.env)
- Deploy: Vercel
- Ikon: lucide-react

## Prinsip UI/UX & Akses
- Tampilan bersih, modern, profesional (palet biru IKEA #0058A3, kuning aksen #FFDB0A, putih, abu-abu netral).
- Tanpa registrasi email/password yang rumit untuk prototipe: gunakan *pemilih peran langsung (Customer / Catalog Admin)* di halaman login/masuk; untuk Catalog Admin cukup gunakan PIN demo (1234) atau kredensial sederhana.
- Wajib ada fallback edit manual pada ukuran ruangan, clearance, maupun hasil upload denah sebelum rekomendasi dijalankan.

## 2 Role Pengguna
1. *Customer (Pelanggan)*
  - Input profil ruangan (panjang, lebar, tinggi, clearance minimum, gaya interior, anggaran) atau upload sketsa/denah ruangan.
  - Melihat daftar furnitur yang lulus cek dimensi (fit_status) beserta skor dan alasan rekomendasi AI.
  - Menyimpan proyek ruangan dan mengajukan reservasi/pickup simulasi.
  - Melacak status reservasi berdasarkan kode reservasi atau ID proyek.
2. *Catalog Admin (Admin Katalog & Merchandising)*
  - Dashboard ringkasan KPI: total produk, fit-pass rate, rata-rata skor rekomendasi, estimasi nilai reservasi.
  - CRUD katalog furnitur (SKU, dimensi P/L/T, kategori, gaya, stok, harga) serta pengaturan aturan clearance.
  - Daftar reservasi dengan filter status (pending, confirmed, ready_for_pickup, completed, cancelled).
  - Detail reservasi & evaluasi: cek kesesuaian ruangan, log AI, serta tombol update status dengan catatan admin.

## Aturan Ketat Rekomendasi per Jenis Ruangan (WAJIB)
Sumber kebenaran: `lib/room-categories.ts` (`ROOM_CATEGORY_MAP`, `ROOM_CATEGORY_ALLOWLIST`, `SKU_ROOM_ROLES`).

- **Pemetaan hard-filter (Stage 1 — Room Match)** — katalog disaring ke kategori/tag yang diizinkan untuk `room_type` pengguna sebelum scoring, sebelum fallback aturan otomatis, dan sebelum memanggil AI:
  - **Kamar Tidur**: tempat tidur (`bed`), lemari pakaian (`wardrobe`), meja nakas/side table (`side_table`), penyimpanan pakaian (`clothing_storage`).
  - **Ruang Tamu**: sofa (`sofa`), meja tamu/kopi (`coffee_table`), rak pajangan/TV (`display_shelf`, `tv_shelf`), kursi santai (`lounge_chair`).
  - **Ruang Kerja**: meja kerja (`desk`), kursi ergonomis/kerja (`office_chair`), rak arsip/penyimpanan (`office_shelf`).
  - **Dapur / Ruang Makan** (alias `Ruang Makan` dinormalisasi ke `Dapur`): meja makan (`dining_table`), kursi makan (`dining_chair`), kabinet/rak penyimpanan dapur (`kitchen_storage`).
- **Dilarang keras** merekomendasikan/menempatkan furnitur lintas ruangan (mis. tempat tidur di Ruang Tamu, sofa di Dapur, meja makan di Kamar Tidur). Kategori lebar seperti `Kursi` atau `Penyimpanan` wajib dipersempit lewat tag peran (`SKU_ROOM_ROLES` untuk katalog seed; fallback kategori + `room_types` untuk produk admin baru).
- **Urutan pipeline**:
  1. **Room Match** — filter produk dengan `isProductAllowedForRoom`; hanya produk yang lolos yang boleh dievaluasi (`total_evaluated` = jumlah kandidat ruangan).
  2. **fitEngine** — cek `width_cm`, `depth_cm`, `height_cm` + clearance per kategori dan batas `budget_idr`; item menyimpan flag `room_allowed`, `room_roles`, `within_budget`, `eligible` (`eligible = room_allowed && fit_status && within_budget`).
  3. **AI Ranking & Alasan** — hanya kandidat `eligible` (maks. 8) yang dikirim ke Gemini (`gemini-3.5-flash-lite` default) / OpenAI. Prompt wajib menyertakan `room_type`, `allowed_categories`, `allowed_roles`, dan instruksi bahwa reason harus relevan dengan fungsi ruangan. Hasil AI selalu divalidasi ulang (`sanitizeRecommendationItems`); SKU/harga di luar kandidat → fallback alasan lokal.
  4. **Visualisasi Tata Letak** — `/api/visualize-layout` hanya menempatkan item yang sudah lolos Tahap 1–3 ke gambar Before/After (SVG + placements). SKU lintas ruangan, tidak dikenal, over-budget, atau tidak muat ditolak dan dilaporkan di `rejected`.
- **Empty state**: jika tidak ada item eligible untuk kombinasi `room_type` + ukuran + anggaran, API mengembalikan daftar tanpa produk ruangan lain, AI tidak dipanggil (jika 0 kandidat), dan UI menampilkan empty state ramah dengan saran longgarkan anggaran, kurangi clearance, atau ubah ukuran ruangan.
- **Backward compatibility**: hasil tersimpan lama divalidasi ulang (`sanitizeRecommendationItems`) saat dibuka lewat `?result=` dan saat dipakai `/api/visualize-layout`.

## API Routes yang Harus Dibuat
- POST /api/fit-check: terima dimensi ruangan (length_cm, width_cm, height_cm, clearance_cm) dan opsional gambar denah (FormData/base64), jalankan validasi geometri deterministik (dan ekstraksi opsional via Vision LLM), kembalikan JSON baku:
  { "room_area_cm2": 0, "usable_width_cm": 0, "usable_depth_cm": 0, "max_height_cm": 0, "extracted_notes": "", "confidence": "high|medium|low" }
- POST /api/recommend: terima data ruangan & preferensi, jalankan pipeline Room Match → fitEngine → AI Ranking → sanitasi, cocokkan dengan tabel products dan aturan clearance di Supabase, lalu simpan ke tabel room_recommendations. Response memuat `room_policy`, `eligible_count`, `room_matched_count`, serta `recommendations[]` dengan flag `room_allowed`, `room_roles`, `within_budget`, `eligible`.
- POST /api/visualize-layout: Tahap 4. Terima `{ project_id, active_sku?, limit? }` atau `{ room, budget_idr?, skus?, recommendations?, limit? }`; validasi ketat Tahap 1-3, lalu kembalikan `{ ok, room_type, allowed_categories, allowed_roles, layout_items, placements, before, after, rejected, empty, message }`. `before.svg` & `after.svg` adalah gambar SVG Before/After yang hanya memuat item eligible.
- POST /api/room-visualization: kondisional, hanya dipanggil jika pengguna mengunggah foto ruangan (`room.layout_image_url` ada). Tanpa upload, tampilan/alur rekomendasi tidak boleh berubah. Dengan upload: foto asli sudah di bucket `room-photos`; **jalur upload wajib memakai compositing/penataan 2D lokal deterministik (`lib/local-compositing.ts`, `sharp`)** — API image-Gemini dinonaktifkan/tidak boleh dipanggil pada jalur upload sehingga tidak ada error kuota Gemini. Compositor: cutout transparan tervalidasi dari gambar produk eligible (maks. 4; utamakan PNG transparan, JPG studio dihapus background-nya; validasi load, trim alpha ketat, rasio transparansi, dimensi minimum); skala sebagai persentase tinggi kanvas dengan skala perspektif kedalaman dari garis lantai (`0.74` di baseline 78% → `1.08` di 88%); anchor bottom-center di pita lantai 78%–88%; penataan berbasis zona fungsi ruang: **zona media/dinding** KALLAX di tengah-belakang x≈60% baseline 79,5% (lebar maks. 22%) dan BESTÅ/TV bench di dinding kanan x≈86% baseline 80,5% (lebar maks. 27%) dengan jeda antar-item; **zona duduk/fokal** DYVLINGE di kiri-depan x≈22,5% baseline 86% dengan rotasi halus ±4,5° menghadap tengah/area TV; **meja samping** (LACK Meja Samping/LACK-02) ditempatkan dinamis tepat di sisi kursi (bukan di tengah kosong); LACK Meja Kopi di x≈48,5% baseline 87%; rotasi halus per profil mengikuti sudut ruangan; deteksi tabrakan kandidat slot maks. 22% area item terkecil; contact shadow elips hitam semi-transparan ber-blur berpusat di `baselineY`; parameter opsional `active_sku` dari `Tata Letak Ruangan` diprioritaskan pertama agar sinkron dengan Before/After. **Jangan membakar label ke gambar** (daftar furnitur tampil sebagai pill di bawah gambar + tooltip `title`). Produk yang gagal/tidak muat slot masuk `unplaced_products` (tidak boleh digambar sebagian) dan tetap ada di daftar rekomendasi. Hasil JPEG disimpan ke bucket `room-layouts`; perbarui `recommendation_logs.room_photo_url`, `ai_visualization_url`, `ai_visualization_status`; kembalikan `{ ok, status: ready, room_photo_url, image_url, products, unplaced_products, model: "local-compositing-v1", fallback: true, message }`; panel berlabel **Pratinjau Produk di Ruangan** dengan caption **Simulasi Produk pada Foto Ruangan** serta keterangan **Produk IKEA divisualisasikan secara lokal (2D) ke dalam foto ruangan. Hasil merupakan ilustrasi penempatan produk, bukan tata letak akhir.**. Alur Before/After `Tata Letak Ruangan` tetap konsisten (SVG After tetap disimpan ke `room-layouts`).  Jika project tidak ditemukan pada instance serverless (store lokal in-memory), route menerima konteks snapshot `{ room, skus, room_photo_url }` dari klien, memvalidasi ulang room policy + fitEngine + anggaran + `product_types` terhadap katalog & `clearance_rules`, lalu tetap menjalankan compositing lokal; tanpa konteks yang valid tetap 404. Jalur tanpa upload foto tidak boleh berubah.
- PATCH /api/reservations/[id]: ubah status reservasi dan catatan oleh Catalog Admin.

## Keamanan & Etika
- Jangan pernah hardcode API key atau menyimpan data pribadi asli. Gunakan seluruhnya data dummy.
- Validasi ukuran dan tipe file gambar yang diupload (JPEG/PNG/WebP, maks 4MB).
- AI hanya boleh merujuk ke SKU dan harga yang ada di kandidat/database (tanpa halusinasi produk), dan hanya kandidat yang lolos filter ruangan + dimensi/clearance + anggaran yang boleh dikirim ke AI.
- AI tidak boleh menambah, mengganti, atau merekomendasikan produk lintas ruangan; output akhir selalu melewati guard server (`sanitizeRecommendationItems`) sebelum dikembalikan, disimpan, atau divisualisasikan.