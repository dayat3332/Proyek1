<?php
include "../../koneksi.php";
require_once __DIR__ . '/../../midtrans.php';
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }

$uid = (int)$_SESSION['user']['id_pengguna'];
$idb = (int)($_POST['id_pembayaran'] ?? 0);

// hanya pembayaran milik mitra ini
$st = $koneksi->prepare("SELECT b.id, b.nominal, b.status_bayar, p.id AS pid
  FROM pembayaran b JOIN pesanan p ON p.id = b.pesanan_id
  WHERE b.id = ? AND p.user_id = ? LIMIT 1");
$st->bind_param('ii', $idb, $uid);
$st->execute();
$row = $st->get_result()->fetch_assoc();
if (!$row) { http_response_code(404); exit(json_encode(['error' => 'Data tidak ditemukan'])); }
if ($row['status_bayar'] === 'lunas') { http_response_code(409); exit(json_encode(['error' => 'Sudah lunas'])); }

// order_id harus unik per percobaan (Midtrans menolak order_id kembar)
$orderId = 'MID-' . $row['pid'] . '-' . time();
$up = $koneksi->prepare("UPDATE pembayaran SET order_id = ? WHERE id = ? AND status_bayar = 'belum_bayar'");
$up->bind_param('si', $orderId, $idb);
$up->execute();

$r = midtrans_snap_token($orderId, (int)$row['nominal'], [
    'first_name' => (string)($_SESSION['user']['nama'] ?? ''),
    'email'      => (string)($_SESSION['user']['email'] ?? ''),
]);
if (!$r) { http_response_code(502); exit(json_encode(['error' => 'Gagal membuat pembayaran'])); }
echo json_encode(['token' => $r['token']]);
