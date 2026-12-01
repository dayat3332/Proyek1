<?php
require __DIR__ . '/koneksi.php';
require_once __DIR__ . '/biteship.php';
header('Content-Type: application/json');

$serverKey = getenv('MIDTRANS_SERVER_KEY') ?: '';
$in = json_decode(file_get_contents('php://input'), true) ?: [];

$orderId = (string)($in['order_id'] ?? '');
$code    = (string)($in['status_code'] ?? '');
$gross   = (string)($in['gross_amount'] ?? '');
$sig     = (string)($in['signature_key'] ?? '');
$status  = (string)($in['transaction_status'] ?? '');

$hitung = hash('sha512', $orderId . $code . $gross . $serverKey);
if ($serverKey === '' || !hash_equals($hitung, $sig)) {
    http_response_code(403);
    exit(json_encode(['error' => 'Signature tidak valid']));
}

$stmt = $koneksi->prepare("SELECT id, pesanan_id, order_id, token_transaksi, nominal FROM pembayaran WHERE order_id = ? LIMIT 1");
$stmt->bind_param('s', $orderId);
$stmt->execute();
$byr = $stmt->get_result()->fetch_assoc();
if (!$byr || (int)round((float)$gross) !== (int)$byr['nominal']) {
    http_response_code(400);
    exit(json_encode(['error' => 'Data tidak cocok']));
}

$fraud  = (string)($in['fraud_status'] ?? '');
$sukses = ($status === 'settlement') || ($status === 'capture' && $fraud === 'accept');
if ($sukses) {
    $id_byr = (int)$byr['id'];
    $u = $koneksi->prepare("UPDATE pembayaran SET status_bayar='lunas', tanggal_bayar=NOW() WHERE id=? AND status_bayar='belum_bayar'");
    $u->bind_param('i', $id_byr);
    $u->execute();
    if ($u->affected_rows > 0) {
        $pesanan_id = (int)$byr['pesanan_id'];

        // Update status pesanan menjadi 'Diproses'
        $up_pes = $koneksi->prepare("UPDATE pesanan SET status_pesanan = 'Diproses', status = 'Diproses' WHERE id = ?");
        $up_pes->bind_param('i', $pesanan_id);
        $up_pes->execute();

        // Buat order pengiriman otomatis ke Biteship (kegagalan Biteship tidak boleh menggagalkan webhook Midtrans)
        try {
            biteship_buat_order($koneksi, $pesanan_id);
        } catch (\Throwable $e) {
            error_log('Biteship exception: ' . $e->getMessage());
        }

        // Kirim notifikasi WA otomatis melalui BotWhatsAppAPI
        $stmt_p = $koneksi->prepare("SELECT * FROM pesanan WHERE id = ? LIMIT 1");
        $stmt_p->bind_param('i', $pesanan_id);
        $stmt_p->execute();
        $pesanan = $stmt_p->get_result()->fetch_assoc();

        if ($pesanan) {
            $waBot = new BotWhatsAppAPI($koneksi, "NOTIFIKASI_PEMBAYARAN_MIDTRANS_LUNAS");
            $pesan = "Pembayaran Midtrans BERHASIL (Order ID: {$byr['order_id']}, Token: {$byr['token_transaksi']}). "
                   . "Pesanan #{$pesanan['no_invoice']} ({$pesanan['jumlah_kg']} Kg {$pesanan['varietas']}) "
                   . "senilai Rp " . number_format((float)$byr['nominal'], 0, ',', '.') . " kini berstatus DIPROSES.";
            $waBot->kirimPesan($pesanan['no_wa'] ?: '081333333333', $pesan, $pesanan_id);
        }
    }
}
echo json_encode(['ok' => true]);
