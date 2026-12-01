<?php
function biteship_req(string $method, string $path, ?array $body = null): array {
    $key = getenv('BITESHIP_API_KEY') ?: '';
    if ($key === '') return ['ok' => false, 'status' => 0, 'data' => ['error' => 'API key kosong']];
    $ch = curl_init('https://api.biteship.com' . $path);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        // dokumentasi: header authorization berisi API key langsung
        CURLOPT_HTTPHEADER     => ['authorization: ' . $key, 'content-type: application/json'],
    ]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    $res  = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['ok' => $code >= 200 && $code < 300, 'status' => $code, 'data' => json_decode((string)$res, true) ?: []];
}

// tarif: berat dalam GRAM, nilai barang dalam rupiah
function biteship_rates(string $kodePos, int $gram, int $nilai, string $kurir = 'jne,sicepat,jnt'): array {
    return biteship_req('POST', '/v1/rates/couriers', [
        'origin_postal_code'      => (int)(getenv('BITESHIP_ORIGIN_POSTAL') ?: 45216),
        'destination_postal_code' => (int)$kodePos,
        'couriers'                => $kurir,
        'items'                   => [['name' => 'Mangga Segar UGM', 'value' => max(10000, $nilai), 'weight' => max(1000, $gram), 'quantity' => 1]],
    ]);
}

