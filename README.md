# SpendWise
Aplikasi web pencatat keuangan (CAK3EAB3 - Kelompok 3).

- **Backend:** Flask + JWT, REST API (HTTP), data in-memory (tanpa database)
- **Frontend:** HTML + JavaScript (fetch ke backend lewat HTTP)

## Menjalankan lokal
```bash
cd backend && pip install -r requirements.txt && python app.py   # http://localhost:5000
cd frontend && python -m http.server 8080                        # http://localhost:8080
```
Akun demo: `faril@mail.com` / `password123`

## Docker
`docker compose up --build` lalu buka http://localhost:8080

## Endpoint utama (`/api/v1`)
| Method | Path | Fungsi |
|---|---|---|
| POST | /auth/register, /auth/login | Daftar, masuk (JWT) |
| GET/PUT/DELETE | /users/me | Profil dan hapus akun |
| GET/POST, PUT/DELETE | /categories, /categories/{id} | CRUD kategori |
| GET/POST, PUT/DELETE | /transactions, /transactions/{id} | CRUD transaksi (filter: dari, sampai, tipe, kategori_id) |
| GET | /reports/summary?month=2026-11 | Ringkasan bulanan |
