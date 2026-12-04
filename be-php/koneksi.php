<?php
function muat_env(string $file): void {
    if (!is_readable($file)) return;
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $l) {
        $l = trim($l);
        if ($l === '' || $l[0] === '#' || !str_contains($l, '=')) continue;
        [$k, $v] = explode('=', $l, 2);
        $k = trim($k); $v = trim($v, " \t\"'");
        if (getenv($k) === false) putenv("$k=$v");  // variabel server asli menang
    }
}
muat_env(dirname(__DIR__) . '/.env');   // PROYEK/.env
muat_env(__DIR__ . '/.env');

// =========================================================
// KONFIGURASI URL DEPLOYMENT & GOOGLE OAUTH REDIRECT URI
// Disimpan di satu tempat agar tidak ditulis berulang.
// =========================================================
if (!defined("APP_FRONTEND_URL")) {
    define("APP_FRONTEND_URL", rtrim((string) (getenv("APP_FRONTEND_URL") ?: "https://dngserver.my.id"), "/"));
}
if (!defined("APP_API_URL")) {
    define("APP_API_URL", rtrim((string) (getenv("APP_API_URL") ?: "https://api.dngserver.my.id"), "/"));
}
if (!defined("GOOGLE_REDIRECT_URI")) {
    define("GOOGLE_REDIRECT_URI", (string) (getenv("GOOGLE_REDIRECT_URI") ?: (APP_API_URL . "/login.php")));
}

// =========================================================
// CORS GLOBAL (Hanya mengizinkan origin frontend resmi, bukan '*')
// =========================================================
if (PHP_SAPI !== 'cli' && !headers_sent()) {
    $req_origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed_raw = trim((string) (getenv('CORS_ALLOWED_ORIGINS') ?: APP_FRONTEND_URL));
    if ($allowed_raw === '' || $allowed_raw === '*') {
        $allowed_raw = APP_FRONTEND_URL;
    }
    $allowed_list = array_map('trim', explode(',', $allowed_raw));
    $allow_origin = '';
    if ($req_origin !== '') {
        foreach ($allowed_list as $item) {
            if ($item !== '' && $item !== '*' && strcasecmp($item, $req_origin) === 0) {
                $allow_origin = $req_origin;
                break;
            }
        }
    }
    if ($allow_origin !== '') {
        header("Access-Control-Allow-Origin: $allow_origin");
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }
    header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-HTTP-Method-Override, X-Requested-With');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

// =========================================================
// KONEKSI KE DATABASE MYSQL (Support Pterodactyl, Docker & Lokal)
// =========================================================

$database = getenv("DB_DATABASE") ?: "db_gajah_madu";
$db_port  = (int) (getenv("DB_PORT") ?: 3306);

// Cek apakah ekstensi mysqli sudah aktif di PHP
if (!function_exists("mysqli_connect")) {
    die(
        "<div style='font-family:sans-serif;max-width:650px;margin:40px auto;padding:20px;border:2px solid #e74c3c;border-radius:8px;background:#fdecea;color:#c0392b;'>"
        . "<h3>Ekstensi <code>mysqli</code> belum aktif di PHP!</h3>"
        . "<p>Jalankan perintah server PHP di terminal dengan menambahkan <b><code>-d extension=mysqli</code></b>:</p>"
        . "<pre style='background:#222;color:#fff;padding:12px;border-radius:6px;'>php -d extension=mysqli -S localhost:5000 be-php/server.php</pre>"
        . "<p><small>Atau dengan <code>-t be-php</code>:<br><code>php -d extension=mysqli -S localhost:5000 -t be-php</code></small></p>"
        . "</div>"
    );
}

// Matikan mode exception mysqli agar bisa dicek manual
mysqli_report(MYSQLI_REPORT_OFF);

// Daftar kandidat koneksi (otomatis mendeteksi Docker container / port 3306)
$kandidat_host = array_unique(array_filter([
    getenv("DB_HOST") ?: null,
    "127.0.0.1",
    "mysql",
    "db",
    "localhost"
]));

$kandidat_akun = [
    [getenv("DB_USERNAME") ?: "root", getenv("DB_PASSWORD") !== false ? getenv("DB_PASSWORD") : ""],
    ["root", "rootpass"],
    ["root", "ganti_ini"],
    ["root", "password"],
    ["root", "root"],
    ["sail", "password"]
];

$koneksi = false;

foreach ($kandidat_host as $h) {
    foreach ($kandidat_akun as $akun) {
        $u = $akun[0];
        $p = $akun[1];
        $c = @mysqli_connect($h, $u, $p, $database, $db_port);
        if ($c) {
            $koneksi = $c;
            break 2;
        }
        // Jika server MySQL konek tapi database belum di-import, buat otomatis
        $c_tanpa_db = @mysqli_connect($h, $u, $p, '', $db_port);
        if ($c_tanpa_db) {
            @mysqli_query($c_tanpa_db, "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci");
            mysqli_select_db($c_tanpa_db, $database);
            $koneksi = $c_tanpa_db;
            break 2;
        }
    }
}

if (!$koneksi) {
    $is_api_req = (strpos($_SERVER['REQUEST_URI'] ?? '', '/api') === 0)
        || (basename($_SERVER['SCRIPT_NAME'] ?? '') === 'api.php');
    $msg = "Koneksi ke database MySQL gagal. Pastikan container/service MySQL menyala dan konfigurasi .env benar. Detail: " . mysqli_connect_error();
    if ($is_api_req) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => $msg]);
        exit;
    }
    die($msg);
}

