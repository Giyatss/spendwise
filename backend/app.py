"""SpendWise backend (Flask, REST/HTTP, JWT, data in-memory tanpa database).

Konfigurasi dibaca dari environment (lihat config.py), bukan ditulis di kode.
"""
import datetime as dt
from functools import wraps

import jwt
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config, validate

validate(Config)  # berhenti dengan pesan jelas bila JWT_SECRET kosong / tidak aman

app = Flask(__name__)
CORS(app, origins=Config.CORS_ORIGINS)
SECRET = Config.JWT_SECRET
API = "/api/v1"

# ---------- Data (in-memory, hilang saat restart) ----------
users, kategori, transaksi = {}, {}, {}


def seed_demo_data():
    """Data awal untuk demo; hanya diisi bila SEED_DEMO_DATA=true (default: development)."""
    users[1] = {"id": 1, "nama": "Faril", "email": "faril@mail.com",
                "password": generate_password_hash("password123")}
    kategori.update({
        1: {"id": 1, "user_id": 1, "nama": "Makanan"},
        2: {"id": 2, "user_id": 1, "nama": "Transportasi"},
        3: {"id": 3, "user_id": 1, "nama": "Gaji"}})
    transaksi.update({
        1: {"id": 1, "user_id": 1, "kategori_id": 1, "tipe": "pengeluaran",
            "jumlah": 25000, "tanggal": "2026-11-10", "catatan": "Makan siang"},
        2: {"id": 2, "user_id": 1, "kategori_id": 2, "tipe": "pengeluaran",
            "jumlah": 12000, "tanggal": "2026-11-11", "catatan": "Ongkos angkot"},
        3: {"id": 3, "user_id": 1, "kategori_id": 3, "tipe": "pemasukan",
            "jumlah": 2000000, "tanggal": "2026-11-01", "catatan": "Uang bulanan"}})


if Config.SEED_DEMO_DATA:
    seed_demo_data()


def next_id(store):
    return max(store, default=0) + 1


def err(msg, code=400):
    return jsonify({"message": msg}), code


def public_user(u):
    return {k: u[k] for k in ("id", "nama", "email")}


# ---------- Autentikasi ----------
def make_token(uid):
    exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=Config.JWT_EXPIRE_HOURS)
    return jwt.encode({"sub": str(uid), "exp": exp}, SECRET, algorithm="HS256")


