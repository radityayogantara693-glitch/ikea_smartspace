-- ============================================================================
-- Migrasi: AI Room Visualization (foto ruangan yang diunggah)
-- Jalankan di Supabase SQL Editor SEBELUM memakai fitur visualisasi foto AI.
-- Semua kolom nullable dan idempotent (aman dijalankan berulang kali).
-- ============================================================================

alter table public.recommendation_logs
  add column if not exists room_photo_url text;

alter table public.recommendation_logs
  add column if not exists ai_visualization_url text;

alter table public.recommendation_logs
  add column if not exists ai_visualization_status text;

comment on column public.recommendation_logs.room_photo_url is
  'URL foto ruangan asli yang diunggah pengguna (Supabase bucket room-photos).';
comment on column public.recommendation_logs.ai_visualization_url is
  'URL hasil AI image-editing yang ditambahkan ke foto ruangan (Supabase bucket room-layouts).';
comment on column public.recommendation_logs.ai_visualization_status is
  'Status visualisasi foto AI: pending | ready | failed | skipped (nullable).';

-- Pastikan service_role tetap punya hak akses setelah ALTER TABLE (idempotent).
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
