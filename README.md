# Joy Karya Mandiri · Agency HQ

Dashboard agency dengan kantor 3D (Three.js) dan agency AI (Gemini + Groq lewat Supabase Edge Function).

## Menjalankan dashboard

1. Aktifkan GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / root**.
2. Buka alamat Pages yang muncul.
3. Data tersimpan di browser (localStorage) dan opsional disinkronkan ke Supabase.

## PDF produk dan Gumroad

Di **Gudang**, pilih **Unduh PDF** untuk membuat PDF berisi empat bagian produk. Produksi dan QC AI diarahkan untuk memetakan kebutuhan pembeli, memberi langkah konkret, contoh, checklist, dan solusi kendala tanpa mengarang keluhan pelanggan. Untuk konten produk lama, gunakan **Tulis ulang untuk pembeli** per produk; tindakan ini menulis ulang empat bagian, menjalankan QC, dan tidak mengubah harga atau stok. Font Unicode disertakan agar karakter di luar ASCII tidak hilang.

Untuk menjual PDF di Gumroad, lampirkan secara manual di **Products → pilih produk → Content → Upload new file**. API Gumroad tidak menyediakan endpoint untuk mengunggah file produk; token API tidak mengubah batasan ini.

## Keamanan (wajib baca)

- **Jangan pernah commit** Supabase anon key, service role, Gemini/Groq key, atau `OFFICE_PASS` ke GitHub.
- Key Supabase diisi di **Pengaturan → Cloud Supabase** (tersimpan hanya di browser).
- Key AI provider hanya di **Supabase Secrets** (edge function).
- Setelah key pernah terlanjur publik: **rotate/regenerate** di Supabase Dashboard.

## Mengaktifkan cloud sync

1. Buat project di [supabase.com](https://supabase.com).
2. Jalankan SQL di file `04_supabase_rls.sql` (SQL Editor).
3. Di dashboard HQ: **Pengaturan → Cloud Supabase** → isi Project URL + anon key.
4. Tabel `hq_state` akan terisi otomatis saat ada perubahan data.

## Mengaktifkan agency AI

1. Edge Functions → buat fungsi bernama `office-agent` (atau sesuaikan URL).
2. Tempel isi `index.ts`, deploy.
3. Matikan verifikasi JWT untuk fungsi ini (perlindungan memakai header `x-office-pass` / `OFFICE_PASS`).
4. Secrets di Supabase (bukan di repo):
   - `GEMINI_API_KEY`
   - `GROQ_API_KEY`
   - `OFFICE_PASS` (password buatan sendiri)
   - opsional: `GEMINI_MODEL`, `GROQ_MODEL`, `ALLOWED_ORIGIN`
5. Di dashboard: **Pengaturan → Koneksi AI** → isi URL fungsi dan `OFFICE_PASS`.

## Otomasi operasional (`agency-ops.js`)

File ini **harus** di-load di `index.html`:

```html
<script src="agency-ops.js"></script>
```

Fitur:
- Direktur (Gemini) menyusun usulan kerja otomatis
- Founder menyetujui / menolak
- Autopilot produksi konten AI → QC → rilis (saat browser terbuka)

## Struktur file

| File | Fungsi |
|------|--------|
| `index.html` | UI + state + 3D |
| `agency-ops.js` | Alur persetujuan + autopilot |
| `index.ts` | Edge function agent (deploy ke Supabase) |
| `manifest.json` / `sw.js` | PWA |
| `kantor-*.png` | Ikon |

## Langkah berikutnya (kantor 24 jam)

1. Edge function `office-runner` + Cron (plan usulan di server)
2. Generate file produk → Supabase Storage
3. Pecah `hq_state` menjadi tabel normal (products, ledger, jobs)
