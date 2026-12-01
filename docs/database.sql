-- =========================================================
-- DATABASE UGM GAJAH MADU (Grosir & Eceran Mangga)
-- Sesuai dengan Class Diagram:
--   1. Pengguna (Parent) -> PelangganUmum, Admin, MitraGrosir
--   2. ProdukMangga (cekStok, kurangiStokFIFO, harga_eceran, harga_grosir, stok_kg)
--   3. Pesanan (hitungTotal, validasiBatasOrder, jumlah_kg, total_harga, status_pesanan)
--   4. Pembayaran (buatTagihan) & MidtransAPI (order_id, token_transaksi, prosesPembayaran)
--   5. BotWhatsAppAPI (format_pesan, kirimPesan)
-- =========================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS db_gajah_madu CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE db_gajah_madu;

-- Hapus tabel lama (kalau ada) supaya file ini bisa di-import ulang.
DROP VIEW IF EXISTS v_stok_wa;
DROP TABLE IF EXISTS login_gagal, ulasan, wa_pesan_masuk, notifikasi_wa, pembayaran, pesanan, pengiriman, stok, po, alamat, mitra, produk, users;

-- ---------------------------------------------------------
-- 1. TABEL USERS / PENGGUNA (dikelola oleh ADMIN)
--    Merepresentasikan Class Pengguna beserta atribut turunan
--    PelangganUmum (batas_maksimal = 19) & MitraGrosir (batas_minimal = 20)
-- ---------------------------------------------------------
CREATE TABLE users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nama           VARCHAR(100) NOT NULL,
  email          VARCHAR(100) NOT NULL UNIQUE,
  password       VARCHAR(255) NOT NULL,
  no_hp          VARCHAR(20),
  no_wa          VARCHAR(20),
  kota           VARCHAR(50),
  role           ENUM('admin', 'mitra', 'user') NOT NULL DEFAULT 'user',
  batas_maksimal INT NOT NULL DEFAULT 19,
  batas_minimal  INT NOT NULL DEFAULT 20,
  status         ENUM('aktif', 'nonaktif') NOT NULL DEFAULT 'aktif',
  dibuat_pada    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 2. TABEL PRODUK / PRODUKMANGGA (dikelola oleh ADMIN)
