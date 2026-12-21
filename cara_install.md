# Cara upload ke GitHub (Joy Karya Mandiri Agency HQ)

## 1. Upload file
1. Extract ZIP ini.
2. Di repo `joy-karya-mandiri-office`, upload / replace semua file dari folder ini (overwrite).
3. Commit ke branch `main`.

## 2. Supabase (wajib)
1. **Rotate anon key** di Project Settings → API (key lama sudah pernah publik).
2. SQL Editor → jalankan isi file `supabase_rls.sql`.
3. Edge Functions → deploy `index.ts` sebagai fungsi `office-agent` (atau nama yang Anda pakai).
4. Secrets: `OFFICE_PASS`, `GEMINI_API_KEY`, `GROQ_API_KEY` (opsional `ALLOWED_ORIGIN`).

## 3. Setelah GitHub Pages hidup
1. Buka dashboard HQ.
2. **Pengaturan → Cloud Supabase** → isi Project URL + **anon key baru** → Simpan.
3. **Koneksi AI** → isi URL fungsi + OFFICE_PASS → Cek API key.
4. Pastikan tab **Persetujuan** muncul (dari `agency-ops.js`).
5. Tekan **Rapat Direktur** untuk uji otomasi.

## Keamanan
- Jangan commit key apa pun.
- Key Supabase hanya di browser (Pengaturan).
- Key AI hanya di Supabase Secrets.