function biteship_buat_order(mysqli $db, int $pesananId): bool {
    $q = $db->prepare("SELECT p.id, p.no_invoice, p.varietas, p.kurir_company, p.kurir_type, p.jumlah_kg, p.total_harga,
        p.alamat_tujuan, p.no_wa, p.biteship_order_id,
        a.nama_penerima, a.no_hp, a.alamat_lengkap, a.kode_pos,
        u.nama AS user_nama, u.email AS user_email
      FROM pesanan p
      LEFT JOIN alamat a ON a.id = p.alamat_id
      LEFT JOIN users u ON u.id = p.user_id
      WHERE p.id = ? LIMIT 1");
    $q->bind_param('i', $pesananId);
    $q->execute();
    $p = $q->get_result()->fetch_assoc();
    if (!$p || $p['biteship_order_id']) return false; // idempotent: jangan dobel

    $company = strtolower(trim((string)($p['kurir_company'] ?? '')));
    $type    = strtolower(trim((string)($p['kurir_type'] ?? '')));
    if ($company === '' || $type === '') {
        $company = 'jne';
        $type    = 'jtr';
    }

    $kodePos = (int)($p['kode_pos'] ?? 0);
    if ($kodePos < 10000 && preg_match('/\b(\d{5})\b/', (string)($p['alamat_tujuan'] ?? ''), $m)) {
        $kodePos = (int)$m[1];
    }
    if ($kodePos < 10000) {
        $kodePos = 12710; // default testing kode pos Jakarta Selatan
    }

    $namaPenerima   = $p['nama_penerima'] ?: ($p['user_nama'] ?: 'Pelanggan UGM Gajah Madu');
    $hpPenerima     = $p['no_hp'] ?: ($p['no_wa'] ?: '081333333333');
    $alamatPenerima = $p['alamat_lengkap'] ?: ($p['alamat_tujuan'] ?: 'Jl. Pasar Minggu Raya No. 45, Jakarta Selatan');
    $shipperName    = getenv('BITESHIP_SHIPPER_NAME') ?: 'PT UGM Gajah Madu Indonesia';
    $shipperPhone   = getenv('BITESHIP_SHIPPER_PHONE') ?: '081234567890';
    $originAddr     = getenv('BITESHIP_ORIGIN_ADDRESS') ?: 'Jl. Raya Cisantana Blok 04, Pasekan, Indramayu, Jawa Barat';
    $originPostal   = (int)(getenv('BITESHIP_ORIGIN_POSTAL') ?: 45216);

    $r = biteship_req('POST', '/v1/orders', [
        'shipper_contact_name'      => $shipperName,
        'shipper_contact_phone'     => $shipperPhone,
        'shipper_contact_email'     => 'admin@gajahmadu.id',
        'shipper_organization'      => $shipperName,
        'origin_contact_name'       => $shipperName,
        'origin_contact_phone'      => $shipperPhone,
        'origin_address'            => $originAddr,
        'origin_postal_code'        => $originPostal,
        'destination_contact_name'  => $namaPenerima,
        'destination_contact_phone' => $hpPenerima,
        'destination_contact_email' => $p['user_email'] ?: 'pelanggan@gajahmadu.id',
        'destination_address'       => $alamatPenerima,
        'destination_postal_code'   => $kodePos,
        'courier_company'           => $company,
        'courier_type'              => $type,
        'delivery_type'             => 'now',
        'items'                     => [[
            'name'        => $p['varietas'] ?: 'Mangga Segar UGM',
            'description' => 'Invoice ' . ($p['no_invoice'] ?: ('#' . $pesananId)),
            'value'       => max(10000, (int)$p['total_harga']),
            'quantity'    => 1,
            'weight'      => max(1000, (int)$p['jumlah_kg'] * 1000),
        ]],
    ]);
    if (!$r['ok']) {
        error_log('Biteship order gagal: ' . json_encode($r['data']));
        return false;
    }

    $oid    = (string)($r['data']['id'] ?? '');
    $resi   = (string)($r['data']['courier']['waybill_id'] ?? ('WYB-TEST-' . time()));
    $status = (string)($r['data']['status'] ?? 'confirmed');
    $u = $db->prepare("UPDATE pesanan SET kurir_company = ?, kurir_type = ?, biteship_order_id = ?, resi = ?, status_biteship = ? WHERE id = ? AND biteship_order_id IS NULL");
    $u->bind_param('sssssi', $company, $type, $oid, $resi, $status, $pesananId);
    $u->execute();
    return true;
}

/**
 * Simulasi perubahan status pengiriman Biteship (Mode Testing)
 * Status Biteship: confirmed -> allocated -> picking_up -> picked -> dropping_off -> delivered
 */
function biteship_simulasi_status(mysqli $db, int $pesananId, string $statusBaru): array {
    $daftarStatus = [
        'confirmed'    => ['label' => 'Pesanan Dikonfirmasi Kurir', 'status_pesanan' => 'Diproses'],
        'allocated'    => ['label' => 'Kurir Dialokasikan', 'status_pesanan' => 'Diproses'],
        'picking_up'   => ['label' => 'Kurir Menuju Gudang Indramayu', 'status_pesanan' => 'Diproses'],
        'picked'       => ['label' => 'Paket Mangga Telah Dijemput Kurir', 'status_pesanan' => 'Dikirim'],
        'dropping_off' => ['label' => 'Paket Dalam Perjalanan ke Tujuan', 'status_pesanan' => 'Dikirim'],
        'delivered'    => ['label' => 'Paket Telah Diterima Pembeli', 'status_pesanan' => 'Selesai'],
    ];
    if (!isset($daftarStatus[$statusBaru])) {
        return ['ok' => false, 'error' => 'Status simulasi Biteship tidak dikenal'];
    }

    $q = $db->prepare("SELECT * FROM pesanan WHERE id = ? LIMIT 1");
    $q->bind_param('i', $pesananId);
    $q->execute();
    $p = $q->get_result()->fetch_assoc();
    if (!$p) {
        return ['ok' => false, 'error' => 'Pesanan tidak ditemukan'];
    }

    // Jika belum punya resi / biteship_order_id, buat dulu ke Biteship Test API
    if (empty($p['biteship_order_id'])) {
        biteship_buat_order($db, $pesananId);
        $q->execute();
        $p = $q->get_result()->fetch_assoc();
    }

    $stPesanan = $daftarStatus[$statusBaru]['status_pesanan'];
    $resi      = $p['resi'] ?: ('WYB-SIM-' . $pesananId . '-' . substr((string)time(), -5));
    $oid       = $p['biteship_order_id'] ?: ('bs_sim_' . $pesananId);

    $up = $db->prepare("UPDATE pesanan SET biteship_order_id = ?, resi = ?, status_biteship = ?, status_pesanan = ?, status = ? WHERE id = ?");
    $up->bind_param('sssssi', $oid, $resi, $statusBaru, $stPesanan, $stPesanan, $pesananId);
    $up->execute();

    // Kirim notifikasi WA otomatis ke pembeli lewat BotWhatsAppAPI
    if (class_exists('BotWhatsAppAPI')) {
        $kurirLabel = strtoupper(trim(($p['kurir_company'] ?? 'JNE') . ' ' . ($p['kurir_type'] ?? 'JTR')));
        $waBot      = new BotWhatsAppAPI($db, 'NOTIFIKASI_PENGIRIMAN_BITESHIP');
        $pesanWa    = "Update Pengiriman Biteship (#{$p['no_invoice']}): {$daftarStatus[$statusBaru]['label']}. "
                    . "Kurir: {$kurirLabel} | No. Resi: {$resi} | Status: " . strtoupper($statusBaru) . ".";
        $waBot->kirimPesan($p['no_wa'] ?: '081333333333', $pesanWa, $pesananId);
    }

    return [
        'ok'              => true,
        'pesanan_id'      => $pesananId,
        'no_invoice'      => $p['no_invoice'],
        'biteship_order_id' => $oid,
        'resi'            => $resi,
        'status_biteship' => $statusBaru,
        'label_status'    => $daftarStatus[$statusBaru]['label'],
        'status_pesanan'  => $stPesanan,
    ];
}
