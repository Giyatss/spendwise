"""Tes singkat: config dibaca dari environment & API dasar jalan."""
import importlib
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def load_app(monkeypatch, **env):
    for k in ("JWT_SECRET", "SEED_DEMO_DATA", "CORS_ORIGINS", "JWT_EXPIRE_HOURS"):
        monkeypatch.delenv(k, raising=False)
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    for m in ("config", "app"):
        sys.modules.pop(m, None)
    return importlib.import_module("app")


def test_fail_fast_tanpa_secret(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")  # tidak ada .env.production -> secret kosong
    with pytest.raises(RuntimeError):
        load_app(monkeypatch, APP_ENV="production")


def test_production_tolak_secret_lemah(monkeypatch):
    with pytest.raises(RuntimeError):
        load_app(monkeypatch, APP_ENV="production", JWT_SECRET="dev-lemah")


def test_config_dari_env_dan_login(monkeypatch):
    mod = load_app(monkeypatch, APP_ENV="production", JWT_SECRET="x" * 32,
                   SEED_DEMO_DATA="true", JWT_EXPIRE_HOURS="2")
    assert mod.Config.JWT_EXPIRE_HOURS == 2
    c = mod.app.test_client()
    assert c.get("/health").data == b"OK"
    r = c.post("/api/v1/auth/login", json={"email": "faril@mail.com", "password": "password123"})
    assert r.status_code == 200
    h = {"Authorization": "Bearer " + r.get_json()["token"]}
    s = c.get("/api/v1/reports/summary?month=2026-11", headers=h).get_json()
    assert s["saldo"] == 2000000 - 25000 - 12000


def test_tanpa_seed_data_kosong(monkeypatch):
    mod = load_app(monkeypatch, APP_ENV="production", JWT_SECRET="y" * 32, SEED_DEMO_DATA="false")
    r = mod.app.test_client().post("/api/v1/auth/login", json={"email": "faril@mail.com", "password": "password123"})
    assert r.status_code == 401
