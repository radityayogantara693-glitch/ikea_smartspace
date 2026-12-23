-- ============================================================================
-- IKEA SmartSpace — Skema Supabase (PostgreSQL) — IDEMPOTENT
-- Jalankan di Supabase SQL Editor SEBELUM supabase/seed.sql.
-- Aman dijalankan berulang kali (create if not exists / add column if not exists).
--
-- Tabel utama:
--   products              — katalog furnitur IKEA (tanpa kolom stok)
--   recommendation_logs   — riwayat permintaan rekomendasi + status visualisasi
--   wishlists             — favorit pengguna (FK ke products)
--   clearance_rules       — aturan clearance per kategori (dipakai fitEngine)
--   room_projects / room_recommendations / reservations / ai_logs — kompatibilitas app
--
-- Storage buckets:
--   room-photos   — foto/sketsa ruangan unggahan pengguna (JPEG/PNG/WebP, maks. 4 MB)
--   room-layouts  — gambar visualisasi tata letak After dari pipeline AI
--
-- Aplikasi mengakses tabel & storage HANYA dari server memakai service-role key,
-- sehingga RLS diaktifkan tanpa policy publik. Role service_role tetap butuh
-- GRANT hak akses tabel (lihat blok "Hak akses service_role" di akhir file).
-- ============================================================================

create extension if not exists pgcrypto;

-- ── Katalog furnitur (25–30 produk seed, TANPA kolom stok) ──────────────────
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  product_type text not null,
  allowed_rooms text[] not null default '{}',
  style text not null,
  price_idr bigint not null check (price_idr >= 0),
  width_cm integer not null check (width_cm between 10 and 500),
  depth_cm integer not null check (depth_cm between 10 and 500),
  height_cm integer not null check (height_cm between 10 and 500),
  front_clearance_cm integer not null default 45 check (front_clearance_cm between 0 and 200),
  side_clearance_cm integer not null default 5 check (side_clearance_cm between 0 and 100),
  clearance_notes text not null default '',
  rating numeric(2, 1) not null default 4.5 check (rating >= 0 and rating <= 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  image_url text not null default '',
  image_verified boolean not null default true,
  photo_credit text not null default 'IKEA',
  description text not null default '',
  color text not null default 'Netral',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrasi idempotent dari skema lama (category/room_types/stock → kolom baru).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'category'
  ) then
    alter table public.products add column if not exists product_type text;
    execute $sql$update public.products set product_type = category where product_type is null or btrim(product_type) = ''$sql$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'room_types'
  ) then
    alter table public.products add column if not exists allowed_rooms text[] not null default '{}';
    execute $sql$update public.products set allowed_rooms = room_types where (allowed_rooms is null or cardinality(allowed_rooms) = 0) and room_types is not null$sql$;
  end if;
end $$;

alter table public.products add column if not exists product_type text;
alter table public.products add column if not exists allowed_rooms text[] not null default '{}';
alter table public.products add column if not exists front_clearance_cm integer not null default 45;
alter table public.products add column if not exists side_clearance_cm integer not null default 5;
alter table public.products add column if not exists clearance_notes text not null default '';
alter table public.products add column if not exists rating numeric(2, 1) not null default 4.5;
alter table public.products add column if not exists rating_count integer not null default 0;
alter table public.products add column if not exists image_url text not null default '';
alter table public.products add column if not exists image_verified boolean not null default true;
alter table public.products add column if not exists photo_credit text not null default 'IKEA';

update public.products set product_type = 'Lainnya' where product_type is null or btrim(product_type) = '';
alter table public.products alter column product_type set not null;

-- Kolom lama yang tidak dipakai lagi: stok tidak ada di skema baru.
alter table public.products drop column if exists stock;
alter table public.products drop column if exists category;
alter table public.products drop column if exists room_types;

create index if not exists idx_products_product_type on public.products (product_type);
create index if not exists idx_products_style on public.products (style);
create index if not exists idx_products_allowed_rooms on public.products using gin (allowed_rooms);

-- ── Aturan clearance per kategori (dipakai fitEngine) ───────────────────────
create table if not exists public.clearance_rules (
  id uuid primary key default gen_random_uuid(),
  category text not null unique,
  front_clearance_cm integer not null check (front_clearance_cm between 0 and 200),
  side_clearance_cm integer not null check (side_clearance_cm between 0 and 100),
  notes text not null default '',
  updated_at timestamptz not null default now()
);

-- ── Proyek ruangan pelanggan ────────────────────────────────────────────────
create table if not exists public.room_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  customer_name text not null default 'Pelanggan Demo',
  room jsonb not null,
  fit_check jsonb not null,
  recommendation_id uuid,
  reservation_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_room_projects_created_at on public.room_projects (created_at desc);

