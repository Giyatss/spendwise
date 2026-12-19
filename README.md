# SpendWise
Aplikasi web pencatat keuangan (CAK3EAB3 - Kelompok 3).

- **Backend:** Flask + JWT, REST API (HTTP), data in-memory (tanpa database)
- **Frontend:** HTML + JavaScript (fetch ke backend lewat HTTP)
- **GitHub:** `https://github.com/<USERNAME>/spendwise`  <!-- ganti dengan URL repo kelompok -->

## Penerapan Twelve-Factor App (Tugas 13)

| Faktor | Penerapan di proyek ini |
|---|---|
| **I. Codebase** | Satu codebase dilacak di Git (satu repo, `.gitignore` menjaga file rahasia/hasil build keluar). Codebase yang sama dipakai untuk banyak deploy (lokal, Docker, EC2, Vercel); perbedaannya hanya konfigurasi. |
| **II. Dependencies** | Backend: `backend/requirements.txt` (semua paket, termasuk Werkzeug, dengan versi dikunci) dipasang di virtualenv `.venv`. Frontend: `frontend/package.json` + `package-lock.json`. Tidak ada paket yang diandalkan dari sistem. |
| **III. Config** | Semua nilai yang berbeda antar deploy dibaca dari environment variable lewat `backend/config.py`: `APP_ENV`, `DEBUG`, `HOST`, `PORT`, `JWT_SECRET`, `JWT_EXPIRE_HOURS`, `CORS_ORIGINS`, `SEED_DEMO_DATA`. Frontend: alamat backend ada di satu file terpisah, `frontend/config.js` (otomatis memilih localhost saat lokal dan URL backend saat di-deploy). Development memakai `backend/.env.development`; production memakai env var / `.env.production` (tidak di-commit, template: `backend/.env.example`). |

## Menjalankan lokal (development)
```bash
# Backend (membaca backend/.env.development otomatis)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python app.py                  # http://localhost:5000  (health: /health)
pytest                         # menjalankan tes

# Frontend (terminal lain)
cd frontend
npm install && npm start       # http://localhost:8080
```
Akun demo (hanya bila `SEED_DEMO_DATA=true`): `faril@mail.com` / `password123`

## Docker
```bash
cp .env.example .env           # isi JWT_SECRET
docker compose up --build      # http://localhost:8080
```

## Deploy production
- **EC2 / ALB:** `JWT_SECRET=... CORS_ORIGINS=https://domain-frontend ./scripts/deploy_backend.sh`. Target Group ALB memakai health check `GET /health`.
- **Vercel (frontend):** isi URL backend/ALB di `frontend/config.js` (bagian `GANTI-URL-BACKEND`), lalu commit; Vercel deploy otomatis.

## Push ke GitHub
```bash
git init && git add . && git commit -m "SpendWise: terapkan 12-factor (codebase, dependencies, config)"
git branch -M main
git remote add origin https://github.com/<USERNAME>/spendwise.git
git push -u origin main
```

## Endpoint utama (`/api/v1`)
| Method | Path | Fungsi |
|---|---|---|
| POST | /auth/register, /auth/login | Daftar, masuk (JWT) |
| GET/PUT/DELETE | /users/me | Profil dan hapus akun |
| GET/POST, PUT/DELETE | /categories, /categories/{id} | CRUD kategori |
| GET/POST, PUT/DELETE | /transactions, /transactions/{id} | CRUD transaksi (filter: dari, sampai, tipe, kategori_id) |
| GET | /reports/summary?month=2026-11 | Ringkasan bulanan |
