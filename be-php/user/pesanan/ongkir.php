<?php
include "../../koneksi.php"; // role user + CSRF sudah dijaga
require_once __DIR__ . '/../../biteship.php';
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }

$uid = (int)$_SESSION['user']['id_pengguna'];
$aid = (int)($_POST['alamat_id'] ?? 0);
$kg  = (int)($_POST['jumlah_kg'] ?? 0);
if ($kg < 1 || $kg > 19) { http_response_code(400); exit(json_encode(['error' => 'Jumlah tidak valid'])); }

// alamat harus milik user ini (anti IDOR)
$st = $koneksi->prepare("SELECT kode_pos FROM alamat WHERE id = ? AND user_id = ? LIMIT 1");
$st->bind_param('ii', $aid, $uid);
$st->execute();
$a = $st->get_result()->fetch_assoc();
if (!$a || !$a['kode_pos']) { http_response_code(404); exit(json_encode(['error' => 'Alamat/kode pos tidak ada'])); }

$r = biteship_rates($a['kode_pos'], $kg * 1000, 38000 * $kg); // berat dihitung server
if (!$r['ok']) { http_response_code(502); exit(json_encode(['error' => 'Gagal ambil tarif'])); }

$out = [];
foreach (($r['data']['pricing'] ?? []) as $p) {
    $out[] = [
        'company' => $p['company'] ?? '',
        'type'    => $p['type'] ?? '',
        'nama'    => ($p['courier_name'] ?? '') . ' ' . ($p['courier_service_name'] ?? ''),
        'harga'   => (int)($p['price'] ?? 0),
        'durasi'  => $p['duration'] ?? '',
    ];
}
echo json_encode(['tarif' => $out]);