// Supaya huruf khusus (contoh: tanda derajat ° dan ★) tersimpan dengan benar
mysqli_set_charset($koneksi, "utf8mb4");

// Jika tabel users belum ada di database (misal container Docker baru), otomatis import database.sql
$cek_tabel_users = @mysqli_query($koneksi, "SHOW TABLES LIKE 'users'");
if ($cek_tabel_users && mysqli_num_rows($cek_tabel_users) === 0) {
    $kandidat_sql = [
        dirname(__DIR__) . "/docs/database.sql",
        dirname(__DIR__) . "/database.sql",
        __DIR__ . "/database.sql",
    ];
    foreach ($kandidat_sql as $sql_file) {
        if (is_file($sql_file)) {
            $isi_sql = file_get_contents($sql_file);
            if (@mysqli_multi_query($koneksi, $isi_sql)) {
                do {
                    if ($res = mysqli_store_result($koneksi)) {
                        mysqli_free_result($res);
                    }
                } while (mysqli_more_results($koneksi) && mysqli_next_result($koneksi));
            }
            break;
        }
    }
}

// Pastikan tabel login_gagal tersedia untuk rate limiting
@mysqli_query(
    $koneksi,
    "CREATE TABLE IF NOT EXISTS login_gagal (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(190) NOT NULL,
        ip VARCHAR(45) NOT NULL,
        waktu TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (email, waktu), INDEX (ip, waktu)
    )"
);

// Pastikan kolom katalog produk tersedia jika database lama belum dimigrasi
$cek_produk_col = @mysqli_query($koneksi, "SHOW COLUMNS FROM produk LIKE 'deskripsi'");
if ($cek_produk_col && mysqli_num_rows($cek_produk_col) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE produk
        ADD COLUMN grade VARCHAR(50) DEFAULT 'Grade A',
        ADD COLUMN brix VARCHAR(50) DEFAULT '16 - 18° Brix',
        ADD COLUMN kategori VARCHAR(50) DEFAULT 'premium',
        ADD COLUMN deskripsi TEXT NULL,
        ADD COLUMN gambar VARCHAR(255) NULL,
        ADD COLUMN berat_per_peti INT NOT NULL DEFAULT 10");
}

// Pastikan kolom Biteship tersedia pada tabel alamat & pesanan jika database lama belum dimigrasi
$cek_kp = @mysqli_query($koneksi, "SHOW COLUMNS FROM alamat LIKE 'kode_pos'");
if ($cek_kp && mysqli_num_rows($cek_kp) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE alamat ADD COLUMN kode_pos VARCHAR(5) NULL");
    @mysqli_query($koneksi, "UPDATE alamat SET kode_pos = '55581' WHERE kode_pos IS NULL");
}
$cek_bs = @mysqli_query($koneksi, "SHOW COLUMNS FROM pesanan LIKE 'biteship_order_id'");
if ($cek_bs && mysqli_num_rows($cek_bs) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE pesanan
        ADD COLUMN ongkir INT NOT NULL DEFAULT 0,
        ADD COLUMN alamat_id INT NULL,
        ADD COLUMN kurir_company VARCHAR(30) NULL,
        ADD COLUMN kurir_type VARCHAR(30) NULL,
        ADD COLUMN biteship_order_id VARCHAR(64) NULL,
        ADD COLUMN resi VARCHAR(64) NULL,
        ADD COLUMN status_biteship VARCHAR(30) NULL");
}
// Migrasi kolom antrean cetak struk printer thermal beda device (di perangkat Mitra)
$cek_cetak = @mysqli_query($koneksi, "SHOW COLUMNS FROM pesanan LIKE 'status_cetak_mitra'");
if ($cek_cetak && mysqli_num_rows($cek_cetak) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE pesanan
        ADD COLUMN status_cetak_mitra ENUM('antrean', 'tercetak') NOT NULL DEFAULT 'antrean',
        ADD COLUMN payload_struk MEDIUMTEXT NULL");
}
// Migrasi kolom pembayaran tunai & kembalian (COD / Ambil di Mitra)
$cek_tunai = @mysqli_query($koneksi, "SHOW COLUMNS FROM pesanan LIKE 'uang_tunai'");
if ($cek_tunai && mysqli_num_rows($cek_tunai) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE pesanan
        ADD COLUMN uang_tunai BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN uang_kembalian BIGINT NOT NULL DEFAULT 0");
}

