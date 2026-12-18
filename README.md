# Joy Karya Mandiri · Agency HQ

Dashboard agency dengan kantor 3D (Three.js) dan agency AI (Gemini + Groq lewat Supabase Edge Function).

## Menjalankan dashboard
Aktifkan GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.
Buka alamat Pages yang muncul. Data tersimpan di browser (localStorage).

## Mengaktifkan agency AI
1. Buat project di supabase.com.
2. Edge Functions → buat fungsi bernama `agent`, tempel isi `supabase/functions/agent/index.ts`, lalu deploy.
3. Matikan verifikasi JWT untuk fungsi ini (perlindungan memakai OFFICE_PASS).
4. Tambahkan Secrets di Supabase (bukan di repo):
   - `GEMINI_API_KEY`
   - `GROQ_API_KEY`
   - `OFFICE_PASS` (password buatan sendiri)
   - opsional: `GEMINI_MODEL`, `GROQ_MODEL`
5. Di dashboard: tab Instalasi → Koneksi AI → isi URL fungsi dan OFFICE_PASS.

## Keamanan
Jangan commit key apa pun. Key hanya ada di Secrets Supabase.
