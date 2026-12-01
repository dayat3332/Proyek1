<?php
include __DIR__ . "/koneksi.php";

if (empty($_SESSION['user']['id_pengguna'])) {
    http_response_code(401);
    exit('Harus login');
}

$u        = $_SESSION['user'];
$id_mitra = (int) ($_GET['id'] ?? 0);

$stmt = $koneksi->prepare("SELECT id, user_id, foto_ktp FROM mitra WHERE id = ? LIMIT 1");
$stmt->bind_param('i', $id_mitra);
$stmt->execute();
$mitra = $stmt->get_result()->fetch_assoc();

if (!$mitra || empty($mitra['foto_ktp'])) {
    http_response_code(404);
    exit('File KTP tidak ditemukan');
}

// Hanya pemilik KTP atau admin yang boleh melihat
if (($u['role'] ?? '') !== 'admin' && (int) $mitra['user_id'] !== (int) $u['id_pengguna']) {
    http_response_code(403);
    exit('Akses ditolak');
}

$nama_file = basename($mitra['foto_ktp']);
$path_file = dirname(__DIR__) . '/storage/ktp/' . $nama_file;

if (!is_file($path_file)) {
    http_response_code(404);
    exit('File KTP tidak ditemukan di storage');
}

$mime = (new finfo(FILEINFO_MIME_TYPE))->file($path_file);
if (!in_array($mime, ['image/jpeg', 'image/png'], true)) {
    http_response_code(403);
    exit('Format file tidak diizinkan');
}

header('Content-Type: ' . $mime);
header('X-Content-Type-Options: nosniff');
header('Content-Length: ' . filesize($path_file));
readfile($path_file);
exit;
