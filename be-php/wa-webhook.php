<?php
// =========================================================
// wa-webhook.php — Penerima Webhook dari WA-AKG Business
// Daftarkan URL ini di Admin WA-AKG → Webhooks:
//   http://127.0.0.1:5000/wa-webhook.php
// Secret webhook HARUS sama dengan WA_AKG_WEBHOOK_SECRET di .env
//
// Event yang dicatat ke tabel wa_pesan_masuk:
//   message.received, message.sent, conversation.created,
//   conversation.status_changed, conversation.claimed,
//   conversation.resolved, stock.updated, ping
// =========================================================

require_once __DIR__ . "/koneksi.php";

header("Content-Type: application/json; charset=utf-8");

function wa_webhook_balas(int $kode, array $data): void
{
    http_response_code($kode);
    echo json_encode($data);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    wa_webhook_balas(405, ['error' => 'Method harus POST']);
}

$secret = wa_cfg()['secret'];
if ($secret === '') {
    wa_webhook_balas(503, ['error' => 'WA_AKG_WEBHOOK_SECRET belum diisi di .env']);
}

// 1. Verifikasi tanda tangan HMAC-SHA256 dari raw body
$raw       = (string) file_get_contents('php://input');
$signature = (string) ($_SERVER['HTTP_X_WA_AKG_SIGNATURE'] ?? '');
$signature = str_starts_with($signature, 'sha256=') ? substr($signature, 7) : $signature;
$expected  = hash_hmac('sha256', $raw, $secret);

if ($signature === '' || !hash_equals($expected, $signature)) {
    wa_webhook_balas(401, ['error' => 'Signature tidak valid']);
}

// 2. Parse payload
$payload = json_decode($raw, true);
if (!is_array($payload) || empty($payload['event'])) {
    wa_webhook_balas(400, ['error' => 'Payload tidak valid']);
}

$event    = (string) $payload['event'];
$event_id = (string) ($payload['id'] ?? ($_SERVER['HTTP_X_WA_AKG_DELIVERY'] ?? bin2hex(random_bytes(8))));
$data     = is_array($payload['data'] ?? null) ? $payload['data'] : [];
$customer = is_array($data['customer'] ?? null) ? $data['customer'] : [];
$message  = is_array($data['message'] ?? null) ? $data['message'] : [];

$conversation_id = isset($data['conversationId']) ? (string) $data['conversationId'] : null;
$no_wa           = isset($customer['waNumber']) ? (string) $customer['waNumber'] : null;
$nama            = isset($customer['displayName']) ? mb_substr((string) $customer['displayName'], 0, 150) : null;
$pengirim        = isset($message['sender']) ? (string) $message['sender'] : null;
$tipe            = isset($message['contentType']) ? (string) $message['contentType'] : null;
$isi             = isset($message['content']) ? (string) $message['content'] : null;

// Event non-pesan: simpan ringkasan status supaya tetap terbaca di halaman admin
if ($isi === null && isset($data['status'])) {
    $isi = 'Status: ' . ($data['previousStatus'] ?? '-') . ' → ' . $data['status']
         . (isset($data['reason']) ? ' (' . $data['reason'] . ')' : '');
}
if ($isi === null && $event === 'conversation.resolved') {
    $isi = 'Percakapan selesai' . (isset($data['rating']) ? ', rating ' . (int) $data['rating'] . '/5' : '')
         . (!empty($data['review']) ? ' — "' . $data['review'] . '"' : '');
}

// 3. Simpan (INSERT IGNORE = aman jika WA-AKG retry event yang sama)
try {
    $stmt = $koneksi->prepare(
        "INSERT IGNORE INTO wa_pesan_masuk
            (event_id, event, conversation_id, no_wa, nama, pengirim, tipe, isi_pesan, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param('sssssssss', $event_id, $event, $conversation_id, $no_wa, $nama, $pengirim, $tipe, $isi, $raw);
    $stmt->execute();
} catch (\Throwable $e) {
    error_log('[wa-webhook] Gagal simpan: ' . $e->getMessage());
    wa_webhook_balas(500, ['error' => 'Gagal menyimpan event']);
}

wa_webhook_balas(200, ['status' => 'received', 'event' => $event]);
