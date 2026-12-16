# Collab-in

Platform kolaborasi proyek open-source web untuk menghubungkan developer, desainer UI/UX, data/AI engineer, dan mahasiswa dalam satu workspace terpadu.

```
Next.js 15 (collabin_frontend) ──REST/JSON──▶ Django REST Framework (collabin_backend) ──▶ PostgreSQL / SQLite
        │                                                       │
        ├── Google Identity Services (OAuth2 tanpa Firebase) ───┘
        ├── OTP Verifikasi (Gmail SMTP & SMS Gateway)
        └── Upload Media ───────────────────────────────────────▶ Cloudinary
```

## Fitur Utama

- **Autentikasi Tanpa Firebase**: Login & registrasi dengan **Google OAuth 2.0**, **Gmail (OTP SMTP)**, atau **Nomor Telepon (OTP SMS)**.
- **Marketplace Proyek**: Jelajahi proyek publik, filter kategori, pencarian skill, dan rekomendasi berbasis keahlian.
- **Manajemen Kolaborasi**: Pengajuan peran, persetujuan anggota oleh Project Owner, dan sistem rekomendasi talenta.
- **Kalender Tugas Sprint & Activity Log**: Kalender bulanan tugas per sprint & deadline proyek dengan overlay detail progres, *GitHub-style contribution heatmap*, dan log aktivitas kolaborator.
- **Pesan Tim Proyek**: Ruang diskusi langsung per proyek dengan status belum dibaca.
- **Portofolio & Rating Terverifikasi**: Galeri karya portofolio serta ulasan bintang (1–5) setelah proyek selesai.

## Menjalankan Secara Lokal

### 1. Backend (`collabin_backend`)

```bash
cd collabin_backend
<<<<<<< HEAD
cp .env.example .env
../.venv/Scripts/python.exe manage.py migrate
../.venv/Scripts/python.exe manage.py runserver 8000
=======
./mvnw spring-boot:run      # default port 8082
>>>>>>> c1e0a14777b1b7453aff6c25433a4e74fec9387a
```

### 2. Frontend (`collabin_frontend`)

```bash
cd collabin_frontend
<<<<<<< HEAD
cp .env.example .env.local
npm install
npm run dev
=======
flutter pub get
flutter run                                                        # emulator Android: otomatis 10.0.2.2:8082
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8082    # HP fisik (IP laptop di Wi-Fi yang sama)
flutter run -d chrome                                              # Web: otomatis http://localhost:8082
>>>>>>> c1e0a14777b1b7453aff6c25433a4e74fec9387a
```

## Deploy ke Vercel & Cloudinary

1. **Siapkan Database PostgreSQL** (misalnya Neon / Supabase / Vercel Postgres) dan salin `DATABASE_URL`.
2. **Siapkan Cloudinary** dan salin `CLOUDINARY_URL` (atau `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
3. **Siapkan Google OAuth 2.0 (Tanpa Firebase)** di Google Cloud Console:
   - Tambahkan origin domain frontend Vercel Anda pada *Authorized JavaScript origins*.
   - Salin Client ID ke `GOOGLE_CLIENT_ID` (backend) dan `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend).
4. **Siapkan Gmail SMTP & SMS OTP**:
   - **Gmail SMTP**: Aktifkan 2-Step Verification di akun Google lalu buat *App Password* 16 karakter; isi `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`.
   - **SMS OTP**: Isi kredensial Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`) atau `SMS_WEBHOOK_URL` + `SMS_API_TOKEN`.
5. **Deploy 2 Project di Vercel**:
   - **Backend** (Root Directory: `collabin_backend`) — atur environment variables di atas, `DEBUG=False`, `OTP_DEV_PREVIEW=False`, `FRONTEND_URL=https://frontend-anda.vercel.app`, dan `CORS_ALLOWED_ORIGINS=https://frontend-anda.vercel.app`.
   - **Frontend** (Root Directory: `collabin_frontend`) — atur `NEXT_PUBLIC_API_BASE_URL=https://backend-anda.vercel.app` dan `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
