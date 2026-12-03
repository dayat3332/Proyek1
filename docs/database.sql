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
  grade          VARCHAR(50) DEFAULT 'Grade A',
  brix           VARCHAR(50) DEFAULT '16 - 18° Brix',
  kategori       VARCHAR(50) DEFAULT 'premium',
  deskripsi      TEXT NULL,
  gambar         VARCHAR(255) NULL,
  berat_per_peti INT NOT NULL DEFAULT 10,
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
  uang_tunai        BIGINT NOT NULL DEFAULT 0,
  uang_kembalian    BIGINT NOT NULL DEFAULT 0,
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
-- DATA AWAL PRODUKSI (Admin Default + Produk Utama + Ulasan)
-- Email Admin : admin@gajahmadu.id
-- Password    : 123456 (segera ganti setelah login di panel)
-- =========================================================

INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal) VALUES
('Admin Gajah Madu', 'admin@gajahmadu.id', '$2y$12$BJpBqhr98Fc/XLrR1AZXfeqDOC9UknSenuwT9x1O4i29Op04wNiUC', '', '', 'Indramayu', 'admin', 0, 0);

INSERT INTO produk (id, nama_varietas, varian_mangga, asal, grade, brix, kategori, deskripsi, gambar, berat_per_peti, stok_kg, harga_eceran, harga_grosir, harga_per_peti) VALUES
(1, 'Mangga Gedong Gincu Super Grade A', 'Mangga Gedong Gincu Super Grade A', 'Indramayu & Majalengka', 'Grade A', '16° – 18° Brix', 'premium', 'Mangga Gedong Gincu Super Grade A dengan semburat kulit merah-oranye khas eksotik, aroma harum tajam, daging buah tebal berserat halus, dan tingkat kemanisan tinggi terukur 16°–18° Brix.', '/halaman-utama/gallery/c497e83b-ffaf-40d5-8c89-ca39a0c70a8f.jpeg', 10, 1200, 38000, 32000, 320000),
(2, 'Mangga Harum Manis Probolinggo Super', 'Mangga Harum Manis Probolinggo Super', 'Probolinggo', 'Grade A', '15° – 17° Brix', 'manis', 'Varietas Mangga Harum Manis (Arumanis) asli Probolinggo dengan daging buah tebal berwarna kuning tua, tekstur lembut lumer di lidah, dan biji tipis.', '/halaman-utama/gallery/0ad0a27d-9195-41fc-a175-12d9d61790b8.jpeg', 10, 300, 32000, 27500, 275000),
(3, 'Mangga Manalagi Situbondo Grade AA', 'Mangga Manalagi Situbondo Grade AA', 'Situbondo', 'Grade AA', '17° – 19° Brix', 'manis', 'Mangga Manalagi Situbondo Grade AA terkenal karena rasanya yang sudah manis meskipun tekstur daging buah masih renyah (mengkal), sangat tahan pengiriman jarak jauh.', '/halaman-utama/gallery/e6e502d3-eb47-4ee3-a547-6f963b644a94.jpeg', 10, 500, 29000, 24000, 240000),
(4, 'Mangga Cengkir Indramayu Pilihan', 'Mangga Cengkir Indramayu Pilihan', 'Indramayu', 'Grade A', '14° – 16° Brix', 'jumbo', 'Mangga Cengkir / Dermayu asli Indramayu dengan ukuran buah jumbo, daging buah tebal agak kenyal, dan cita rasa manis segar yang konsisten.', '/halaman-utama/gallery/ba3b43f8-af15-4ec6-a00d-ca59af7fa1c1.jpeg', 10, 400, 25000, 21000, 210000);

INSERT INTO ulasan (pesanan_id, produk_id, user_id, nama_pengulas, role_pengulas, varietas, rating, komentar, tanggal_ulasan) VALUES
(1, 2, NULL, 'Budi Santoso', 'Pelanggan Umum', 'Mangga Harum Manis Probolinggo Super', 5, 'Mangganya manis sekali, ukuran rata dan segar sampai di rumah!', '2026-11-13'),
(2, 1, NULL, 'Hendra Wijaya (PT Segar Retailindo)', 'Mitra Grosir', 'Mangga Gedong Gincu Super Grade A', 5, 'Kualitas Grade A konsisten, harga grosir sangat kompetitif dan pengiriman cold-chain terjaga.', '2026-11-13');
