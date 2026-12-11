#!/bin/bash
# Script sederhana untuk Soal 3 (dijalankan di EC2 Linux)
echo "========== INFORMASI SERVER SPENDWISE =========="
echo "Hostname   : $(hostname)"
echo "Tanggal    : $(date)"
echo "OS         : $(. /etc/os-release && echo "$PRETTY_NAME")"
echo "Kernel     : $(uname -r)"
echo "Uptime     : $(uptime -p)"
echo "CPU        : $(nproc) vCPU"
echo "RAM        : $(free -h | awk '/Mem:/ {print $2}')"
echo "Disk       : $(df -h / | awk 'NR==2 {print $2 " total, " $3 " terpakai"}')"
echo "IP Private : $(hostname -I | awk '{print $1}')"
echo "================================================"
