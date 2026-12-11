#!/bin/bash
# Jalankan di EC2 Ubuntu: pasang dependensi lalu jalankan backend SpendWise
set -e
sudo apt-get update -y
sudo apt-get install -y python3-pip python3-venv unzip
cd ~/spendwise/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
nohup gunicorn -b 0.0.0.0:5000 app:app > backend.log 2>&1 &
echo "Backend berjalan di port 5000. Tes: curl http://localhost:5000/health"