def auth(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        h = request.headers.get("Authorization", "")
        if not h.startswith("Bearer "):
            return err("Token tidak ada", 401)
        try:
            data = jwt.decode(h[7:], SECRET, algorithms=["HS256"])
            g.uid = int(data["sub"])
        except jwt.PyJWTError:
            return err("Token tidak valid atau kedaluwarsa", 401)
        if g.uid not in users:
            return err("Akun tidak ditemukan", 401)
        return fn(*a, **kw)
    return wrapper


@app.get("/health")
def health():
    return "OK"


@app.post(f"{API}/auth/register")
def register():
    d = request.get_json(silent=True) or {}
    nama, email, pw = d.get("nama", "").strip(), d.get("email", "").strip().lower(), d.get("password", "")
    if not nama or "@" not in email or len(pw) < 6:
        return err("Nama, email valid, dan password minimal 6 karakter wajib diisi")
    if any(u["email"] == email for u in users.values()):
        return err("Email sudah terdaftar", 409)
    uid = next_id(users)
    users[uid] = {"id": uid, "nama": nama, "email": email,
                  "password": generate_password_hash(pw)}
    return jsonify(public_user(users[uid])), 201


@app.post(f"{API}/auth/login")
def login():
    d = request.get_json(silent=True) or {}
    email = d.get("email", "").strip().lower()
    u = next((x for x in users.values() if x["email"] == email), None)
    if not u or not check_password_hash(u["password"], d.get("password", "")):
        return err("Email atau password salah", 401)
    return jsonify({"token": make_token(u["id"]), "user": public_user(u)})


# ---------- Akun (FR-2) ----------
@app.get(f"{API}/users/me")
@auth
def me():
    return jsonify(public_user(users[g.uid]))


@app.put(f"{API}/users/me")
@auth
def update_me():
    d = request.get_json(silent=True) or {}
    u = users[g.uid]
    if d.get("nama", "").strip():
        u["nama"] = d["nama"].strip()
    if d.get("email"):
        email = d["email"].strip().lower()
        if any(x["email"] == email and x["id"] != g.uid for x in users.values()):
            return err("Email sudah dipakai", 409)
        u["email"] = email
    if d.get("password"):
        if len(d["password"]) < 6:
            return err("Password minimal 6 karakter")
        u["password"] = generate_password_hash(d["password"])
    return jsonify(public_user(u))


@app.delete(f"{API}/users/me")
@auth
def delete_me():
    for store in (transaksi, kategori):
        for k in [k for k, v in store.items() if v["user_id"] == g.uid]:
            del store[k]
    del users[g.uid]
    return "", 204


# ---------- Kategori (FR-3) ----------
@app.get(f"{API}/categories")
@auth
def list_categories():
    return jsonify([c for c in kategori.values() if c["user_id"] == g.uid])


@app.post(f"{API}/categories")
@auth
def add_category():
    nama = (request.get_json(silent=True) or {}).get("nama", "").strip()
    if not nama:
        return err("Nama kategori wajib diisi")
    cid = next_id(kategori)
    kategori[cid] = {"id": cid, "user_id": g.uid, "nama": nama}
    return jsonify(kategori[cid]), 201


def own(store, rid):
    r = store.get(rid)
    return r if r and r["user_id"] == g.uid else None  # FR-7


@app.put(f"{API}/categories/<int:cid>")
@auth
def edit_category(cid):
    c = own(kategori, cid)
    if not c:
        return err("Kategori tidak ditemukan", 404)
    nama = (request.get_json(silent=True) or {}).get("nama", "").strip()
    if not nama:
        return err("Nama kategori wajib diisi")
    c["nama"] = nama
    return jsonify(c)


@app.delete(f"{API}/categories/<int:cid>")
@auth
def delete_category(cid):
    if not own(kategori, cid):
        return err("Kategori tidak ditemukan", 404)
    if any(t["kategori_id"] == cid for t in transaksi.values()):
        return err("Kategori masih dipakai transaksi", 409)
    del kategori[cid]
    return "", 204


# ---------- Transaksi (FR-4, FR-5) ----------
def parse_tx(d):
    """Validasi input transaksi; kembalikan (data, pesan_error)."""
    tipe = d.get("tipe")
    if tipe not in ("pemasukan", "pengeluaran"):
        return None, "Tipe harus pemasukan atau pengeluaran"
    try:
        jumlah = float(d.get("jumlah"))
        if jumlah <= 0:
            raise ValueError
        jumlah = int(jumlah) if jumlah == int(jumlah) else jumlah
    except (TypeError, ValueError):
        return None, "Jumlah harus angka lebih dari 0"
    try:
        dt.date.fromisoformat(d.get("tanggal", ""))
    except ValueError:
        return None, "Tanggal harus berformat YYYY-MM-DD"
    if not own(kategori, d.get("kategori_id")):
        return None, "Kategori tidak valid"
    return {"kategori_id": d["kategori_id"], "tipe": tipe, "jumlah": jumlah,
            "tanggal": d["tanggal"], "catatan": str(d.get("catatan", ""))[:200]}, None


@app.get(f"{API}/transactions")
@auth
def list_tx():
    q = request.args
    out = []
    for t in transaksi.values():
        if t["user_id"] != g.uid:
            continue
        if q.get("tipe") and t["tipe"] != q["tipe"]:
            continue
        if q.get("kategori_id") and str(t["kategori_id"]) != q["kategori_id"]:
            continue
        if q.get("dari") and t["tanggal"] < q["dari"]:
            continue
        if q.get("sampai") and t["tanggal"] > q["sampai"]:
            continue
        out.append(t)
    out.sort(key=lambda t: (t["tanggal"], t["id"]), reverse=True)
    return jsonify(out)


@app.post(f"{API}/transactions")
@auth
def add_tx():
    data, e = parse_tx(request.get_json(silent=True) or {})
    if e:
        return err(e)
    tid = next_id(transaksi)
    transaksi[tid] = {"id": tid, "user_id": g.uid, **data}
    return jsonify(transaksi[tid]), 201


@app.put(f"{API}/transactions/<int:tid>")
@auth
def edit_tx(tid):
    t = own(transaksi, tid)
    if not t:
        return err("Transaksi tidak ditemukan", 404)
    data, e = parse_tx(request.get_json(silent=True) or {})
    if e:
        return err(e)
    t.update(data)
    return jsonify(t)


@app.delete(f"{API}/transactions/<int:tid>")
@auth
def delete_tx(tid):
    if not own(transaksi, tid):
        return err("Transaksi tidak ditemukan", 404)
    del transaksi[tid]
    return "", 204


# ---------- Ringkasan bulanan (FR-6): Transaksi + Kategori + User ----------
@app.get(f"{API}/reports/summary")
@auth
def summary():
    month = request.args.get("month") or dt.date.today().strftime("%Y-%m")
    try:
        dt.datetime.strptime(month, "%Y-%m")
    except ValueError:
        return err("Format bulan harus YYYY-MM")
    masuk = keluar = 0
    per = {}
    for t in transaksi.values():
        if t["user_id"] != g.uid or not t["tanggal"].startswith(month):
            continue
        if t["tipe"] == "pemasukan":
            masuk += t["jumlah"]
        else:
            keluar += t["jumlah"]
            per[t["kategori_id"]] = per.get(t["kategori_id"], 0) + t["jumlah"]
    rincian = sorted(
        ({"kategori_id": k, "nama": kategori[k]["nama"], "total": v} for k, v in per.items()),
        key=lambda r: r["total"], reverse=True)
    return jsonify({"month": month, "total_pemasukan": masuk,
                    "total_pengeluaran": keluar, "saldo": masuk - keluar,
                    "pengeluaran_per_kategori": rincian})


if __name__ == "__main__":
    app.run(host=Config.HOST, port=Config.PORT, debug=Config.DEBUG)
