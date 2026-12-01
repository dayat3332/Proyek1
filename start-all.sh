#!/usr/bin/env bash
# ==============================================================================
# start-all.sh — Script 1-Klik Menyalakan Database, Backend PHP, Bot WA & Hermes AI
# PT UGM Gajah Madu Indonesia
# ==============================================================================
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "========================================================"
echo "  Menyalakan Sistem PT UGM Gajah Madu + Bot WA Hermes AI"
echo "========================================================"

# 1. Pastikan Container / Service MySQL (db_gajah_madu) Menyala
if command -v docker >/dev/null 2>&1; then
  DOCKER_MYSQL=$(docker ps -a --format '{{.Names}}' 2>/dev/null | grep -i "mysql" | head -n 1 || true)
  if [ -n "$DOCKER_MYSQL" ]; then
    echo "[1/3] Menyalakan Container MySQL ($DOCKER_MYSQL)..."
    docker start "$DOCKER_MYSQL" >/dev/null 2>&1 || true
  fi
fi

# 2. Build ulang WA-AKG Backend (Hermes AI Mode + Proteksi Nomor Utama)
echo "[2/3] Memastikan build Bot WA + Hermes AI terbaru..."
npm --prefix "$ROOT_DIR/WA-AKG-business/backend" run build

# 3. Jalankan Semua Layanan via PM2 (PHP Port 5000, Bot WA Port 4005 & 4041)
echo "[3/3] Menyalakan Server PHP (5000) & Bot WA Hermes (4005/4041) via PM2..."
npx pm2 start "$ROOT_DIR/WA-AKG-business/ecosystem.config.cjs"
npx pm2 save >/dev/null 2>&1 || true

echo ""
echo "========================================================"
echo "  SEMUA LAYANAN SUDAH ONLINE!"
echo "  - Website & API PHP : http://localhost:5000/fe/halaman-utama/beranda/index.html"
echo "  - Dashboard Admin   : http://localhost:5000/fe/dashboard-admin/index.html"
echo "  - Konsol Bot WA AI  : http://localhost:5000/be-php/admin/notifikasi/index.php"
echo "  - Gateway WA QR     : http://localhost:4041"
echo "========================================================"
