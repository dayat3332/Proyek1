<?php
function midtrans_cfg(): array {
    $prod = (getenv('MIDTRANS_ENV') ?: 'sandbox') === 'production';
    $host = $prod ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
    $sKey = getenv('MIDTRANS_SANDBOX_SERVER_KEY') ?: (getenv('MIDTRANS_SERVER_KEY') ?: '');
    if ($prod) {
        $sKey = getenv('MIDTRANS_SERVER_KEY') ?: $sKey;
    }
    return [
        'server_key' => $sKey,
        'client_key' => getenv('MIDTRANS_CLIENT_KEY') ?: '',
        'snap_js'    => $host . '/snap/snap.js',
        'snap_api'   => $host . '/snap/v1/transactions',
    ];
}

function midtrans_snap_token(string $orderId, int $gross, array $cust, array $items = []): ?array {
    $c = midtrans_cfg();
    if ($c['server_key'] === '') return null;

    $kandidat_keys = array_values(array_unique(array_filter([
        $c['server_key'],
        getenv('MIDTRANS_SANDBOX_SERVER_KEY') ?: '',
        getenv('MIDTRANS_SERVER_KEY') ?: '',
    ])));

    $payload = [
        'transaction_details' => [
            'order_id'     => $orderId,
            'gross_amount' => $gross,
        ],
        'customer_details' => $cust,
    ];
    if (!empty($items)) {
        $sumItems = 0;
        foreach ($items as $it) {
            $sumItems += ((int) ($it['price'] ?? 0)) * ((int) ($it['quantity'] ?? 1));
        }
        if ($sumItems === $gross) {
            $payload['item_details'] = $items;
        }
    }

    foreach ($kandidat_keys as $sKey) {
        $ch = curl_init($c['snap_api']);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 20,
            CURLOPT_HTTPHEADER     => [
                'Accept: application/json',
                'Content-Type: application/json',
                'Authorization: Basic ' . base64_encode($sKey . ':'), // auth: server key + ':'
            ],
            CURLOPT_POSTFIELDS     => json_encode($payload),
        ]);
        $res  = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $j = json_decode((string)$res, true);
        if ($code >= 200 && $code < 300 && !empty($j['token'])) {
            return $j;
        }
    }
    return null;
}
