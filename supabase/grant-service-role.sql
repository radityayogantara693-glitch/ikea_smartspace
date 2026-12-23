-- Jalankan di Supabase SQL Editor (project yang sama dengan NEXT_PUBLIC_SUPABASE_URL).
-- Tanpa GRANT ini, service_role mendapat 42501 permission denied untuk semua tabel
-- sehingga /api/products dan /api/recommend gagal 500.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all privileges on tables to service_role;
alter default privileges in schema public grant all privileges on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
