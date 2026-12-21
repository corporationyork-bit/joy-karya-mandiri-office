-- Jalankan di Supabase SQL Editor (satu kali)
-- Ganti policy sesuai kebutuhan setelah key di-rotate

create table if not exists public.hq_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hq_state enable row level security;

-- Hapus policy lama jika ada (aman dijalankan ulang)
drop policy if exists "hq_state_select_anon" on public.hq_state;
drop policy if exists "hq_state_upsert_anon" on public.hq_state;
drop policy if exists "hq_state_all_anon" on public.hq_state;

-- Sementara: izinkan anon hanya untuk dokumen kantor Anda
-- (masih pakai anon key di client — langkah berikutnya: pindah write ke edge function + service role)

create policy "hq_state_select_own"
  on public.hq_state for select
  to anon
  using (id = 'joy_karya_mandiri');

create policy "hq_state_insert_own"
  on public.hq_state for insert
  to anon
  with check (id = 'joy_karya_mandiri');

create policy "hq_state_update_own"
  on public.hq_state for update
  to anon
  using (id = 'joy_karya_mandiri')
  with check (id = 'joy_karya_mandiri');

-- Index opsional
create index if not exists hq_state_updated_at_idx on public.hq_state (updated_at desc);

-- Storage (untuk file produk nanti)
-- insert into storage.buckets (id, name, public) values ('products', 'products', true)
-- on conflict do nothing;
