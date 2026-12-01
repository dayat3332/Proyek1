<?php
// =========================================================
// wa-akg.php — Client PHP Native untuk WA-AKG Business
// WA-AKG berjalan TERPISAH (Node.js, port 4005/4040).
// File ini hanya "jembatan" HTTP (cURL) ke REST API v1-nya.
//
// Konfigurasi di PROYEK/.env:
//   WA_AKG_URL            = http://127.0.0.1:4005   (URL backend WA-AKG, tanpa /api)
//   WA_AKG_API_KEY        = akg_live_xxx            (buat di Admin WA-AKG → API Keys)
//   WA_AKG_WEBHOOK_SECRET = string acak min 16 char (sama dengan secret webhook di WA-AKG)
//   WA_AKG_DASHBOARD_URL  = http://localhost:4041   (dashboard CS/Admin WA-AKG)
//   WA_CS_NUMBER          = 6281234567890           (nomor WA yang di-scan ke WA-AKG)
// =========================================================

function wa_cfg(): array
{
    return [
        'url'           => rtrim(getenv('WA_AKG_URL') ?: '', '/'),
        'api_key'       => getenv('WA_AKG_API_KEY') ?: '',
        'secret'        => getenv('WA_AKG_WEBHOOK_SECRET') ?: '',
        'dashboard_url' => rtrim(getenv('WA_AKG_DASHBOARD_URL') ?: '', '/'),
        'cs_number'     => wa_normalisasi_nomor(getenv('WA_CS_NUMBER') ?: ''),
    ];
}

/** True jika URL + API key WA-AKG sudah diisi di .env */
function wa_aktif(): bool
{
    $c = wa_cfg();
    return $c['url'] !== '' && $c['api_key'] !== '';
}

/**
 * Ubah nomor lokal ke format internasional tanpa "+".
 * 0812-3456-7890 / +62 812 3456 7890 / 812... → 6281234567890
 */
function wa_normalisasi_nomor(string $no): string
{
    $no = preg_replace('/\D+/', '', $no) ?? '';
    if ($no === '') return '';
    if (str_starts_with($no, '0'))  return '62' . substr($no, 1);
    if (str_starts_with($no, '8'))  return '62' . $no;
    return $no;
}

/**
 * Request HTTP ke WA-AKG.
 * @return array{ok: bool, kode: int, data: array, error: string}
 */
function wa_request(string $method, string $path, ?array $body = null, int $timeout = 15): array
{
    $c = wa_cfg();
    if (!wa_aktif()) {
        return ['ok' => false, 'kode' => 0, 'data' => [], 'error' => 'WA-AKG belum dikonfigurasi (WA_AKG_URL / WA_AKG_API_KEY kosong)'];
    }
    if (!function_exists('curl_init')) {
        return ['ok' => false, 'kode' => 0, 'data' => [], 'error' => 'Ekstensi PHP cURL belum aktif'];
    }

    $ch = curl_init($c['url'] . '/api/v1' . $path);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,       // jangan bikin checkout lambat kalau WA-AKG mati
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_HTTPHEADER     => [
            'X-API-Key: ' . $c['api_key'],
            'Content-Type: application/json',
            'Accept: application/json',
        ],
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE));
    }

    $res  = curl_exec($ch);
    $kode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    if ($res === false) {
        return ['ok' => false, 'kode' => 0, 'data' => [], 'error' => 'Tidak bisa terhubung ke WA-AKG: ' . $err];
    }

    $data = json_decode((string) $res, true);
    $data = is_array($data) ? $data : [];
    $ok   = $kode >= 200 && $kode < 300;

    return [
        'ok'    => $ok,
        'kode'  => $kode,
        'data'  => $data,
        'error' => $ok ? '' : (string) ($data['details'] ?? $data['error'] ?? "HTTP $kode"),
    ];
}

/** Kirim pesan teks WhatsApp (POST /api/v1/messages/send) */
function wa_kirim_teks(string $no_wa, string $pesan): array
{
    $tujuan = wa_normalisasi_nomor($no_wa);
    if (strlen($tujuan) < 9) {
        return ['ok' => false, 'kode' => 0, 'data' => [], 'error' => 'Nomor WA tidak valid'];
    }
    return wa_request('POST', '/messages/send', [
        'to'          => $tujuan,
        'content'     => $pesan,
        'contentType' => 'text',
    ]);
}

/** Status koneksi WhatsApp (connected / connecting / disconnected) — butuh scope "admin" */
function wa_status_gateway(): array
{
    return wa_request('GET', '/gateway/status', null, 5);
}