-- ── Hasil rekomendasi per proyek (format internal aplikasi) ─────────────────
create table if not exists public.room_recommendations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.room_projects (id) on delete cascade,
  room jsonb not null,
  fit_check jsonb not null,
  recommendations jsonb not null default '[]'::jsonb,
  summary text not null default '',
  fit_pass_rate numeric(5, 2) not null default 0,
  fit_count integer not null default 0,
  total_evaluated integer not null default 0,
  engine text not null default 'deterministic' check (engine in ('llm', 'deterministic')),
  model text not null default 'roomfit-scoring-v1',
  created_at timestamptz not null default now()
);

create index if not exists idx_room_recommendations_project on public.room_recommendations (project_id);

-- ── Riwayat rekomendasi (denormalisasi untuk audit/analytics) ───────────────
create table if not exists public.recommendation_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.room_projects (id) on delete set null,
  room_type text not null,
  product_types text[] not null default '{}',
  length_cm integer not null check (length_cm between 100 and 2000),
  width_cm integer not null check (width_cm between 100 and 2000),
  height_cm integer not null check (height_cm between 100 and 600),
  clearance_cm integer not null default 0 check (clearance_cm between 0 and 300),
  style text not null default '',
  budget_idr bigint not null default 0 check (budget_idr >= 0),
  recommendations jsonb not null default '[]'::jsonb,
  recommendation_skus text[] not null default '{}',
  fit_count integer not null default 0,
  total_evaluated integer not null default 0,
  fit_pass_rate numeric(5, 2) not null default 0,
  summary text not null default '',
  engine text not null default 'deterministic' check (engine in ('llm', 'deterministic')),
  model text not null default 'roomfit-scoring-v1',
  visualization_status text not null default 'pending'
    check (visualization_status in ('pending', 'ready', 'failed', 'skipped')),
  visualization_before_url text,
  visualization_after_url text,
  room_photo_url text,
  ai_visualization_url text,
  ai_visualization_status text,
  created_at timestamptz not null default now()
);

-- Migrasi idempotent: kolom nullable untuk visualisasi foto ruangan AI.
alter table public.recommendation_logs add column if not exists room_photo_url text;
alter table public.recommendation_logs add column if not exists ai_visualization_url text;
alter table public.recommendation_logs add column if not exists ai_visualization_status text;

create index if not exists idx_recommendation_logs_created_at on public.recommendation_logs (created_at desc);
create index if not exists idx_recommendation_logs_room_type on public.recommendation_logs (room_type);
create index if not exists idx_recommendation_logs_product_types on public.recommendation_logs using gin (product_types);
create index if not exists idx_recommendation_logs_skus on public.recommendation_logs using gin (recommendation_skus);

-- ── Wishlist / favorit pengguna (FK ke products) ────────────────────────────
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_key text not null,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_wishlists_user_product on public.wishlists (user_key, product_id);
create index if not exists idx_wishlists_product on public.wishlists (product_id);
create index if not exists idx_wishlists_created_at on public.wishlists (created_at desc);

-- ── Reservasi pickup (dipertahankan untuk kompatibilitas) ───────────────────
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  project_id uuid not null references public.room_projects (id) on delete cascade,
  customer_name text not null,
  phone text not null default '',
  pickup_store text not null,
  pickup_date text not null,
  items jsonb not null default '[]'::jsonb,
  total_idr bigint not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'ready_for_pickup', 'completed', 'cancelled')),
  admin_note text not null default '',
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reservations_status on public.reservations (status);
create index if not exists idx_reservations_project on public.reservations (project_id);
create index if not exists idx_reservations_created_at on public.reservations (created_at desc);

-- ── Log engine / AI (audit) ─────────────────────────────────────────────────
create table if not exists public.ai_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  recommendation_id uuid not null,
  engine text not null default 'deterministic',
  model text not null default 'roomfit-scoring-v1',
  latency_ms integer not null default 0,
  output_summary text not null default '',
  raw_response jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_logs_project on public.ai_logs (project_id);

-- ── RLS: aktifkan; akses hanya lewat service-role key di server ─────────────
alter table public.products enable row level security;
alter table public.clearance_rules enable row level security;
alter table public.room_projects enable row level security;
alter table public.room_recommendations enable row level security;
alter table public.recommendation_logs enable row level security;
alter table public.wishlists enable row level security;
alter table public.reservations enable row level security;
alter table public.ai_logs enable row level security;

-- ── Hak akses service_role ──────────────────────────────────────────────────
-- Wajib: RLS saja tidak cukup; role service_role (server) tetap membutuhkan
-- GRANT di level tabel/sequence. Tanpa ini REST API mengembalikan
-- "42501 permission denied for table products".
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all privileges on tables to service_role;
alter default privileges in schema public grant all privileges on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- ── Storage buckets ─────────────────────────────────────────────────────────
-- room-photos : foto/sketsa ruangan unggahan pengguna (JPEG/PNG/WebP, maks. 4 MB)
-- room-layouts: gambar visualisasi tata letak After dari pipeline AI
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-photos',
  'room-photos',
  true,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-layouts',
  'room-layouts',
  true,
  4194304,
  array['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
