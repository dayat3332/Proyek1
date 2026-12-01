<?php
include "../../koneksi.php";

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('Metode tidak diizinkan'); }

$id  = (int)($_POST['id'] ?? 0);
$uid = (int)$_SESSION['user']['id_pengguna'];

$cek = $koneksi->prepare("SELECT id, produk_id, stok_kg FROM stok WHERE id = ? AND user_id = ? LIMIT 1");
$cek->bind_param('ii', $id, $uid);
$cek->execute();
$batch = $cek->get_result()->fetch_assoc();
$cek->close();

if (!$batch) {
    http_response_code(404);
    exit('Data tidak ditemukan');
}

$stmt = $koneksi->prepare("DELETE FROM stok WHERE id = ? AND user_id = ?");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
if ($stmt->affected_rows === 0) {
    http_response_code(404);
    exit('Data tidak ditemukan');
}
$stmt->close();

$produk_id = (int) ($batch['produk_id'] ?? 0);
$stok_kg   = (int) ($batch['stok_kg'] ?? 0);
if ($produk_id > 0 && $stok_kg > 0) {
    $up = $koneksi->prepare("UPDATE produk SET stok_kg = GREATEST(0, stok_kg - ?) WHERE id = ?");
    $up->bind_param('ii', $stok_kg, $produk_id);
    $up->execute();
    $up->close();
}

header("Location: index.php?pesan=hapus");
exit;
