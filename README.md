# e-learniz — Portal Ujian, Kisi-Kisi, Quiz & Rapor Nilai (SPA)

Aplikasi **Single-Page Application (SPA)** berbasis ES Modules murni (tanpa *bundler*/framework berat) dengan satu shell [index.html](index.html) untuk jadwal ujian, kisi-kisi materi, simulasi latihan soal (CBT), rekap nilai rapor kelas, dan **Studio Admin**.

---

## Struktur Proyek

```text
.
├── index.html                  # Satu-satunya shell HTML (Single-Page Application)
├── _redirects                  # Fallback SPA & redirect .html lama untuk Cloudflare Pages
├── _headers                    # Security & cache headers untuk Cloudflare Pages
├── version.json                # Penanda versi live untuk notifikasi auto-update
├── schema.sql                  # Dokumentasi skema, indeks, RPC & RLS Supabase
├── assets/
│   ├── css/
│   │   ├── base.css            # Design tokens (Cream Paper, Ink Navy, Brass Gold) & utilitas
│   │   ├── shell.css           # Header, dock navigasi, mobile bottom bar, modal, lightbox
│   │   └── pages.css           # Komponen spesifik tiap view
│   └── js/
│       ├── app.js              # Entry point SPA & orkestrator lifecycle view
│       ├── core/
│       │   ├── env.js          # Konfigurasi Supabase, R2, dan helper pageUrl()
│       │   ├── router.js       # Hybrid SPA Router (#/... di lokal & clean path /... di produksi)
│       │   ├── dom.js          # Factory elemen deklaratif, sanitasi HTML, & KaTeX
│       │   ├── storage.js      # Sesi siswa, kuota ganti akun, progres kuis, & token admin
│       │   ├── api.js          # Wrapper RPC Supabase + SWR sessionStorage cache
│       │   └── telemetry.js    # Heartbeat kehadiran 30 detik & log aktivitas
│       ├── components/
│       │   ├── navbar.js       # App shell (Header, Mobile Bar, Menu Akun, Footer)
│       │   ├── dialog.js       # Modal & Toast
│       │   ├── lightbox.js     # Galeri lampiran R2 & PDF/Image viewer
│       │   └── editor.js       # Rich-text editor kisi-kisi & uploader Cloudflare R2
│       └── pages/
│           ├── home.js         # View Beranda (Kartu Peserta & Wizard Kelas/Absen)
│           ├── kisi.js         # View Jadwal & Kisi-Kisi
│           ├── quiz.js         # View Arena Latihan Soal & Evaluasi
│           ├── nilai.js        # View Rapor Pribadi, KPI, Podium & Dokumen Guru
│           ├── admin.js        # View Studio Admin (Gerbang PIN Server)
│           └── admin-panels.js # 5 Panel Kerja Admin (Jadwal, Kisi, Soal, Guru, Monitor)
└── worker/
    ├── presign.js              # Cloudflare Worker R2 Presign (verifikasi Bearer token admin)
    └── wrangler.toml
```

---

## Cara Menjalankan & Membuka Halaman Admin

### 1. Lokal (VS Code Live Server / Static Server)
Langsung buka `index.html` dengan **Live Server** (`http://127.0.0.1:5500`).
- Di `localhost` / `127.0.0.1`, router otomatis memakai mode hash (`#/`, `#/kisi`, `#/quiz`, `#/nilai`, `#/admin`) sehingga menekan **Refresh (F5)** di halaman mana pun tidak pernah `404`.
- **Cara buka Studio Admin:** klik **Studio Admin** di *footer* bawah, lewat menu profil kanan atas (**Buka Studio Admin**), atau akses langsung `#/admin`.

### 2. Produksi (Cloudflare Pages)
- Di domain produksi (`e-learniz.my.id`), router otomatis memakai *Clean URL* (`/`, `/kisi`, `/quiz`, `/nilai`, `/admin`) yang didukung aturan `/* /index.html 200` pada `_redirects`.
- Untuk memperbarui Worker R2 agar memvalidasi token sesi admin:
  ```bash
  cd worker
  npx wrangler deploy
  ```