// Migrasi integrasi WA Bot (WA-AKG): status 'gagal', id pesan WA & keterangan error
$cek_wa = @mysqli_query($koneksi, "SHOW COLUMNS FROM notifikasi_wa LIKE 'wa_message_id'");
if ($cek_wa && mysqli_num_rows($cek_wa) === 0) {
    @mysqli_query($koneksi, "ALTER TABLE notifikasi_wa
        MODIFY status_kirim ENUM('terkirim', 'pending', 'gagal') NOT NULL DEFAULT 'pending',
        ADD COLUMN wa_message_id VARCHAR(100) NULL,
        ADD COLUMN keterangan VARCHAR(255) NULL");
}
// Pesan/event yang masuk dari WA-AKG lewat webhook (be-php/wa-webhook.php)
@mysqli_query(
    $koneksi,
    "CREATE TABLE IF NOT EXISTS wa_pesan_masuk (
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
    )"
);
// VIEW read-only untuk sinkron stok ke bot AI WA-AKG (sumber data MySQL)
$cek_view = @mysqli_query($koneksi, "SHOW TABLES LIKE 'v_stok_wa'");
if ($cek_view && mysqli_num_rows($cek_view) === 0) {
    @mysqli_query($koneksi, "CREATE OR REPLACE VIEW v_stok_wa AS
        SELECT id,
               CONCAT(nama_varietas, ' (asal ', COALESCE(asal, '-'), '; grosir Rp ',
                      REPLACE(FORMAT(harga_grosir, 0), ',', '.'), '/kg min 20 kg; per peti Rp ',
                      REPLACE(FORMAT(harga_per_peti, 0), ',', '.'), ')') AS nama_produk,
               stok_kg      AS stok,
               harga_eceran AS harga
        FROM produk");
}

// Zona waktu Indonesia (WIB)
date_default_timezone_set("Asia/Jakarta");

// Google OAuth 2.0 Client ID resmi dari Google Cloud Platform (GCP)
if (!defined("GOOGLE_CLIENT_ID")) {
    define("GOOGLE_CLIENT_ID", "434847711072-oaljqs3mhbbnn801fvsfnp5deg1312s3.apps.googleusercontent.com");
}

// Mulai session untuk autentikasi login() & logout()
if (session_status() === PHP_SESSION_NONE) {
    $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => $is_https,
    ]);
    session_start();
}

function csrf_token(): string {
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}
function csrf_field(): string {
    return '<input type="hidden" name="csrf" value="' . htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
}
function csrf_cek(): void {
    $t = (string)($_POST['csrf'] ?? '');
    if (empty($_SESSION['csrf']) || $t === '' || !hash_equals($_SESSION['csrf'], $t)) {
        http_response_code(403);
        exit('Token tidak valid');
    }
}

// ===== PENJAGA AKSES PER FOLDER =====
$skrip = $_SERVER['SCRIPT_NAME'] ?? '';
if (preg_match('#/(admin|mitra|user)/#', $skrip, $m)) {
    $perluRole = $m[1];                       // admin | mitra | user
    $u = $_SESSION['user'] ?? null;
    if (!$u || empty($u['id_pengguna'])) {
        header('Location: /login.php');        // sesuaikan path login
        exit;
    }
    if (($u['role'] ?? '') !== $perluRole) {
        http_response_code(403);
        exit('Akses ditolak');
    }
}

// ===== PENJAGA CSRF OTOMATIS UNTUK REQUEST POST =====
$req_uri_path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
if (
    ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'
    && !preg_match('#/(api|midtrans-notif|biteship-notif|wa-webhook)\.php$#', $skrip)
    && !preg_match('#^/api(/|$)|/(api|midtrans-notif|biteship-notif|wa-webhook)\.php$#', $req_uri_path)
) {
    csrf_cek();
}

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header("Content-Security-Policy: frame-ancestors 'self'");
header_remove('X-Powered-By');

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
// Muat seluruh definisi Class sesuai Class Diagram
require_once __DIR__ . "/classes.php";
