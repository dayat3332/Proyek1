<?php
include "../../koneksi.php";

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('Metode tidak diizinkan'); }

$id  = (int) ($_POST['id'] ?? 0);
$uid = (int) $_SESSION['user']['id_pengguna'];

$stmt = $koneksi->prepare("SELECT id FROM pesanan WHERE id = ? AND user_id = ? LIMIT 1");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$pesanan = $stmt->get_result()->fetch_assoc();
if (!$pesanan) { http_response_code(404); exit('Data tidak ditemukan'); }

$del_b = $koneksi->prepare("DELETE FROM pembayaran WHERE pesanan_id = ?");
$del_b->bind_param('i', $id);
$del_b->execute();

$del_w = $koneksi->prepare("DELETE FROM notifikasi_wa WHERE pesanan_id = ?");
$del_w->bind_param('i', $id);
$del_w->execute();

$del_p = $koneksi->prepare("DELETE FROM pesanan WHERE id = ? AND user_id = ?");
$del_p->bind_param('ii', $id, $uid);

if ($del_p->execute()) {
    header("Location: index.php?pesan=hapus");
} else {
    header("Location: index.php?pesan=gagal");
}
exit;
