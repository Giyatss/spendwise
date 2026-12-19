"""Konfigurasi SpendWise (Twelve-Factor: Config).

Semua nilai yang berbeda antar deploy (dev / staging / production) dibaca dari
environment variable, bukan ditulis di kode. Untuk development, nilai default
dibaca dari file `.env.<APP_ENV>` (mis. `.env.development`); environment
variable yang sudah di-set di server SELALU menang atas isi file.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
APP_ENV = os.environ.get("APP_ENV", "development")  # development | production

# override=False -> variable dari server/Docker/EC2 tidak ditimpa file .env
load_dotenv(BASE_DIR / f".env.{APP_ENV}", override=False)


def _bool(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


class Config:
    APP_ENV = APP_ENV
    DEBUG = _bool("DEBUG", APP_ENV == "development")
    HOST = os.environ.get("HOST", "0.0.0.0")
    PORT = int(os.environ.get("PORT", "5000"))

    JWT_SECRET = os.environ.get("JWT_SECRET", "")
    JWT_EXPIRE_HOURS = int(os.environ.get("JWT_EXPIRE_HOURS", "8"))

    # Daftar origin frontend yang boleh memanggil API, dipisah koma. "*" = semua.
    CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]

    # Isi data demo (faril@mail.com) saat start. Matikan di production.
    SEED_DEMO_DATA = _bool("SEED_DEMO_DATA", APP_ENV == "development")


def validate(cfg=Config):
    """Gagal cepat (fail fast) kalau konfigurasi tidak aman / tidak lengkap."""
    if not cfg.JWT_SECRET:
        raise RuntimeError("JWT_SECRET belum di-set. Salin .env.example menjadi .env.production "
                           "atau set environment variable JWT_SECRET.")
    if cfg.APP_ENV == "production" and (len(cfg.JWT_SECRET) < 16 or cfg.JWT_SECRET.startswith("dev-")):
        raise RuntimeError("JWT_SECRET production harus acak dan minimal 16 karakter.")
    return cfg