--    Merepresentasikan Class ProdukMangga:
--    id_produk, varian_mangga, stok_kg, harga_eceran, harga_grosir
-- ---------------------------------------------------------
CREATE TABLE produk (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nama_varietas  VARCHAR(100) NOT NULL,
  varian_mangga  VARCHAR(100) NOT NULL,
  asal           VARCHAR(100),
  stok_kg        INT NOT NULL DEFAULT 0,
  harga_eceran   DOUBLE NOT NULL DEFAULT 0,
  harga_grosir   DOUBLE NOT NULL DEFAULT 0,
  harga_per_peti INT NOT NULL DEFAULT 0,
  dibuat_pada    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 3. TABEL MITRA / MITRAGROSIR (dikelola oleh ADMIN & MITRA)
--    Merepresentasikan Class MitraGrosir:
--    foto_ktp, status_verifikasi, batas_minimal = 20
-- ---------------------------------------------------------
CREATE TABLE mitra (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT NULL,
  nama_usaha        VARCHAR(100) NOT NULL,
  pic               VARCHAR(100) NOT NULL,
  email             VARCHAR(100),
  no_hp             VARCHAR(20),
  kota              VARCHAR(50),
  kuota_mingguan    VARCHAR(50),
  dokumen           VARCHAR(100),
  foto_ktp          VARCHAR(255) DEFAULT NULL,
  batas_minimal     INT NOT NULL DEFAULT 20,
  status_verifikasi ENUM('pending', 'disetujui', 'ditolak') NOT NULL DEFAULT 'pending',
  status            ENUM('pending', 'disetujui', 'ditolak') NOT NULL DEFAULT 'pending',
  dibuat_pada       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 4. TABEL PENGIRIMAN (dikelola oleh ADMIN)
-- ---------------------------------------------------------
CREATE TABLE pengiriman (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  no_surat_jalan VARCHAR(30) NOT NULL,
  nama_mitra     VARCHAR(100) NOT NULL,
  kota_tujuan    VARCHAR(100) NOT NULL,
  varietas       VARCHAR(100) NOT NULL,
  jumlah_peti    INT NOT NULL DEFAULT 0,
  armada         VARCHAR(100),
  total_nilai    BIGINT NOT NULL DEFAULT 0,
  status         ENUM('packing', 'transit', 'tiba') NOT NULL DEFAULT 'packing',
  dibuat_pada    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 5. TABEL STOK BATCH (dipakai untuk kurangiStokFIFO() pada ProdukMangga)
--    Stok diurutkan berdasarkan dibuat_pada ASC / id ASC (First-In, First-Out)
-- ---------------------------------------------------------
CREATE TABLE stok (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  produk_id      INT NULL,
  kode_batch     VARCHAR(30) NOT NULL,
  varietas       VARCHAR(100) NOT NULL,
  asal_kebun     VARCHAR(100),
  grade          ENUM('Grade AA', 'Grade A', 'Grade B') NOT NULL DEFAULT 'Grade A',
  brix           VARCHAR(30),
  harga_per_peti INT NOT NULL DEFAULT 0,
  jumlah_peti    INT NOT NULL DEFAULT 0,
  stok_kg        INT NOT NULL DEFAULT 0,
  status         ENUM('Siap Kirim', 'Panen Besok', 'Stok Menipis', 'Habis') NOT NULL DEFAULT 'Siap Kirim',
  dibuat_pada    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 6. TABEL PO (dikelola oleh MITRA - kontrak pengiriman)
-- ---------------------------------------------------------
CREATE TABLE po (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  no_po        VARCHAR(30) NOT NULL,
  tujuan       VARCHAR(100) NOT NULL,
  varietas     VARCHAR(100) NOT NULL,
  jumlah_peti  INT NOT NULL DEFAULT 0,
  total_nilai  BIGINT NOT NULL DEFAULT 0,
  jadwal_kirim DATE,
  armada       VARCHAR(100),
  status       ENUM('Terjadwal', 'Dikirim', 'Selesai') NOT NULL DEFAULT 'Terjadwal',
  dibuat_pada  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 7. TABEL PESANAN (PelangganUmum::pesanEceran & MitraGrosir::pesanGrosir)
--    Merepresentasikan Class Pesanan:
--    id_pesanan, tanggal_pesanan, total_harga, jumlah_kg, status_pesanan
-- ---------------------------------------------------------
CREATE TABLE pesanan (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT NULL,
  produk_id         INT NULL,
  no_invoice        VARCHAR(30) NOT NULL,
  tipe_pesanan      ENUM('eceran', 'grosir') NOT NULL DEFAULT 'eceran',
  varietas          VARCHAR(100) NOT NULL,
  jumlah_kg         INT NOT NULL DEFAULT 1,
  jumlah_peti       INT NOT NULL DEFAULT 1,
  total_harga       DOUBLE NOT NULL DEFAULT 0,
  ongkir            INT NOT NULL DEFAULT 0,
  total_bayar       BIGINT NOT NULL DEFAULT 0,
  alamat_id         INT NULL,
  alamat_tujuan     VARCHAR(255) NOT NULL,
  no_wa             VARCHAR(20) DEFAULT NULL,
  metode_bayar      VARCHAR(50),
  kurir_company     VARCHAR(30) NULL,
  kurir_type        VARCHAR(30) NULL,
  biteship_order_id VARCHAR(64) NULL,
  resi              VARCHAR(64) NULL,
  status_biteship   VARCHAR(30) NULL,
  batch_fifo        VARCHAR(255) DEFAULT NULL,
  status_pesanan    ENUM('Menunggu Pembayaran', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Menunggu Pembayaran',
  status            ENUM('Menunggu Pembayaran', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Menunggu Pembayaran',
  tanggal_pesanan   DATE DEFAULT (CURRENT_DATE),
  dibuat_pada       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 8. TABEL PEMBAYARAN & MIDTRANS API
--    Merepresentasikan Class Pembayaran & Class MidtransAPI:
--    id_pembayaran, tanggal_bayar, nominal, status_bayar, order_id, token_transaksi
-- ---------------------------------------------------------
CREATE TABLE pembayaran (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  pesanan_id      INT NOT NULL,
  order_id        VARCHAR(50) NOT NULL,
  token_transaksi VARCHAR(100) NOT NULL,
  tanggal_bayar   DATETIME NULL,
  nominal         DOUBLE NOT NULL DEFAULT 0,
  metode_bayar    VARCHAR(50) DEFAULT 'Midtrans Snap',
  status_bayar    ENUM('belum_bayar', 'lunas', 'gagal') NOT NULL DEFAULT 'belum_bayar',
  dibuat_pada     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 9. TABEL NOTIFIKASI WHATSAPP (BotWhatsAppAPI)
--    Merepresentasikan Class BotWhatsAppAPI:
--    format_pesan, kirimPesan(no_wa, pesan)
-- ---------------------------------------------------------
CREATE TABLE notifikasi_wa (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  pesanan_id   INT NULL,
  no_wa        VARCHAR(20) NOT NULL,
  format_pesan VARCHAR(100) NOT NULL DEFAULT 'NOTIFIKASI_PESANAN_MANGGA',
  isi_pesan    TEXT NOT NULL,
  status_kirim ENUM('terkirim', 'pending', 'gagal') NOT NULL DEFAULT 'pending',
  wa_message_id VARCHAR(100) NULL,         -- ID pesan dari gateway WA-AKG
  keterangan   VARCHAR(255) NULL,          -- OK / alasan gagal
  dibuat_pada  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 9b. TABEL PESAN MASUK WA (Webhook dari WA-AKG Business)
--     Diisi oleh be-php/wa-webhook.php
-- ---------------------------------------------------------
CREATE TABLE wa_pesan_masuk (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  event_id        VARCHAR(100) NOT NULL UNIQUE,
  event           VARCHAR(60) NOT NULL,
  conversation_id VARCHAR(100) NULL,
  no_wa           VARCHAR(30) NULL,
  nama            VARCHAR(150) NULL,
  pengirim        VARCHAR(20) NULL,
  tipe            VARCHAR(20) NULL,
  isi_pesan       TEXT NULL,
  payload         MEDIUMTEXT NOT NULL,
  dibuat_pada     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (event), INDEX (no_wa)
);

-- ---------------------------------------------------------
-- 10. TABEL ALAMAT (dikelola oleh USER - buku alamat)
-- ---------------------------------------------------------
CREATE TABLE alamat (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  label          VARCHAR(50) NOT NULL,
  nama_penerima  VARCHAR(100) NOT NULL,
  no_hp          VARCHAR(20),
  alamat_lengkap VARCHAR(255) NOT NULL,
  kota           VARCHAR(50),
  kode_pos       VARCHAR(5) NULL,
  utama          TINYINT(1) NOT NULL DEFAULT 0,
  dibuat_pada    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 11. TABEL ULASAN & RATING PRODUK (UlasanProduk)
--     Menyimpan rating bintang (1-5) dan ulasan dari Pelanggan Umum / Mitra
--     setelah pesanan berstatus 'Selesai'
-- ---------------------------------------------------------
CREATE TABLE ulasan (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  pesanan_id      INT NOT NULL UNIQUE,
  produk_id       INT NOT NULL,
  user_id         INT NULL,
  nama_pengulas   VARCHAR(100) NOT NULL,
  role_pengulas   ENUM('Pelanggan Umum', 'Mitra Grosir') NOT NULL DEFAULT 'Pelanggan Umum',
  varietas        VARCHAR(100) NOT NULL,
  rating          INT NOT NULL DEFAULT 5,
  komentar        TEXT NOT NULL,
  tanggal_ulasan  DATE DEFAULT (CURRENT_DATE),
  dibuat_pada     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------
-- 12. TABEL LOGIN GAGAL (Rate Limiting Brute Force Login)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS login_gagal (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  waktu TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (email, waktu), INDEX (ip, waktu)
);

-- ---------------------------------------------------------
-- 13. VIEW STOK UNTUK BOT WA (dibaca READ-ONLY oleh WA-AKG Business)
--     WA-AKG → Admin → Stok → MySQL: tabel v_stok_wa,
--     kolom nama_produk / stok / harga  (stok = kg, harga = eceran per kg)
-- ---------------------------------------------------------
CREATE OR REPLACE VIEW v_stok_wa AS
SELECT id,
       CONCAT(nama_varietas, ' (asal ', COALESCE(asal, '-'), '; grosir Rp ',
              REPLACE(FORMAT(harga_grosir, 0), ',', '.'), '/kg min 20 kg; per peti Rp ',
              REPLACE(FORMAT(harga_per_peti, 0), ',', '.'), ')') AS nama_produk,
       stok_kg      AS stok,
       harga_eceran AS harga
FROM produk;


-- =========================================================
-- DATA CONTOH
-- Password semua akun contoh = 123456
-- =========================================================

INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal) VALUES
('Admin Gajah Madu', 'admin@gajahmadu.id', '$2y$12$BJpBqhr98Fc/XLrR1AZXfeqDOC9UknSenuwT9x1O4i29Op04wNiUC', '081111111111', '081111111111', 'Yogyakarta', 'admin', 0, 0),
('Hendra Wijaya (Mitra Grosir)', 'hendra@segarretail.co.id', '$2y$12$BJpBqhr98Fc/XLrR1AZXfeqDOC9UknSenuwT9x1O4i29Op04wNiUC', '081222222222', '081222222222', 'Jakarta', 'mitra', 0, 20),
('Budi Santoso (Pelanggan Umum)', 'budi.santoso99@gmail.com', '$2y$12$BJpBqhr98Fc/XLrR1AZXfeqDOC9UknSenuwT9x1O4i29Op04wNiUC', '081333333333', '081333333333', 'Yogyakarta', 'user', 19, 0);

INSERT INTO produk (id, nama_varietas, varian_mangga, asal, stok_kg, harga_eceran, harga_grosir, harga_per_peti) VALUES
(1, 'Mangga Gedong Gincu Super Grade A', 'Mangga Gedong Gincu Super Grade A', 'Indramayu & Majalengka', 1200, 38000, 32000, 320000),
(2, 'Mangga Harum Manis Probolinggo Super', 'Mangga Harum Manis Probolinggo Super', 'Probolinggo', 300, 32000, 27500, 275000),
(3, 'Mangga Manalagi Situbondo Grade AA', 'Mangga Manalagi Situbondo Grade AA', 'Situbondo', 500, 29000, 24000, 240000),
(4, 'Mangga Cengkir Indramayu Pilihan', 'Mangga Cengkir Indramayu Pilihan', 'Indramayu', 400, 25000, 21000, 210000);

INSERT INTO mitra (user_id, nama_usaha, pic, email, no_hp, kota, kuota_mingguan, dokumen, foto_ktp, batas_minimal, status_verifikasi, status) VALUES
(NULL, 'PT Berkah Buah Tropis', 'Irwan Setiawan', 'irwan@berkahbuahtropis.co.id', '08112345678', 'Jakarta Barat', '4,5 Ton / Minggu', 'NIB, NPWP, SIUP', 'ktp_irwan_sample.jpg', 20, 'pending', 'pending'),
(2, 'CV Panen Raya Distribusi', 'Hendra Wijaya', 'hendra@segarretail.co.id', '081222222222', 'Jakarta', '3,0 Ton / Minggu', 'NIB, NPWP, KTP', 'ktp_hendra_verified.jpg', 20, 'disetujui', 'disetujui');

INSERT INTO pengiriman (no_surat_jalan, nama_mitra, kota_tujuan, varietas, jumlah_peti, armada, total_nilai, status) VALUES
('SJ-UGM-261108', 'PT Segar Retailindo Utama', 'Jakarta Selatan', 'Mangga Gedong Gincu Super Grade A', 80, 'Truk Reefer Cold-Chain (12°C)', 25600000, 'transit');

INSERT INTO stok (user_id, produk_id, kode_batch, varietas, asal_kebun, grade, brix, harga_per_peti, jumlah_peti, stok_kg, status, dibuat_pada) VALUES
(2, 1, 'BATCH-001', 'Mangga Gedong Gincu Super Grade A', 'Majalengka Blok A1 (Batch Lama)', 'Grade A', '16 - 18° Brix', 320000, 50, 500, 'Siap Kirim', '2026-11-10 08:00:00'),
(2, 1, 'BATCH-002', 'Mangga Gedong Gincu Super Grade A', 'Indramayu Blok B2 (Batch Baru)', 'Grade A', '16 - 18° Brix', 320000, 70, 700, 'Siap Kirim', '2026-11-12 09:00:00'),
(2, 2, 'BATCH-003', 'Mangga Harum Manis Probolinggo Super', 'Probolinggo Blok C1', 'Grade AA', '17 - 19° Brix', 275000, 30, 300, 'Stok Menipis', '2026-11-11 10:00:00'),
(2, 3, 'BATCH-004', 'Mangga Manalagi Situbondo Grade AA', 'Situbondo Blok D1', 'Grade AA', '16 - 18° Brix', 240000, 50, 500, 'Siap Kirim', '2026-11-12 11:00:00'),
(2, 4, 'BATCH-005', 'Mangga Cengkir Indramayu Pilihan', 'Indramayu Blok E1', 'Grade A', '15 - 17° Brix', 210000, 40, 400, 'Siap Kirim', '2026-11-12 14:00:00');

INSERT INTO po (user_id, no_po, tujuan, varietas, jumlah_peti, total_nilai, jadwal_kirim, armada, status) VALUES
(2, 'PO-001', 'Gudang Distribusi Cilandak, Jakarta', 'Mangga Gedong Gincu Super Grade A', 50, 16000000, '2026-11-20', 'Truk Reefer Cold-Chain (12°C)', 'Terjadwal');

INSERT INTO pesanan (id, user_id, produk_id, no_invoice, tipe_pesanan, varietas, jumlah_kg, jumlah_peti, total_harga, total_bayar, alamat_tujuan, no_wa, metode_bayar, batch_fifo, status_pesanan, status, tanggal_pesanan) VALUES
(1, 3, 2, 'INV-20261113-001', 'eceran', 'Mangga Harum Manis Probolinggo Super', 10, 1, 320000, 320000, 'Jl. Kaliurang Km 7, Sleman, DIY', '081333333333', 'Midtrans Snap (QRIS)', 'BATCH-003 (10 Kg)', 'Selesai', 'Selesai', '2026-11-13'),
(2, 2, 1, 'INV-20261113-002', 'grosir', 'Mangga Gedong Gincu Super Grade A', 50, 5, 1600000, 1600000, 'Gudang Segar Retail, Jakarta', '081222222222', 'Midtrans Snap (VA BCA)', 'BATCH-001 (50 Kg)', 'Selesai', 'Selesai', '2026-11-13'),
(3, 3, 1, 'INV-20261114-003', 'eceran', 'Mangga Gedong Gincu Super Grade A', 5, 1, 190000, 190000, 'Jl. Kaliurang Km 7, Sleman, DIY', '081333333333', 'Midtrans Snap (QRIS)', 'BATCH-001 (5 Kg)', 'Selesai', 'Selesai', '2026-11-14');

INSERT INTO pembayaran (pesanan_id, order_id, token_transaksi, tanggal_bayar, nominal, metode_bayar, status_bayar) VALUES
(1, 'MID-INV-20261113-001', 'SNAP-7f8a9b10-ec01-4d22-a111', '2026-11-13 10:15:00', 320000, 'Midtrans Snap (QRIS)', 'lunas'),
(2, 'MID-INV-20261113-002', 'SNAP-9c2d3e40-gr02-4f99-b222', '2026-11-13 14:30:00', 1600000, 'Midtrans Snap (VA BCA)', 'lunas'),
(3, 'MID-INV-20261114-003', 'SNAP-3a4b5c60-ec03-4d88-c333', '2026-11-14 08:20:00', 190000, 'Midtrans Snap (QRIS)', 'lunas');

INSERT INTO notifikasi_wa (pesanan_id, no_wa, format_pesan, isi_pesan, status_kirim) VALUES
(1, '081333333333', 'NOTIFIKASI_ECERAN_LUNAS', 'Halo Budi Santoso, pesanan eceran #INV-20261113-001 (10 Kg Mangga Harum Manis Probolinggo Super) senilai Rp 320.000 telah LUNAS via Midtrans. Stok diambil FIFO dari BATCH-003 (10 Kg).', 'terkirim'),
(2, '081222222222', 'NOTIFIKASI_GROSIR_LUNAS', 'Halo Hendra Wijaya, pesanan grosir #INV-20261113-002 (50 Kg Mangga Gedong Gincu Super Grade A) senilai Rp 1.600.000 telah LUNAS via Midtrans. Stok diambil FIFO dari BATCH-001 (50 Kg).', 'terkirim'),
(3, '081333333333', 'NOTIFIKASI_ECERAN_LUNAS', 'Halo Budi Santoso, pesanan eceran #INV-20261114-003 (5 Kg Mangga Gedong Gincu Super Grade A) senilai Rp 190.000 telah LUNAS via Midtrans. Stok diambil FIFO dari BATCH-001 (5 Kg).', 'terkirim');

INSERT INTO alamat (user_id, label, nama_penerima, no_hp, alamat_lengkap, kota, kode_pos, utama) VALUES
(3, 'Rumah Utama', 'Budi Santoso', '081333333333', 'Jl. Kaliurang Km 7 No. 12', 'Sleman', '55581', 1);

INSERT INTO ulasan (pesanan_id, produk_id, user_id, nama_pengulas, role_pengulas, varietas, rating, komentar, tanggal_ulasan) VALUES
(1, 2, 3, 'Budi Santoso', 'Pelanggan Umum', 'Mangga Harum Manis Probolinggo Super', 5, 'Mangganya manis sekali, ukuran rata dan segar sampai di rumah!', '2026-11-13'),
(2, 1, 2, 'Hendra Wijaya (PT Segar Retailindo)', 'Mitra Grosir', 'Mangga Gedong Gincu Super Grade A', 5, 'Kualitas Grade A konsisten, harga grosir sangat kompetitif dan pengiriman cold-chain terjaga.', '2026-11-13');
