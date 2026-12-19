#!/bin/bash
# Jalankan di EC2 Ubuntu: pasang dependensi lalu jalankan backend SpendWise.
# Config lewat environment variable, contoh:
#   JWT_SECRET=$(python3 -c "import secrets;print(secrets.token_urlsafe(32))") \
#   CORS_ORIGINS=https://spendwise-frontend-zeta.vercel.app ./deploy_backend.sh
set -e
: "${JWT_SECRET:?Set JWT_SECRET dulu (lihat komentar di atas)}"
export APP_ENV=production
export CORS_ORIGINS="${CORS_ORIGINS:-*}"
export SEED_DEMO_DATA="${SEED_DEMO_DATA:-true}"
sudo apt-get update -y
sudo apt-get install -y python3-pip python3-venv unzip
cd ~/spendwise/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt        # dependensi terisolasi di .venv
nohup gunicorn -b 0.0.0.0:5000 app:app > backend.log 2>&1 &
echo "Backend berjalan di port 5000. Tes: curl http://localhost:5000/health"
