<?php
require __DIR__ . '/koneksi.php';
require_once __DIR__ . '/biteship.php';
header('Content-Type: application/json');

$secret = getenv('BITESHIP_WEBHOOK_SECRET') ?: '';
if ($secret === '' || !hash_equals($secret, (string)($_GET['s'] ?? ''))) {
    http_response_code(403);
    exit(json_encode(['error' => 'Ditolak']));
}

$in  = json_decode(file_get_contents('php://input'), true) ?: [];
$oid = (string)($in['order_id'] ?? '');
if ($oid !== '') {
    // verifikasi: tanya langsung ke Biteship, jangan percaya isi webhook
    $r      = biteship_req('GET', '/v1/orders/' . rawurlencode($oid));
    $status = (string)($r['data']['status'] ?? '');
    if ($r['ok'] && $status !== '') {
        $u = $koneksi->prepare("UPDATE pesanan SET status_biteship = ? WHERE biteship_order_id = ?");
        $u->bind_param('ss', $status, $oid);
        $u->execute();
    }
}
echo json_encode(['ok' => true]); // selalu 200 supaya Biteship tidak mengulang terus
