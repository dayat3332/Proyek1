<?php
// =========================================================
// api.php — REST API Native PHP + MySQL (Penggabungan be & be-php)
// Melayani seluruh endpoint /api/* langsung dari Database MySQL
// menggunakan 11 Class OOP di classes.php (Tanpa Framework)
// =========================================================

header("Content-Type: application/json; charset=utf-8");

// Pastikan semua exception PHP/MySQL di API selalu mengembalikan JSON yang jelas
set_exception_handler(function (\Throwable $e) {
    if (!headers_sent()) {
        http_response_code(500);
        header("Content-Type: application/json; charset=utf-8");
    }
    echo json_encode(['error' => 'Server Error: ' . $e->getMessage()]);
    exit;
});

require_once __DIR__ . "/koneksi.php";

// Ambil method & path endpoint
$method = $_SERVER['REQUEST_METHOD'];
$path   = $_GET['endpoint'] ?? parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Normalisasi path agar mendukung '/api/dashboard' maupun 'api.php?endpoint=/dashboard'
$path = preg_replace('#^.*/api\.php#', '', $path);
$path = preg_replace('#^/api#', '', $path);
if ($path === '' || $path[0] !== '/') {
    $path = '/' . ltrim($path, '/');
}

// Baca body JSON (jika ada)
$raw_input = file_get_contents("php://input");
$body      = [];
if (!empty($raw_input)) {
    $decoded = json_decode($raw_input, true);
    if (is_array($decoded)) {
        $body = $decoded;
    }
}
if (empty($body) && !empty($_POST)) {
    $body = $_POST;
}

// Dukung method override untuk shared hosting / panel yang membatasi PUT/PATCH/DELETE
if ($method === 'POST') {
    $override = strtoupper((string) ($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'] ?? $body['_method'] ?? ''));
    if (in_array($override, ['PUT', 'PATCH', 'DELETE'], true)) {
        $method = $override;
    }
}

/**
 * Helper upload gambar produk ke storage/uploads/produk/
 */
function simpanGambarProduk(): ?string
{
    if (empty($_FILES['gambar']['tmp_name']) || !is_uploaded_file($_FILES['gambar']['tmp_name'])) {
        return null;
    }
    $tmp  = $_FILES['gambar']['tmp_name'];
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
    $ext_map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    if (!isset($ext_map[$mime])) {
        http_response_code(400);
        echo json_encode(['error' => 'Format gambar produk harus JPG, PNG, WEBP, atau GIF.']);
        exit;
    }
    $dir = dirname(__DIR__) . '/storage/uploads/produk';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    $filename = 'produk_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext_map[$mime];
    if (!move_uploaded_file($tmp, $dir . '/' . $filename)) {
        return null;
    }
    return '/storage/uploads/produk/' . $filename;
}

/**
 * Helper menyusun state Dashboard lengkap dari tabel-tabel MySQL
 */
function ambilStateMySQL($koneksi): array
{
    $ulasanObj = new UlasanProduk($koneksi);

    // 1. ProdukMangga (varieties) dengan data terjual real dari tabel pesanan
    $sold_map = [];
    $q_sold   = mysqli_query(
        $koneksi,
        "SELECT produk_id, COALESCE(SUM(jumlah_peti), 0) AS total_peti, COALESCE(SUM(jumlah_kg), 0) AS total_kg
         FROM pesanan
         WHERE status_pesanan != 'Dibatalkan' AND produk_id IS NOT NULL
         GROUP BY produk_id"
    );
    if ($q_sold) {
        while ($sr = mysqli_fetch_assoc($q_sold)) {
            $sold_map[(int) $sr['produk_id']] = [
                'peti' => (int) $sr['total_peti'],
                'kg'   => (int) $sr['total_kg'],
            ];
        }
    }

    $varieties = [];
    $q_prod    = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY id ASC");
    if ($q_prod) {
        while ($p = mysqli_fetch_assoc($q_prod)) {
            $id_num      = (int) $p['id'];
            $stat_rating = $ulasanObj->hitungRataRating($id_num, $p['nama_varietas']);
            $berat_peti  = max(1, (int) ($p['berat_per_peti'] ?? 10));
            $slug        = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $p['nama_varietas']), '-'));
            $varieties[] = [
                'id'            => 'produk-' . $id_num,
                'slug'          => $slug ?: ('produk-' . $id_num),
                'id_produk'     => $id_num,
                'name'          => $p['nama_varietas'],
                'varian_mangga' => $p['varian_mangga'] ?: $p['nama_varietas'],
                'stok_kg'       => (int) $p['stok_kg'],
                'stok_peti'     => (int) floor(((int) $p['stok_kg']) / $berat_peti),
                'berat_per_peti'=> $berat_peti,
                'harga_eceran'  => (float) $p['harga_eceran'],
                'harga_grosir'  => (float) $p['harga_grosir'],
                'pricePerCrate' => (int) $p['harga_per_peti'],
                'cratesSold'    => (int) ($sold_map[$id_num]['peti'] ?? 0),
                'kgSold'        => (int) ($sold_map[$id_num]['kg'] ?? 0),
                'origin'        => $p['asal'] ?: '-',
                'grade'         => $p['grade'] ?: 'Grade A',
                'brix'          => $p['brix'] ?: '16 - 18° Brix',
                'kategori'      => $p['kategori'] ?: 'premium',
                'deskripsi'     => $p['deskripsi'] ?: '',
                'gambar'        => $p['gambar'] ?: '',
                'rata_rating'   => $stat_rating['rata_rating'],
                'jumlah_ulasan' => $stat_rating['jumlah_ulasan']
            ];
        }
    }

    // 2. Users (recentUsers)
    $recentUsers = [];
    $q_users     = mysqli_query($koneksi, "SELECT * FROM users ORDER BY id DESC LIMIT 30");
    if ($q_users) {
        while ($u = mysqli_fetch_assoc($q_users)) {
            $role_fe = $u['role'] === 'mitra' ? 'mitra-grosir' : ($u['role'] === 'admin' ? 'admin' : 'pelanggan');
            $recentUsers[] = [
                'id'          => 'USR-' . $u['id'],
                'id_pengguna' => (int) $u['id'],
                'name'        => $u['nama'],
                'identifier'  => $u['email'] . (!empty($u['no_wa'] ?: $u['no_hp']) ? ' • ' . ($u['no_wa'] ?: $u['no_hp']) : ''),
                'email'       => $u['email'],
                'no_wa'       => $u['no_wa'] ?: $u['no_hp'],
                'role'        => $role_fe,
                'loginTime'   => $u['dibuat_pada'],
                'device'      => 'MySQL Native Session • ' . ($u['kota'] ?: 'Indonesia'),
                'status'      => $u['status'] === 'aktif' ? 'online' : 'offline'
            ];
        }
    }

    // 3. MitraGrosir (mitraList)
    $mitraList = [];
    $q_mitra   = mysqli_query($koneksi, "SELECT * FROM mitra ORDER BY id DESC");
    if ($q_mitra) {
        while ($m = mysqli_fetch_assoc($q_mitra)) {
            $st_raw = $m['status_verifikasi'] ?: $m['status'];
            $st_fe  = $st_raw === 'disetujui' ? 'verified' : ($st_raw === 'ditolak' ? 'rejected' : 'pending');
            $docs   = array_map('trim', explode(',', $m['dokumen'] ?: 'NIB, NPWP'));
            $mitraList[] = [
                'id'                => 'MTR-' . $m['id'],
                'id_mitra'          => (int) $m['id'],
                'company'           => $m['nama_usaha'],
                'pic'               => $m['pic'],
                'contact'           => trim($m['email'] . ' • ' . $m['no_hp'], ' •'),
                'city'              => $m['kota'],
                'quota'             => $m['kuota_mingguan'],
                'docs'              => $docs,
                'foto_ktp'          => $m['foto_ktp'],
                'batas_minimal'     => (int) ($m['batas_minimal'] ?: 20),
                'submittedAt'       => $m['dibuat_pada'],
                'status_verifikasi' => $st_raw,
                'status'            => $st_fe
            ];
        }
    }

    // 4. Pengiriman & Pesanan Terbaru (shipments + orders)
    $shipments  = [];
    $ordersList = [];
    $q_pes_all  = mysqli_query(
        $koneksi,
        "SELECT p.*, u.nama AS nama_pembeli, u.email AS email_pembeli,
                b.order_id AS midtrans_order_id, b.status_bayar, b.tanggal_bayar
         FROM pesanan p
         LEFT JOIN users u ON u.id = p.user_id
         LEFT JOIN pembayaran b ON b.pesanan_id = p.id
         ORDER BY p.id DESC
         LIMIT 50"
    );
    if ($q_pes_all) {
        while ($ps = mysqli_fetch_assoc($q_pes_all)) {
            $totGross   = (float) ($ps['total_bayar'] ?: $ps['total_harga'] ?: 0);
            $adminCut   = round($totGross * 0.10);
            $mitraNet   = $totGross - $adminCut;
            $kgVal      = (int) ($ps['jumlah_kg'] ?: (($ps['jumlah_peti'] ?? 1) * 10));
            $cratesVal  = max(1, (int) ($ps['jumlah_peti'] ?: ceil($kgVal / 10)));
            $stRaw      = strtolower((string) ($ps['status_pesanan'] ?: $ps['status'] ?: 'Diproses'));
            $stShip     = (strpos($stRaw, 'selesai') !== false || strpos($stRaw, 'tiba') !== false)
                ? 'delivered'
                : ((strpos($stRaw, 'kirim') !== false || !empty($ps['resi'])) ? 'transit' : 'packing');
            $isPickup   = (strtolower((string) ($ps['kurir_company'] ?? '')) === 'pickup');
            $kurirLabel = $isPickup
                ? 'Ambil di Lokasi Mitra (COD / Tanpa Resi)'
                : (!empty($ps['kurir_company'])
                    ? (strtoupper($ps['kurir_company']) . ' ' . strtoupper((string) ($ps['kurir_type'] ?? '')) . (!empty($ps['resi']) ? ' • Resi: ' . $ps['resi'] : ''))
                    : 'Truk Reefer Cold-Chain (12°C)');

            $ps['total_kotor']      = $totGross;
            $ps['potongan_admin']   = $adminCut;
            $ps['keuntungan_mitra'] = $mitraNet;
            $ordersList[]           = $ps;

            $shipments[] = [
                'id'               => $ps['no_invoice'] ?: ('INV-' . $ps['id']),
                'no_invoice'       => $ps['no_invoice'] ?: ('INV-' . $ps['id']),
                'db_id'            => (int) $ps['id'],
                'pesanan_id'       => (int) $ps['id'],
                'mitra'            => ($ps['nama_pembeli'] ?: 'Pelanggan UGM') . ' (' . strtoupper($ps['tipe_pesanan'] ?: 'eceran') . ')',
                'destination'      => $isPickup ? 'Ambil di Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273' : ($ps['alamat_tujuan'] ?: 'Indonesia'),
                'varietyName'      => $ps['varietas'] ?: 'Mangga Grade A',
                'crates'           => $cratesVal,
                'jumlah_kg'        => $kgVal,
                'fleet'            => $kurirLabel,
                'kurir_company'    => $ps['kurir_company'] ?? '',
                'is_pickup'        => $isPickup,
                'metode_bayar'     => $ps['metode_bayar'] ?? '',
                'no_wa'            => $ps['no_wa'] ?? '',
                'ongkir'           => (int) ($ps['ongkir'] ?? 0),
                'subtotal_produk'  => (float) ($ps['total_harga'] ?: $totGross),
                'uang_tunai'       => (int) ($ps['uang_tunai'] ?? 0),
                'uang_kembalian'   => (int) ($ps['uang_kembalian'] ?? 0),
                'resi'             => $isPickup ? '' : ($ps['resi'] ?? ''),
                'totalValue'       => $totGross,
                'potongan_admin'   => $adminCut,
                'keuntungan_mitra' => $mitraNet,
                'status_bayar'     => $ps['status_bayar'] ?: 'belum_bayar',
                'status'           => $stShip,
                'updatedAt'        => $ps['dibuat_pada'] ?: $ps['tanggal_pesanan']
            ];
        }
    }

    $q_ship = mysqli_query($koneksi, "SELECT * FROM pengiriman ORDER BY id DESC");
    if ($q_ship) {
        while ($s = mysqli_fetch_assoc($q_ship)) {
            $st_fe    = $s['status'] === 'tiba' ? 'delivered' : $s['status'];
            $totGross = (float) $s['total_nilai'];
            $shipments[] = [
                'id'               => $s['no_surat_jalan'],
                'no_invoice'       => 'INV-' . $s['no_surat_jalan'],
                'db_id'            => (int) $s['id'],
                'mitra'            => $s['nama_mitra'],
                'destination'      => $s['kota_tujuan'],
                'varietyName'      => $s['varietas'],
                'crates'           => (int) $s['jumlah_peti'],
                'jumlah_kg'        => ((int) $s['jumlah_peti']) * 10,
                'fleet'            => $s['armada'],
                'totalValue'       => $totGross,
                'potongan_admin'   => round($totGross * 0.10),
                'keuntungan_mitra' => round($totGross * 0.90),
                'status'           => $st_fe,
                'updatedAt'        => $s['dibuat_pada']
            ];
        }
    }

    // 5. Pembayaran & MidtransAPI
    $payments = [];
    $q_pay    = mysqli_query($koneksi, "SELECT * FROM pembayaran ORDER BY id DESC");
    if ($q_pay) {
        while ($b = mysqli_fetch_assoc($q_pay)) {
            $payments[] = $b;
        }
    }

    // 6. BotWhatsAppAPI Logs
    $whatsappLogs = [];
    $q_wa         = mysqli_query($koneksi, "SELECT * FROM notifikasi_wa ORDER BY id DESC");
    if ($q_wa) {
        while ($w = mysqli_fetch_assoc($q_wa)) {
            $whatsappLogs[] = $w;
        }
    }

    // 7. Rating & Ulasan Produk
    $reviews = [];
    $q_rev   = mysqli_query($koneksi, "SELECT * FROM ulasan ORDER BY id DESC");
    if ($q_rev) {
        while ($r = mysqli_fetch_assoc($q_rev)) {
            $reviews[] = $r;
        }
    }

    // 8. Auto-Ledger / Log Sistem (gabungan transaksi pesanan, registrasi user/mitra baru, & notifikasi WA dari MySQL)
    $autoLedger = [];
    foreach (array_slice($ordersList, 0, 20) as $ps) {
        $tot      = (float) ($ps['total_bayar'] ?: $ps['total_harga']);
        $pembeli  = $ps['nama_pembeli'] ?: 'Pelanggan UGM';
        $resiInfo = !empty($ps['resi']) ? " • Resi: {$ps['resi']}" : '';
        $autoLedger[] = [
            'id'          => 'AUTO-TRX-' . $ps['id'],
            'timestamp'   => $ps['dibuat_pada'],
            'category'    => 'penjualan',
            'description' => "Transaksi #{$ps['no_invoice']} — {$pembeli} ({$ps['jumlah_kg']} Kg {$ps['varietas']}){$resiInfo}",
            'amountText'  => '+ Rp ' . number_format($tot, 0, ',', '.'),
            'isPositive'  => true,
            'trigger'     => 'Checkout & MidtransAPI'
        ];
    }
    foreach (array_slice($recentUsers, 0, 10) as $ru) {
        $roleLabel = $ru['role'] === 'mitra-grosir' ? 'Mitra Grosir' : ($ru['role'] === 'admin' ? 'Admin' : 'Pelanggan');
        $autoLedger[] = [
            'id'          => 'AUTO-USR-' . $ru['id_pengguna'],
            'timestamp'   => $ru['loginTime'],
            'category'    => 'verifikasi',
            'description' => "Akun Terdaftar ({$roleLabel}): {$ru['name']} ({$ru['identifier']})",
            'amountText'  => 'TERDAFTAR',
            'isPositive'  => true,
            'trigger'     => 'Sistem Autentikasi & Register'
        ];
    }

    // 9. Agregasi Grafik Penjualan Real dari MySQL (6 Bulan Terakhir & 7 Hari Terakhir)
    $nama_bulan = [1=>'Jan',2=>'Feb',3=>'Mar',4=>'Apr',5=>'Mei',6=>'Jun',7=>'Jul',8=>'Agu',9=>'Sep',10=>'Okt',11=>'Nov',12=>'Des'];
    $monthly_map = [];
    for ($i = 5; $i >= 0; $i--) {
        $ts  = strtotime("-$i months");
        $key = date('Y-m', $ts);
        $monthly_map[$key] = [
            'label'   => $nama_bulan[(int) date('n', $ts)] . ' ' . date('y', $ts),
            'revenue' => 0,
            'crates'  => 0,
        ];
    }
    $q_mon = mysqli_query(
        $koneksi,
        "SELECT DATE_FORMAT(COALESCE(tanggal_pesanan, DATE(dibuat_pada)), '%Y-%m') AS ym,
                COALESCE(SUM(CASE WHEN total_bayar > 0 THEN total_bayar ELSE total_harga END), 0) AS rev,
                COALESCE(SUM(jumlah_peti), 0) AS crt
         FROM pesanan
         WHERE status_pesanan != 'Dibatalkan'
           AND COALESCE(tanggal_pesanan, DATE(dibuat_pada)) >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
         GROUP BY ym"
    );
    if ($q_mon) {
        while ($mr = mysqli_fetch_assoc($q_mon)) {
            if (isset($monthly_map[$mr['ym']])) {
                $monthly_map[$mr['ym']]['revenue'] = (float) $mr['rev'];
                $monthly_map[$mr['ym']]['crates']  = (int) $mr['crt'];
            }
        }
    }
    $monthlyHistory = array_values($monthly_map);

    $nama_hari  = ['Sun'=>'Min','Mon'=>'Sen','Tue'=>'Sel','Wed'=>'Rab','Thu'=>'Kam','Fri'=>'Jum','Sat'=>'Sab'];
    $weekly_map = [];
    for ($i = 6; $i >= 0; $i--) {
        $ts  = strtotime("-$i days");
        $key = date('Y-m-d', $ts);
        $weekly_map[$key] = [
            'label'   => $nama_hari[date('D', $ts)] ?? date('d/m', $ts),
            'revenue' => 0,
            'crates'  => 0,
        ];
    }
    $q_wk = mysqli_query(
        $koneksi,
        "SELECT COALESCE(tanggal_pesanan, DATE(dibuat_pada)) AS tgl,
                COALESCE(SUM(CASE WHEN total_bayar > 0 THEN total_bayar ELSE total_harga END), 0) AS rev,
                COALESCE(SUM(jumlah_peti), 0) AS crt
         FROM pesanan
         WHERE status_pesanan != 'Dibatalkan'
           AND COALESCE(tanggal_pesanan, DATE(dibuat_pada)) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY tgl"
    );
    if ($q_wk) {
        while ($wr = mysqli_fetch_assoc($q_wk)) {
            if (isset($weekly_map[$wr['tgl']])) {
                $weekly_map[$wr['tgl']]['revenue'] = (float) $wr['rev'];
                $weekly_map[$wr['tgl']]['crates']  = (int) $wr['crt'];
            }
        }
    }
    $weeklyHistory = array_values($weekly_map);

    return [
        'varieties'      => $varieties,
        'monthlyHistory' => $monthlyHistory,
        'weeklyHistory'  => $weeklyHistory,
        'recentUsers'    => $recentUsers,
        'mitraList'      => $mitraList,
        'shipments'      => $shipments,
        'orders'         => $ordersList,
        'payments'       => $payments,
        'whatsappLogs'   => $whatsappLogs,
        'reviews'        => $reviews,
        'autoLedger'     => $autoLedger
    ];
}

// =========================================================
// HELPER AUTENTIKASI & ROLE SESSION
// =========================================================
function wajibLogin(): array {
    if (empty($_SESSION['user']['id_pengguna'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Harus login']);
        exit;
    }
    return $_SESSION['user'];
}

function wajibRole(string ...$roles): array {
    $u = wajibLogin();
    if (!in_array($u['role'] ?? '', $roles, true)) {
        http_response_code(403);
        echo json_encode(['error' => 'Akses ditolak']);
        exit;
    }
    return $u;
}

function saringState(array $state, array $user): array {
    if (($user['role'] ?? '') === 'admin') return $state;
    foreach (['recentUsers','mitraList','shipments','payments',
              'whatsappLogs','autoLedger','monthlyHistory','weeklyHistory'] as $k) {
        unset($state[$k]);
    }
    if (!empty($state['reviews']) && is_array($state['reviews'])) {
        foreach ($state['reviews'] as &$rev) {
            unset($rev['user_id'], $rev['pesanan_id']);
        }
        unset($rev);
    }
    return $state;
}

// =========================================================
// ROUTING ENDPOINT API NATIVE PHP
// =========================================================

// 1. GET /dashboard
if ($method === 'GET' && $path === '/dashboard') {
    echo json_encode(ambilStateMySQL($koneksi));
    exit;
}

// 2. POST /auth/login (Pengguna::login)
if ($method === 'POST' && $path === '/auth/login') {
    $identifier = trim($body['identifier'] ?? $body['email'] ?? '');
    $password   = (string) ($body['password'] ?? '');

    if ($identifier === '' || $password === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Email dan password wajib diisi.']);
        exit;
    }

    $pengguna = new Pengguna($koneksi);
    $res      = $pengguna->login($identifier, $password);

    if (!$res['sukses']) {
        if (http_response_code() !== 429) {
            http_response_code(401);
        }
        echo json_encode(['error' => $res['pesan']]);
        exit;
    }

    $user_data = $res['user'];
    $state     = ambilStateMySQL($koneksi);
    echo json_encode([
        'success' => true,
        'isAdmin' => ($user_data['role'] === 'admin'),
        'user'    => $user_data,
        'state'   => saringState($state, $user_data)
    ]);
    exit;
}

// 3. POST /auth/google (Pengguna::loginGoogle — OAuth 2.0 Verifikasi Token, wajib sudah terdaftar)
if ($method === 'POST' && $path === '/auth/google') {
    $credential = (string) ($body['credential'] ?? $body['id_token'] ?? $body['access_token'] ?? '');
    if ($credential === '') {
        http_response_code(401);
        echo json_encode(['error' => 'Token Google wajib disertakan']);
        exit;
    }

    $pengguna = new Pengguna($koneksi);
    $res      = $pengguna->loginGoogle($credential, '', '', false);

    if (!empty($res['belum_terdaftar'])) {
        echo json_encode([
            'success'         => false,
            'belum_terdaftar' => true,
            'email'           => $res['email'] ?? '',
            'nama'            => $res['nama'] ?? '',
            'pesan'           => $res['pesan'] ?? 'Akun Google Anda belum terdaftar! Silakan daftar terlebih dahulu.'
        ]);
        exit;
    }

    if (!$res['sukses']) {
        http_response_code(401);
        echo json_encode(['error' => $res['pesan']]);
        exit;
    }

    $state = ambilStateMySQL($koneksi);
    echo json_encode([
        'success'          => true,
        'belum_terdaftar'  => false,
        'google_client_id' => GOOGLE_CLIENT_ID,
        'user'             => $res['user'],
        'state'            => saringState($state, $res['user'])
    ]);
    exit;
}

// 4. POST /auth/logout (Pengguna::logout)
if ($method === 'POST' && $path === '/auth/logout') {
    $pengguna = new Pengguna($koneksi);
    $pengguna->logout();
    echo json_encode(['success' => true]);
    exit;
}

// 4. POST /auth/register (Mendukung Register User Biasa & Register Mitra Grosir + Upload Foto KTP/NIB)
if ($method === 'POST' && $path === '/auth/register') {
    $nama        = trim((string) ($body['name'] ?? $body['nama'] ?? 'Pengguna Baru'));
    $identifier  = trim((string) ($body['email'] ?? $body['identifier'] ?? ''));
    $raw_role    = strtolower(trim((string) ($body['role'] ?? 'pelanggan')));
    $is_mitra    = ($raw_role === 'mitra' || $raw_role === 'mitra-grosir' || $raw_role === 'reseller');
    $role_db     = $is_mitra ? 'mitra' : 'user';
    $batas_maks  = $is_mitra ? 0 : 19;
    $batas_min   = $is_mitra ? 20 : 0;
    $pass_raw    = (string) ($body['password'] ?? '123456');
    if ($pass_raw === '') $pass_raw = '123456';
    $hash        = password_hash($pass_raw, PASSWORD_DEFAULT);

    $nama_usaha  = trim((string) ($body['company_name'] ?? $body['nama_usaha'] ?? ('Mitra ' . $nama)));
    $jenis_dok   = strtoupper(trim((string) ($body['doc_type'] ?? $body['jenis_dokumen'] ?? 'KTP')));
    $nomor_dok   = trim((string) ($body['doc_number'] ?? $body['nomor_dokumen'] ?? ''));
    $kota        = trim((string) ($body['city'] ?? $body['kota'] ?? 'Indonesia'));
    $no_wa       = trim((string) ($body['phone'] ?? $body['no_wa'] ?? ''));

    if ($nama === '' || $identifier === '' || $no_wa === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Nama lengkap, Email aktif, dan Nomor HP / WhatsApp wajib diisi.']);
        exit;
    }

    // Jika mendaftar sebagai Mitra Grosir, wajib validasi ketat foto KTP atau NIB (tolak jika bukan KTP/NIB)
    $nama_file_ktp = null;
    if ($is_mitra) {
        $jenis_dok_norm = ($jenis_dok === 'NIB') ? 'NIB' : 'KTP';
        $digits_dok     = preg_replace('/\D+/', '', $nomor_dok);
        if ($jenis_dok_norm === 'KTP' && strlen($digits_dok) !== 16) {
            http_response_code(400);
            echo json_encode(['error' => 'Nomor NIK KTP tidak sesuai! Wajib terdiri dari tepat 16 digit angka.']);
            exit;
        }
        if ($jenis_dok_norm === 'NIB' && strlen($digits_dok) !== 13) {
            http_response_code(400);
            echo json_encode(['error' => 'Nomor NIB tidak sesuai! Wajib terdiri dari tepat 13 digit angka.']);
            exit;
        }

        $dir_ktp = dirname(__DIR__) . '/storage/ktp';
        if (!is_dir($dir_ktp)) {
            @mkdir($dir_ktp, 0775, true);
        }

        $tmp_check = null;
        $mime_dok  = '';
        $ext_dok   = '';
        $is_temp_decoded = false;

        if (!empty($_FILES['foto_ktp_nib']['tmp_name']) && is_uploaded_file($_FILES['foto_ktp_nib']['tmp_name'])) {
            $tmp_check = $_FILES['foto_ktp_nib']['tmp_name'];
            $mime_dok  = (new finfo(FILEINFO_MIME_TYPE))->file($tmp_check);
            $ext_map   = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            if (!isset($ext_map[$mime_dok])) {
                http_response_code(400);
                echo json_encode(['error' => 'Foto tidak sesuai! File KTP/NIB harus berupa gambar JPG, PNG, atau WEBP.']);
                exit;
            }
            $ext_dok = $ext_map[$mime_dok];
        } elseif (!empty($body['foto_base64']) && preg_match('#^data:image/(jpeg|jpg|png|webp);base64,(.+)$#i', (string)$body['foto_base64'], $m)) {
            $ext_dok = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
            $mime_dok = $ext_dok === 'jpg' ? 'image/jpeg' : ('image/' . $ext_dok);
            $bin = base64_decode($m[2]);
            if ($bin !== false) {
                $tmp_check = tempnam(sys_get_temp_dir(), 'ktpnib_');
                file_put_contents($tmp_check, $bin);
                $is_temp_decoded = true;
            }
        }

        if (!$tmp_check || !is_file($tmp_check)) {
            http_response_code(400);
            echo json_encode(['error' => 'Pendaftaran Mitra Grosir wajib mengunggah foto KTP atau NIB.']);
            exit;
        }

        // 1. Cek ukuran file (15 KB - 5 MB) & dimensi gambar asli
        $fsize = @filesize($tmp_check) ?: 0;
        $img_info = @getimagesize($tmp_check);
        if ($fsize < 15360 || $fsize > 5 * 1024 * 1024 || !$img_info) {
            if ($is_temp_decoded) @unlink($tmp_check);
            http_response_code(400);
            echo json_encode(['error' => 'Foto tidak sesuai! Ukuran file KTP/NIB wajib 15 KB – 5 MB dan berupa gambar valid.']);
            exit;
        }
        $img_w = (int) ($img_info[0] ?? 0);
        $img_h = (int) ($img_info[1] ?? 0);
        if ($img_w < 400 || $img_h < 250) {
            if ($is_temp_decoded) @unlink($tmp_check);
            http_response_code(400);
            echo json_encode(['error' => 'Foto tidak sesuai! Resolusi terlalu kecil (' . $img_w . 'x' . $img_h . 'px). Unggah foto ' . $jenis_dok_norm . ' yang jelas.']);
            exit;
        }
        if ($jenis_dok_norm === 'KTP') {
            $ratio = $img_h > 0 ? ($img_w / $img_h) : 0;
            if ($ratio < 1.15 || $ratio > 2.20) {
                if ($is_temp_decoded) @unlink($tmp_check);
                http_response_code(400);
                echo json_encode(['error' => 'Foto tidak sesuai! Foto KTP harus berbentuk kartu horizontal (landscape), bukan foto biasa/portrait.']);
                exit;
            }
        }

        // 2. Verifikasi AI Vision (Gemini API jika GEMINI_API_KEY diisi di .env)
        $gemini_key = trim((string) (getenv('GEMINI_API_KEY') ?: ''));
        $verified_by_ai = false;
        if ($gemini_key !== '' && function_exists('curl_init')) {
            $b64_img = base64_encode((string) file_get_contents($tmp_check));
            $prompt_ai = "Periksa gambar ini dengan sangat ketat. Apakah gambar ini benar-benar foto dokumen {$jenis_dok_norm} resmi Indonesia (KTP elektronik Indonesia atau dokumen NIB/OSS Indonesia), BUKAN foto selfie, bukan foto pemandangan, bukan meme, bukan screenshot acak? Jawab HANYA dalam JSON valid tanpa markdown: {\"valid\": true/false, \"detected\": \"KTP|NIB|OTHER\", \"reason\": \"alasan singkat bahasa Indonesia\"}";
            $payload_ai = json_encode([
                'contents' => [[
                    'parts' => [
                        ['text' => $prompt_ai],
                        ['inline_data' => ['mime_type' => $mime_dok, 'data' => $b64_img]]
                    ]
                ]],
                'generationConfig' => ['temperature' => 0.0]
            ]);
            $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' . urlencode($gemini_key));
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $payload_ai,
                CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => 20,
            ]);
            $resp_ai = curl_exec($ch);
            $http_ai = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($http_ai === 200 && $resp_ai) {
                $j_ai = json_decode($resp_ai, true);
                $txt_ai = (string) ($j_ai['candidates'][0]['content']['parts'][0]['text'] ?? '');
                if (preg_match('/\{.*\}/s', $txt_ai, $jm)) {
                    $parsed_ai = json_decode($jm[0], true);
                    if (is_array($parsed_ai) && array_key_exists('valid', $parsed_ai)) {
                        $verified_by_ai = true;
                        $det_ai = strtoupper((string) ($parsed_ai['detected'] ?? 'OTHER'));
                        if (empty($parsed_ai['valid']) || ($det_ai !== $jenis_dok_norm)) {
                            if ($is_temp_decoded) @unlink($tmp_check);
                            $reason_ai = trim((string) ($parsed_ai['reason'] ?? 'Gambar bukan dokumen ' . $jenis_dok_norm . ' yang sah.'));
                            http_response_code(400);
                            echo json_encode(['error' => 'Foto tidak sesuai! ' . $reason_ai . ' Pendaftaran Mitra ditolak.']);
                            exit;
                        }
                    }
                }
            }
        }

        // 3. Verifikasi OCR Keyword Ketat (Server Tesseract jika tersedia, atau hasil OCR klien)
        if (!$verified_by_ai) {
            $ocr_raw = trim((string) ($body['ocr_text'] ?? ''));
            if (function_exists('shell_exec') && trim((string) @shell_exec('which tesseract 2>/dev/null')) !== '') {
                $srv_ocr = @shell_exec('tesseract ' . escapeshellarg($tmp_check) . ' stdout -l ind+eng 2>/dev/null');
                if (is_string($srv_ocr) && trim($srv_ocr) !== '') {
                    $ocr_raw = $srv_ocr;
                }
            }
            $ocr_upper = preg_replace('/\s+/', ' ', strtoupper($ocr_raw));
            $kw_list = ($jenis_dok_norm === 'NIB')
                ? ['NOMOR INDUK BERUSAHA', 'INDUK BERUSAHA', 'NIB', 'OSS', 'ONLINE SINGLE SUBMISSION', 'PEMERINTAH REPUBLIK INDONESIA', 'REPUBLIK INDONESIA', 'LEMBAGA OSS', 'PERIZINAN BERUSAHA', 'KBLI', 'NPWP', 'BKPM', 'INVESTASI', 'PELAKU USAHA', 'ALAMAT USAHA', 'RISIKO', 'IZIN USAHA', 'KEMENTERIAN', 'BADAN KOORDINASI']
                : ['PROVINSI', 'KABUPATEN', 'KOTA', 'NIK', 'NAMA', 'TEMPAT', 'LAHIR', 'JENIS KELAMIN', 'KELAMIN', 'ALAMAT', 'RT/RW', 'KEL/DESA', 'DESA', 'KECAMATAN', 'AGAMA', 'STATUS PERKAWINAN', 'PERKAWINAN', 'PEKERJAAN', 'KEWARGANEGARAAN', 'BERLAKU HINGGA', 'SEUMUR HIDUP', 'WNI', 'GOL. DARAH', 'DARAH'];
            $hits = 0;
            foreach ($kw_list as $kw) {
                if (strpos($ocr_upper, $kw) !== false) {
                    $hits++;
                }
            }
            $digits_in_ocr = preg_replace('/[^\d]+/', ' ', $ocr_upper);
            $has_id_digits = ($jenis_dok_norm === 'KTP')
                ? (bool) preg_match('/\b\d{16}\b/', $digits_in_ocr)
                : (bool) preg_match('/\b\d{13}\b/', $digits_in_ocr);

            if (!($hits >= 2 || ($has_id_digits && $hits >= 1))) {
                if ($is_temp_decoded) @unlink($tmp_check);
                http_response_code(400);
                echo json_encode(['error' => 'Foto tidak sesuai! Gambar yang diunggah tidak terdeteksi sebagai foto ' . $jenis_dok_norm . ' asli/valid. Pendaftaran Mitra ditolak.']);
                exit;
            }
        }

        // Lolos semua verifikasi -> simpan file KTP/NIB
        $nama_file_ktp = strtolower($jenis_dok_norm) . '_mitra_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext_dok;
        if ($is_temp_decoded) {
            rename($tmp_check, $dir_ktp . '/' . $nama_file_ktp);
        } else {
            move_uploaded_file($tmp_check, $dir_ktp . '/' . $nama_file_ktp);
        }
    }

    $nama_s  = mysqli_real_escape_string($koneksi, $nama);
    $ident_s = mysqli_real_escape_string($koneksi, $identifier);
    $wa_s    = mysqli_real_escape_string($koneksi, $no_wa);
    $kota_s  = mysqli_real_escape_string($koneksi, $kota);

    // Cek apakah email sudah ada
    $cek_u = mysqli_query($koneksi, "SELECT id FROM users WHERE email = '$ident_s' LIMIT 1");
    if ($cek_u && mysqli_num_rows($cek_u) > 0) {
        http_response_code(409);
        echo json_encode(['error' => "Akun dengan email/nomor $identifier sudah terdaftar. Silakan Login."]);
        exit;
    }

    mysqli_query(
        $koneksi,
        "INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal)
         VALUES ('$nama_s', '$ident_s', '$hash', '$wa_s', '$wa_s', '$kota_s', '$role_db', $batas_maks, $batas_min)"
    );
    $user_id = (int) mysqli_insert_id($koneksi);

    if ($is_mitra && $user_id > 0) {
        $usaha_s = mysqli_real_escape_string($koneksi, $nama_usaha ?: ('Mitra ' . $nama));
        $dok_lbl = mysqli_real_escape_string($koneksi, trim($jenis_dok . ($nomor_dok !== '' ? ' (' . $nomor_dok . ')' : '')));
        $ktp_s   = mysqli_real_escape_string($koneksi, (string) $nama_file_ktp);
        mysqli_query(
            $koneksi,
            "INSERT INTO mitra (user_id, nama_usaha, pic, email, no_hp, kota, kuota_mingguan, dokumen, foto_ktp, batas_minimal, status_verifikasi, status)
             VALUES ($user_id, '$usaha_s', '$nama_s', '$ident_s', '$wa_s', '$kota_s', '2,5 Ton / Minggu', '$dok_lbl', '$ktp_s', 20, 'pending', 'pending')"
        );
    }

    $user_reg = [
        'id'           => 'USR-' . $user_id,
        'id_pengguna'  => $user_id,
        'name'         => $nama,
        'nama'         => $nama,
        'email'        => $identifier,
        'identifier'   => $identifier,
        'no_wa'        => $no_wa,
        'kota'         => $kota,
        'role'         => $role_db,
        'foto_ktp'     => $nama_file_ktp,
        'foto_ktp_nib' => $nama_file_ktp,
    ];
    $_SESSION['user'] = $user_reg;

    $state = ambilStateMySQL($koneksi);
    echo json_encode([
        'ok'      => true,
        'success' => true,
        'user'    => $user_reg,
        'state'   => saringState($state, $user_reg)
    ]);
    exit;
}

// 5. POST /mitra (Pengajuan Mitra Baru)
if ($method === 'POST' && $path === '/mitra') {
    $u       = wajibLogin();
    $user_id = (int) $u['id_pengguna'];
    $company = mysqli_real_escape_string($koneksi, $body['company'] ?? 'Mitra Usaha Baru');
    $pic     = mysqli_real_escape_string($koneksi, $body['pic'] ?? ($u['nama'] ?? 'PIC Mitra'));
    $contact = mysqli_real_escape_string($koneksi, $body['contact'] ?? ($u['email'] ?? '-'));
    $city    = mysqli_real_escape_string($koneksi, $body['city'] ?? 'Indonesia');
    $quota   = mysqli_real_escape_string($koneksi, $body['quota'] ?? '2,5 Ton / Minggu');
    $docs    = is_array($body['docs'] ?? null) ? implode(', ', $body['docs']) : 'NIB, NPWP, SIUP';
    $docs_s  = mysqli_real_escape_string($koneksi, $docs);

    mysqli_query(
        $koneksi,
        "INSERT INTO mitra (user_id, nama_usaha, pic, email, no_hp, kota, kuota_mingguan, dokumen, batas_minimal, status_verifikasi, status)
         VALUES ($user_id, '$company', '$pic', '$contact', '$contact', '$city', '$quota', '$docs_s', 20, 'pending', 'pending')"
    );

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode(['state' => saringState($state, $u)]);
    exit;
}

// 6. PATCH / POST /mitra/status (Admin::verifikasiMitra)
if (($method === 'PATCH' || $method === 'POST') && $path === '/mitra/status') {
    $u      = wajibRole('admin');
    $raw_id = (string) ($body['id'] ?? $body['id_mitra'] ?? '0');
    $id_num = (int) preg_replace('/[^0-9]/', '', $raw_id);
    $status = $body['status'] ?? 'verified';
    $st_db  = ($status === 'verified' || $status === 'disetujui') ? 'disetujui' : (($status === 'rejected' || $status === 'ditolak') ? 'ditolak' : 'pending');

    $admin = new Admin($koneksi);
    $admin->verifikasiMitra($id_num, $st_db);

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['state' => saringState($state, $u)]);
    exit;
}

// 7. POST /orders/eceran (PelangganUmum::pesanEceran — maks 19 Kg)
if ($method === 'POST' && $path === '/orders/eceran') {
    $u         = wajibRole('user', 'admin');
    $user_id   = (int) $u['id_pengguna'];
    $jumlah_kg = (int) ($body['jumlah_kg'] ?? 5);

    if ($jumlah_kg < 1 || $jumlah_kg > 19) {
        http_response_code(400);
        echo json_encode(['error' => 'Pesanan eceran wajib 1 s/d 19 Kg (maksimal 19 Kg).']);
        exit;
    }

    $pelanggan = new PelangganUmum($koneksi);
    $res = $pelanggan->pesanEceran(
        (int) ($body['produk_id'] ?? $body['id_produk'] ?? 1),
        $jumlah_kg,
        (string) ($body['alamat_tujuan'] ?? $body['destination'] ?? 'Yogyakarta'),
        (string) ($body['metode_bayar'] ?? 'Midtrans Snap (QRIS)'),
        (string) ($body['no_wa'] ?? ($u['no_wa'] ?? '081333333333')),
        $user_id
    );

    if (!$res['sukses']) {
        http_response_code(400);
        echo json_encode(['error' => $res['pesan']]);
        exit;
    }

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode(array_merge($res, ['state' => saringState($state, $u)]));
    exit;
}

// 8. POST /orders/grosir atau /orders (MitraGrosir::pesanGrosir — min 20 Kg)
if ($method === 'POST' && ($path === '/orders/grosir' || $path === '/orders')) {
    $u       = wajibRole('mitra', 'admin');
    $user_id = (int) $u['id_pengguna'];
    $var_raw = (string) ($body['varietyId'] ?? '');
    $var_num = (int) preg_replace('/[^0-9]/', '', $var_raw);
    $prod_id = (int) ($body['produk_id'] ?? $body['id_produk'] ?? ($var_num > 0 ? $var_num : 0));
    if ($prod_id <= 0) {
        $qfp = mysqli_query($koneksi, "SELECT id FROM produk ORDER BY id ASC LIMIT 1");
        $rfp = $qfp ? mysqli_fetch_assoc($qfp) : null;
        $prod_id = (int) ($rfp['id'] ?? 0);
    }
    if ($prod_id <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Belum ada produk di database. Tambahkan produk terlebih dahulu.']);
        exit;
    }
    $jml_kg  = (int) ($body['jumlah_kg'] ?? ((int) ($body['crates'] ?? 10) * 10));

    if ($jml_kg < 20) {
        http_response_code(400);
        echo json_encode(['error' => 'Pesanan grosir wajib minimal 20 Kg.']);
        exit;
    }

    $tujuan  = (string) ($body['alamat_tujuan'] ?? $body['destination'] ?? 'Jakarta');
    $mitra_n = mysqli_real_escape_string($koneksi, $body['mitra'] ?? ($u['nama'] ?? 'Mitra Grosir B2B'));
    $fleet   = mysqli_real_escape_string($koneksi, $body['fleet'] ?? 'Truk Reefer Cold-Chain (12°C)');

    $mitra = new MitraGrosir($koneksi);
    $res   = $mitra->pesanGrosir(
        $prod_id,
        $jml_kg,
        $tujuan,
        'Midtrans Snap (VA BCA)',
        (string) ($body['no_wa'] ?? ($u['no_wa'] ?? '081222222222')),
        $user_id
    );

    if (!$res['sukses']) {
        http_response_code(400);
        echo json_encode(['error' => $res['pesan']]);
        exit;
    }

    // Catat juga ke tabel pengiriman (Surat Jalan)
    $peti      = (int) ceil($jml_kg / 10);
    $tot_nilai = (int) round($res['total_harga']);
    $sj_code   = "SJ-UGM-" . date("ymdHis");
    $tujuan_s  = mysqli_real_escape_string($koneksi, $tujuan);
    $qp        = mysqli_query($koneksi, "SELECT nama_varietas FROM produk WHERE id = $prod_id");
    $pr        = $qp ? mysqli_fetch_assoc($qp) : null;
    $var_s     = mysqli_real_escape_string($koneksi, $pr['nama_varietas'] ?? 'Mangga Gedong Gincu Super Grade A');

    mysqli_query(
        $koneksi,
        "INSERT INTO pengiriman (no_surat_jalan, nama_mitra, kota_tujuan, varietas, jumlah_peti, armada, total_nilai, status)
         VALUES ('$sj_code', '$mitra_n', '$tujuan_s', '$var_s', $peti, '$fleet', $tot_nilai, 'transit')"
    );

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode(array_merge($res, ['state' => saringState($state, $u)]));
    exit;
}

// 9. PATCH / POST /shipments/advance (Mendukung tabel pengiriman DAN tabel pesanan)
if (($method === 'PATCH' || $method === 'POST') && $path === '/shipments/advance') {
    $u  = wajibRole('admin');
    $sj = mysqli_real_escape_string($koneksi, (string) ($body['id'] ?? ''));
    $q  = mysqli_query($koneksi, "SELECT * FROM pengiriman WHERE no_surat_jalan = '$sj' LIMIT 1");
    $s  = $q ? mysqli_fetch_assoc($q) : null;
    if ($s) {
        $next = $s['status'] === 'packing' ? 'transit' : 'tiba';
        mysqli_query($koneksi, "UPDATE pengiriman SET status = '$next' WHERE id = " . (int) $s['id']);
    } else {
        $qp = mysqli_query($koneksi, "SELECT id, status_pesanan, status FROM pesanan WHERE no_invoice = '$sj' LIMIT 1");
        $ps = $qp ? mysqli_fetch_assoc($qp) : null;
        if ($ps) {
            $cur = strtolower((string) ($ps['status_pesanan'] ?: $ps['status']));
            $next_p = (strpos($cur, 'kirim') !== false) ? 'Selesai' : 'Dikirim';
            $next_b = ($next_p === 'Selesai') ? 'delivered' : 'dropping_off';
            mysqli_query($koneksi, "UPDATE pesanan SET status_pesanan = '$next_p', status = '$next_p', status_biteship = '$next_b' WHERE id = " . (int) $ps['id']);
        }
    }
    $state = ambilStateMySQL($koneksi);
    echo json_encode(['state' => saringState($state, $u)]);
    exit;
}

// 10. GET /pricing (Dashboard Harga User vs Mitra + Rating)
if ($method === 'GET' && $path === '/pricing') {
    $state = saringState(ambilStateMySQL($koneksi), []);
    echo json_encode([
        'varieties' => $state['varieties'],
        'reviews'   => $state['reviews']
    ]);
    exit;
}

// 11. GET /reviews & POST /reviews (UlasanProduk — Fitur Rating Bintang 1-5 & Ulasan)
// PENJAGA PESANAN
if (in_array($path, ['/orders/history', '/orders/complete', '/orders/sync', '/orders/cod'], true)
    || ($path === '/reviews' && $method === 'POST')) {
    $u = $_SESSION['user'] ?? null;
    if (empty($u['id_pengguna'])) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Silakan login']);
        exit;
    }
    if ($path === '/orders/complete' && ($u['role'] ?? '') !== 'admin') {
        $pid = (int) ($body['pesanan_id'] ?? 0);
        $uid = (int) $u['id_pengguna'];
        $q = mysqli_query($koneksi, "SELECT id FROM pesanan WHERE id = $pid AND user_id = $uid");
        if (!$q || mysqli_num_rows($q) === 0) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'error' => 'Bukan pesanan Anda']);
            exit;
        }
    }
}

if ($method === 'GET' && $path === '/reviews') {
    $state = ambilStateMySQL($koneksi);
    $revs  = array_map(function ($r) {
        $r['user_nama'] = $r['nama_pengulas'] ?? 'Pelanggan UGM';
        $r['user_role'] = (stripos((string)($r['role_pengulas'] ?? ''), 'mitra') !== false) ? 'mitra' : 'user';
        return $r;
    }, $state['reviews'] ?? []);
    echo json_encode([
        'ok'        => true,
        'varieties' => $state['varieties'],
        'reviews'   => $revs,
    ]);
    exit;
}

if ($method === 'POST' && $path === '/reviews') {
    $u_sess        = $_SESSION['user'] ?? [];
    $user_id       = (int) ($u_sess['id_pengguna'] ?? 0);
    $pesanan_id    = (int) ($body['pesanan_id'] ?? 0);
    $produk_id     = (int) ($body['produk_id'] ?? 1);
    $rating        = max(1, min(5, (int) ($body['rating'] ?? 5)));
    $komentar      = trim((string) ($body['komentar'] ?? ''));
    $nama_pengulas = trim((string) ($body['nama_pengulas'] ?? ($u_sess['nama'] ?? 'Pelanggan UGM')));
    $role_raw      = (string) ($body['role_pengulas'] ?? ($u_sess['role'] ?? 'user'));
    $role_pengulas = ($role_raw === 'mitra' || $role_raw === 'Mitra Grosir') ? 'Mitra Grosir' : 'Pelanggan Umum';

    if ($user_id <= 0 && !empty($body['email'])) {
        $em_s = mysqli_real_escape_string($koneksi, (string) $body['email']);
        $qu   = mysqli_query($koneksi, "SELECT id, nama, role FROM users WHERE email = '$em_s' LIMIT 1");
        if ($qu && ($ru = mysqli_fetch_assoc($qu))) {
            $user_id       = (int) $ru['id'];
            $nama_pengulas = $ru['nama'] ?: $nama_pengulas;
            $role_pengulas = ($ru['role'] === 'mitra') ? 'Mitra Grosir' : 'Pelanggan Umum';
        }
    }

    if ($komentar === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Komentar ulasan tidak boleh kosong.']);
        exit;
    }

    // Jika pesanan_id disertakan, pastikan pesanan berstatus 'Selesai' lalu gunakan UlasanProduk::tambahUlasan
    if ($pesanan_id > 0) {
        // Otomatis tandai pesanan Selesai jika pembeli langsung memberi rating dari modal riwayat
        $koneksi->query("UPDATE pesanan SET status_pesanan = 'Selesai', status = 'Selesai' WHERE id = $pesanan_id");
        $ulasan = new UlasanProduk($koneksi);
        $res    = $ulasan->tambahUlasan($pesanan_id, $rating, $komentar, $nama_pengulas, $role_pengulas);
        if (!$res['sukses']) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => $res['pesan']]);
            exit;
        }
        $state = ambilStateMySQL($koneksi);
        http_response_code(201);
        echo json_encode(array_merge($res, ['ok' => true, 'state' => $state, 'reviews' => $state['reviews']]));
        exit;
    }

    // Jika ulasan dikirim langsung dari halaman detail produk / dashboard (tanpa pesanan_id DB spesifik)
    $qp   = mysqli_query($koneksi, "SELECT id, nama_varietas FROM produk WHERE id = $produk_id LIMIT 1");
    $prod = ($qp && mysqli_num_rows($qp) > 0) ? mysqli_fetch_assoc($qp) : ['id' => 1, 'nama_varietas' => 'Mangga Gedong Gincu Super Grade A'];
    $var_input  = trim((string) ($body['varietas'] ?? ''));
    $varietas_s = mysqli_real_escape_string($koneksi, $var_input !== '' ? $var_input : $prod['nama_varietas']);
    $nama_s     = mysqli_real_escape_string($koneksi, $nama_pengulas);
    $role_s     = mysqli_real_escape_string($koneksi, $role_pengulas);
    $kom_s      = mysqli_real_escape_string($koneksi, $komentar);
    $uid_val    = $user_id > 0 ? $user_id : 'NULL';
    $tgl_now    = date('Y-m-d');

    mysqli_query(
        $koneksi,
        "INSERT INTO ulasan (pesanan_id, produk_id, user_id, nama_pengulas, role_pengulas, varietas, rating, komentar, tanggal_ulasan)
         VALUES (0, {$prod['id']}, $uid_val, '$nama_s', '$role_s', '$varietas_s', $rating, '$kom_s', '$tgl_now')"
    );

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode([
        'ok'      => true,
        'sukses'  => true,
        'pesan'   => 'Terima kasih! Rating ' . $rating . ' bintang & ulasan Anda berhasil disimpan.',
        'reviews' => $state['reviews'],
        'state'   => $state,
    ]);
    exit;
}

// 11b. GET /orders/history & POST /orders/complete (Fitur Riwayat Pesanan & Tandai Selesai untuk Ulasan)
if ($method === 'GET' && $path === '/orders/history') {
    $u_sess = $_SESSION['user'] ?? [];
    $uid    = (int) ($u_sess['id_pengguna'] ?? 0);
    $email  = mysqli_real_escape_string($koneksi, (string) ($_GET['email'] ?? ($u_sess['email'] ?? '')));

    $where = "1=1";
    if ($uid > 0 && ($u_sess['role'] ?? '') !== 'admin') {
        $where = "p.user_id = $uid";
    } elseif ($email !== '') {
        $q_u = mysqli_query($koneksi, "SELECT id, role FROM users WHERE email = '$email' LIMIT 1");
        if ($q_u && ($ru = mysqli_fetch_assoc($q_u))) {
            if ($ru['role'] !== 'admin') {
                $where = "p.user_id = " . (int) $ru['id'];
            }
        }
    }

    $q = mysqli_query(
        $koneksi,
        "SELECT p.*,
                b.id AS pembayaran_id, b.order_id, b.token_transaksi, b.status_bayar, b.tanggal_bayar,
                u.id AS ulasan_id, u.rating, u.komentar
         FROM pesanan p
         LEFT JOIN pembayaran b ON b.pesanan_id = p.id
         LEFT JOIN ulasan u ON u.pesanan_id = p.id
         WHERE $where
         ORDER BY p.id DESC
         LIMIT 50"
    );
    $orders = [];
    if ($q) {
        while ($row = mysqli_fetch_assoc($q)) {
            $row['kode_pesanan']    = $row['no_invoice'] ?? ('INV-' . $row['id']);
            $row['created_at']      = $row['dibuat_pada'] ?? $row['tanggal_pesanan'] ?? '';
            $row['ekspedisi_nama']  = !empty($row['kurir_company']) ? (strtoupper($row['kurir_company']) . ' ' . strtoupper((string)($row['kurir_type'] ?? ''))) : 'Armada Cold-Chain UGM';
            $row['resi_pengiriman'] = $row['resi'] ?? '';
            $row['alamat_kirim']    = $row['alamat_tujuan'] ?? '';
            $row['sudah_diulas']    = !empty($row['ulasan_id']) ? 1 : 0;
            $row['rating_ulasan']   = $row['rating'] ?? null;
            $row['komentar_ulasan'] = $row['komentar'] ?? '';
            if (strtolower((string)($row['status_bayar'] ?? '')) === 'lunas') {
                $row['status_bayar'] = 'Lunas';
            }
            $orders[] = $row;
        }
    }
    echo json_encode(['ok' => true, 'orders' => $orders]);
    exit;
}

if ($method === 'POST' && $path === '/orders/complete') {
    $pesanan_id = (int) ($body['pesanan_id'] ?? 0);
    if ($pesanan_id <= 0) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'ID pesanan tidak valid']);
        exit;
    }
    $koneksi->query("UPDATE pesanan SET status_pesanan = 'Selesai', status = 'Selesai', status_biteship = 'delivered' WHERE id = $pesanan_id");
    echo json_encode(['ok' => true, 'pesanan_id' => $pesanan_id, 'status_pesanan' => 'Selesai']);
    exit;
}

// 11b. POST /orders/sync (Sinkronisasi Pesanan Baru dari Dashboard User & Kontrak PO dari Dashboard Mitra ke Database Utama & Admin)
if ($method === 'POST' && $path === '/orders/sync') {
    // SYNC KHUSUS ADMIN
    if (($_SESSION['user']['role'] ?? '') !== 'admin') {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Akses ditolak']);
        exit;
    }
    $u_sess   = $_SESSION['user'] ?? [];
    $user_id  = (int) ($u_sess['id_pengguna'] ?? ($body['user_id'] ?? 0));
    $email_in = mysqli_real_escape_string($koneksi, trim((string) ($body['email'] ?? ($u_sess['email'] ?? ''))));
    if ($user_id <= 0 && $email_in !== '') {
        $qu = mysqli_query($koneksi, "SELECT id FROM users WHERE email = '$email_in' LIMIT 1");
        if ($qu && ($ru = mysqli_fetch_assoc($qu))) {
            $user_id = (int) $ru['id'];
        }
    }
    $uid_sql = $user_id > 0 ? (string) $user_id : 'NULL';
    $prod_id_sync = (int) ($body['produk_id'] ?? 0);
    if ($prod_id_sync <= 0 && !empty($body['varietas'])) {
        $var_find = mysqli_real_escape_string($koneksi, trim((string) $body['varietas']));
        $qpf = mysqli_query($koneksi, "SELECT id FROM produk WHERE nama_varietas = '$var_find' LIMIT 1");
        if ($qpf && ($rpf = mysqli_fetch_assoc($qpf))) {
            $prod_id_sync = (int) $rpf['id'];
        }
    }
    $prod_sql = $prod_id_sync > 0 ? (string) $prod_id_sync : 'NULL';

    $no_inv   = mysqli_real_escape_string($koneksi, trim((string) ($body['no_invoice'] ?? ('INV-UGM-' . date('Ym') . '-' . rand(10000, 99999)))));
    $varietas = mysqli_real_escape_string($koneksi, trim((string) ($body['varietas'] ?? 'Mangga Gedong Gincu Super Grade A')));
    $peti     = max(1, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? 1));
    $kg       = max(1, (int) ($body['jumlah_kg'] ?? ($peti * 10)));
    $role_eff = (string) ($u_sess['role'] ?? ($body['role'] ?? 'user'));
    if ($role_eff === 'user' && $kg > 19) {
        http_response_code(400);
        echo json_encode(['error' => 'Pesanan melebihi batas maksimal 19 Kg untuk Pelanggan Umum. Untuk memesan 20 Kg atau lebih, silakan daftar menjadi Mitra Grosir UGM!']);
        exit;
    }
    $tipe     = ($role_eff === 'mitra' || $kg >= 20) ? 'grosir' : 'eceran';
    $unit_p   = (float) ($body['unit_price'] ?? ($tipe === 'grosir' ? 275000 : 320000));
    $tot_hrg  = (float) ($body['total_harga'] ?? ($peti * $unit_p));
    $ongkir   = (float) ($body['ongkir'] ?? 25000);
    $tot_byr  = $tot_hrg + $ongkir;
    $alamat   = mysqli_real_escape_string($koneksi, trim((string) ($body['alamat_tujuan'] ?? 'Indonesia')));
    $no_wa    = mysqli_real_escape_string($koneksi, trim((string) ($body['no_wa'] ?? ($u_sess['no_wa'] ?? '081234567890'))));
    $metode   = mysqli_real_escape_string($koneksi, trim((string) ($body['metode_bayar'] ?? 'Midtrans Snap (QRIS / VA)')));
    $status_p = mysqli_real_escape_string($koneksi, trim((string) ($body['status_pesanan'] ?? 'Diproses')));
    $resi_c   = 'WYB-UGM-' . strtoupper(substr(md5($no_inv . time()), 0, 8));

    $q_cek = mysqli_query($koneksi, "SELECT id FROM pesanan WHERE no_invoice = '$no_inv' LIMIT 1");
    if ($q_cek && ($r_cek = mysqli_fetch_assoc($q_cek))) {
        $pid = (int) $r_cek['id'];
        mysqli_query(
            $koneksi,
            "UPDATE pesanan SET varietas='$varietas', jumlah_kg=$kg, jumlah_peti=$peti, total_harga=$tot_hrg, total_bayar=$tot_byr, alamat_tujuan='$alamat', status_pesanan='$status_p', status='$status_p' WHERE id=$pid"
        );
    } else {
        mysqli_query(
            $koneksi,
            "INSERT INTO pesanan (no_invoice, user_id, produk_id, varietas, jumlah_kg, jumlah_peti, tipe_pesanan, total_harga, ongkir, kurir_company, kurir_type, resi, status_biteship, total_bayar, metode_bayar, alamat_tujuan, no_wa, batch_fifo, status_pesanan, status, status_cetak_mitra)
             VALUES ('$no_inv', $uid_sql, $prod_sql, '$varietas', $kg, $peti, '$tipe', $tot_hrg, $ongkir, 'jne', 'reg', '$resi_c', 'confirmed', $tot_byr, '$metode', '$alamat', '$no_wa', 'BATCH-SYNC', '$status_p', '$status_p', 'antrean')"
        );
        $pid = (int) mysqli_insert_id($koneksi);
        if ($pid > 0) {
            $ord_id = 'MID-SYNC-' . time() . '-' . rand(100, 999);
            mysqli_query(
                $koneksi,
                "INSERT INTO pembayaran (pesanan_id, order_id, metode_bayar, nominal, status_bayar, token_transaksi, tanggal_bayar)
                 VALUES ($pid, '$ord_id', '$metode', $tot_byr, 'lunas', 'SNAP-SYNC-$pid', NOW())"
            );
        }
    }

    echo json_encode(['ok' => true, 'no_invoice' => $no_inv, 'pesanan_id' => $pid ?? 0, 'resi' => $resi_c]);
    exit;
}

// 12. GET / POST /receipt (StrukPembayaran::ambilDataStruk)
if (($method === 'GET' || $method === 'POST') && $path === '/receipt') {
    $id_pesanan = (int) ($_GET['id'] ?? $body['id_pesanan'] ?? $body['id'] ?? 1);
    $objStruk   = new StrukPembayaran($koneksi);
    $struk      = $objStruk->ambilDataStruk($id_pesanan);
    if (!$struk) {
        http_response_code(404);
        echo json_encode(['error' => 'Data struk tidak ditemukan']);
        exit;
    }
    $u = wajibLogin();
    if (($u['role'] ?? '') !== 'admin' && (int)$struk['user_id'] !== (int)$u['id_pengguna']) {
        http_response_code(403);
        echo json_encode(['error' => 'Akses ditolak']);
        exit;
    }
    echo json_encode(['struk' => $struk]);
    exit;
}

// 13. POST /midtrans/notification (Webhook Callback Resmi Midtrans)
if ($method === 'POST' && $path === '/midtrans/notification') {
    $midtrans = new MidtransAPI($koneksi);
    $res      = $midtrans->verifikasiNotifikasiWebhook($body);
    if (!$res['sukses']) {
        http_response_code($res['kode'] ?? 400);
        echo json_encode(['error' => $res['pesan']]);
        exit;
    }
    echo json_encode($res);
    exit;
}

// 1b. GET /auth/me (Cek status login session saat ini untuk proteksi beli di Katalog FE)
if ($method === 'GET' && $path === '/auth/me') {
    $u = $_SESSION['user'] ?? null;
    if (!empty($u['id_pengguna'])) {
        echo json_encode([
            'loggedIn' => true,
            'user'     => $u,
        ]);
    } else {
        echo json_encode([
            'loggedIn' => false,
            'user'     => null,
        ]);
    }
    exit;
}

// 14. POST /midtrans/snap (Generate Midtrans Sandbox Snap Token + Simpan Pesanan & Antrean Cetak Mitra)
if ($method === 'POST' && $path === '/midtrans/snap') {
    require_once __DIR__ . '/midtrans.php';
    $gross   = max(1000, (int) ($body['gross_amount'] ?? 0));
    $orderId = 'MID-ECOM-' . time() . '-' . random_int(100, 999);
    $cust    = [
        'first_name' => (string) ($body['first_name'] ?? 'Pelanggan UGM'),
        'email'      => (string) ($body['email'] ?? 'pelanggan@ugmgajahmadu.co.id'),
        'phone'      => (string) ($body['phone'] ?? '081234567890'),
    ];
    $r  = midtrans_snap_token($orderId, $gross, $cust);
    $mc = midtrans_cfg();
    if (!$r) {
        http_response_code(502);
        echo json_encode(['error' => 'Gagal membuat token pembayaran Midtrans Sandbox']);
        exit;
    }

    // Simpan ke tabel pesanan & pembayaran + antrean cetak struk perangkat Mitra
    $u_sess = $_SESSION['user'] ?? [];
    $uid       = (int) ($u_sess['id_pengguna'] ?? 0);
    $role_sess = (string) ($u_sess['role'] ?? 'user');
    $no_wa     = (string) ($body['phone'] ?? '');
    $em_input  = trim((string) ($body['email'] ?? ''));

    // Pemesan hanya dikenali dari sesi login, bukan dari email kiriman browser
    if ($uid > 0 && $no_wa !== '') {
        // Sinkronkan nomor WA terbaru ke tabel users utama agar Bot WA langsung mengenali nama pelanggan
        $wa_clean_s = mysqli_real_escape_string($koneksi, $no_wa);
        @$koneksi->query("UPDATE users SET no_wa = '$wa_clean_s', no_hp = '$wa_clean_s' WHERE id = $uid");
    }
    $uid_param = $uid > 0 ? $uid : null;

    $jumlah_kg_in = max(1, (int) ($body['total_kg'] ?? 10));
    if ($role_sess === 'user' && $jumlah_kg_in > 19) {
        http_response_code(400);
        echo json_encode(['error' => 'Pesanan melebihi batas maksimal 19 Kg untuk Pelanggan Umum. Untuk memesan 20 Kg atau lebih, silakan daftar menjadi Mitra Grosir UGM!']);
        exit;
    }

    $tipe_pes      = ($role_sess === 'mitra' || ($jumlah_kg_in >= 20)) ? 'grosir' : 'eceran';
    $no_inv        = (string) ($body['invoice_no'] ?? ('INV-UGM-' . date('Ym') . '-' . random_int(10000, 99999)));
    $produk_id     = (int) ($body['produk_id'] ?? 1);
    $varietas      = (string) ($body['varietas'] ?? 'Mangga Gedong Gincu Super Grade A');
    $jumlah_kg     = max(1, (int) ($body['total_kg'] ?? 10));
    $jumlah_peti   = max(1, (int) ceil($jumlah_kg / 10));
    $ongkir        = max(0, (int) ($body['shipping_cost'] ?? 0));
    $total_produk  = max(1000, $gross - $ongkir);
    $harga_satuan  = round($total_produk / $jumlah_kg, 2);
    $alamat_tujuan = trim((string) ($body['address'] ?? '') . ', ' . (string) ($body['city'] ?? '') . ' (' . (string) ($body['postal_code'] ?? '12710') . ')');
    $kurir_comp    = (string) ($body['courier_company'] ?? 'jne');
    $kurir_type    = (string) ($body['courier_type'] ?? 'jtr');
    $payload_struk = isset($body['receipt_payload']) ? json_encode($body['receipt_payload'], JSON_UNESCAPED_UNICODE) : null;
    $tgl_now       = date('Y-m-d');
    $metode_lbl    = 'Midtrans Snap Sandbox';
    $status_awal   = 'Menunggu Pembayaran';
    $batch_fifo    = 'FIFO-WEB-' . date('md');

    $pesanan_id    = 0;
    $pembayaran_id = 0;
    try {
        $st_p = $koneksi->prepare(
            "INSERT INTO pesanan
                (no_invoice, user_id, produk_id, tipe_pesanan, varietas, jumlah_kg, jumlah_peti,
                 total_harga, total_bayar, ongkir, kurir_company, kurir_type,
                 alamat_tujuan, no_wa, metode_bayar, status_pesanan, status, batch_fifo,
                 tanggal_pesanan, status_cetak_mitra, payload_struk)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'antrean', ?)"
        );
        $st_p->bind_param(
            'siissiiddissssssssss',
            $no_inv, $uid_param, $produk_id, $tipe_pes, $varietas, $jumlah_kg, $jumlah_peti,
            $total_produk, $gross, $ongkir, $kurir_comp, $kurir_type,
            $alamat_tujuan, $no_wa, $metode_lbl, $status_awal, $status_awal, $batch_fifo,
            $tgl_now, $payload_struk
        );
        $st_p->execute();
        $pesanan_id = (int) $koneksi->insert_id;

        if ($pesanan_id > 0) {
            $tok = (string) $r['token'];
            $st_b = $koneksi->prepare(
                "INSERT INTO pembayaran (pesanan_id, order_id, token_transaksi, metode_bayar, nominal, status_bayar)
                 VALUES (?, ?, ?, 'Midtrans Snap', ?, 'belum_bayar')"
            );
            $st_b->bind_param('issd', $pesanan_id, $orderId, $tok, $gross);
            $st_b->execute();
            $pembayaran_id = (int) $koneksi->insert_id;

            @$koneksi->query("UPDATE produk SET terjual_peti = terjual_peti + " . (int) $jumlah_peti . " WHERE id = " . (int) $produk_id);
        }
    } catch (\Throwable $e) {
        error_log('[midtrans/snap] DB warn: ' . $e->getMessage());
    }

    echo json_encode([
        'order_id'      => $orderId,
        'no_invoice'    => $no_inv,
        'pesanan_id'    => $pesanan_id,
        'pembayaran_id' => $pembayaran_id,
        'token'         => $r['token'],
        'redirect_url'  => $r['redirect_url'] ?? '',
        'snap_js'       => $mc['snap_js'],
        'client_key'    => $mc['client_key'],
    ]);
    exit;
}

// 15. POST /midtrans/simulate-settlement (Simulasi Lunas Midtrans Sandbox + Buat Order & Resi Biteship Testing)
// PENJAGA ENDPOINT SENSITIF
$aturan = [
    '/midtrans/simulate-settlement' => ['admin'],
    '/biteship/simulate-status'     => ['admin'],
    '/print-queue'                  => ['admin', 'mitra'],
    '/print-queue/mark-printed'     => ['admin', 'mitra'],
    '/printers'                     => ['admin', 'mitra'],
    '/printers/print-thermal'       => ['admin', 'mitra'],
    '/wa/send-po'                   => ['admin', 'mitra', 'user'],
];
if (isset($aturan[$path])) {
    $u = $_SESSION['user'] ?? null;
    if (empty($u['id_pengguna'])) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Silakan login']);
        exit;
    }
    if (!in_array($u['role'] ?? '', $aturan[$path], true)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Akses ditolak']);
        exit;
    }
}

if ($method === 'POST' && $path === '/midtrans/simulate-settlement') {
    $pembayaran_id = (int) ($body['pembayaran_id'] ?? 0);
    $order_id      = trim((string) ($body['order_id'] ?? ''));

    if ($pembayaran_id <= 0 && $order_id !== '') {
        $st = $koneksi->prepare("SELECT id FROM pembayaran WHERE order_id = ? LIMIT 1");
        $st->bind_param('s', $order_id);
        $st->execute();
        $row = $st->get_result()->fetch_assoc();
        $pembayaran_id = (int) ($row['id'] ?? 0);
    }
    if ($pembayaran_id <= 0) {
        http_response_code(404);
        echo json_encode(['error' => 'Data pembayaran tidak ditemukan']);
        exit;
    }

    $midtransObj = new MidtransAPI($koneksi);
    $res         = $midtransObj->prosesPembayaran($pembayaran_id, 0, 'admin');

    $st_p = $koneksi->prepare(
        "SELECT p.id AS pesanan_id, p.no_invoice, p.kurir_company, p.kurir_type, p.biteship_order_id, p.resi, p.status_biteship, p.status_pesanan, p.status_cetak_mitra, b.status_bayar
         FROM pembayaran b
         INNER JOIN pesanan p ON p.id = b.pesanan_id
         WHERE b.id = ? LIMIT 1"
    );
    $st_p->bind_param('i', $pembayaran_id);
    $st_p->execute();
    $info = $st_p->get_result()->fetch_assoc() ?: [];

    echo json_encode([
        'ok'   => true,
        'data' => array_merge($res, $info),
    ]);
    exit;
}

// =========================================================
// 15b. POST /orders/cod (Pesanan COD / Ambil di Mitra — Untuk Role User & Mitra)
//      Langsung masuk database & tampil di Riwayat Invoice Admin
// =========================================================
if ($method === 'POST' && $path === '/orders/cod') {
    $u_sess    = $_SESSION['user'] ?? [];
    $uid       = (int) ($u_sess['id_pengguna'] ?? 0);
    $role_sess = (string) ($u_sess['role'] ?? 'user');
    $em_input  = trim((string) ($body['email'] ?? ($u_sess['email'] ?? '')));
    if ($uid <= 0 && $em_input !== '') {
        $em_s = mysqli_real_escape_string($koneksi, $em_input);
        $qu   = mysqli_query($koneksi, "SELECT id, role FROM users WHERE email = '$em_s' LIMIT 1");
        if ($qu && ($ru = mysqli_fetch_assoc($qu))) {
            $uid       = (int) $ru['id'];
            $role_sess = (string) $ru['role'];
        }
    }

    $jumlah_kg = max(1, (int) ($body['total_kg'] ?? 10));
    if ($role_sess === 'user' && $jumlah_kg > 19) {
        http_response_code(400);
        echo json_encode(['error' => 'Pesanan melebihi batas maksimal 19 Kg untuk Pelanggan Umum. Untuk memesan 20 Kg atau lebih, silakan daftar menjadi Mitra Grosir UGM!']);
        exit;
    }

    $uid_param     = $uid > 0 ? $uid : null;
    $tipe_pes      = ($role_sess === 'mitra' || $jumlah_kg >= 20) ? 'grosir' : 'eceran';
    $no_inv        = (string) ($body['invoice_no'] ?? ('INV-COD-' . date('Ym') . '-' . random_int(10000, 99999)));
    $produk_id     = (int) ($body['produk_id'] ?? 1);
    $varietas      = (string) ($body['varietas'] ?? 'Mangga Grade A');
    $jumlah_peti   = max(1, (int) ceil($jumlah_kg / 10));
    $gross         = max(1000, (int) ($body['gross_amount'] ?? 0));
    $alamat_tujuan = 'Ambil di Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273';
    $no_wa         = (string) ($body['phone'] ?? '');
    $metode_lbl    = 'COD / Tunai (Ambil di Mitra)';
    $status_awal   = 'Menunggu Pembayaran';
    $batch_fifo    = 'PICKUP-MITRA-' . date('md');
    $tgl_now       = date('Y-m-d');
    $payload_struk = isset($body['receipt_payload']) ? json_encode($body['receipt_payload'], JSON_UNESCAPED_UNICODE) : null;

    $st_p = $koneksi->prepare(
        "INSERT INTO pesanan
            (no_invoice, user_id, produk_id, tipe_pesanan, varietas, jumlah_kg, jumlah_peti,
             total_harga, total_bayar, ongkir, kurir_company, kurir_type, resi,
             alamat_tujuan, no_wa, metode_bayar, status_pesanan, status, batch_fifo,
             tanggal_pesanan, status_cetak_mitra, payload_struk)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pickup', 'mitra', '', ?, ?, ?, ?, ?, ?, ?, 'antrean', ?)"
    );
    $st_p->bind_param(
        'siissiiddsssssssss',
        $no_inv, $uid_param, $produk_id, $tipe_pes, $varietas, $jumlah_kg, $jumlah_peti,
        $gross, $gross, $alamat_tujuan, $no_wa, $metode_lbl, $status_awal, $status_awal, $batch_fifo,
        $tgl_now, $payload_struk
    );
    $st_p->execute();
    $pesanan_id = (int) $koneksi->insert_id;

    $pembayaran_id = 0;
    if ($pesanan_id > 0) {
        $ord_id = 'COD-' . time() . '-' . random_int(100, 999);
        $st_b   = $koneksi->prepare(
            "INSERT INTO pembayaran (pesanan_id, order_id, token_transaksi, metode_bayar, nominal, status_bayar)
             VALUES (?, ?, 'COD-TUNAI', 'COD / Tunai (Ambil di Mitra)', ?, 'belum_bayar')"
        );
        $st_b->bind_param('isd', $pesanan_id, $ord_id, $gross);
        $st_b->execute();
        $pembayaran_id = (int) $koneksi->insert_id;
    }

    http_response_code(201);
    echo json_encode([
        'ok'            => true,
        'no_invoice'    => $no_inv,
        'pesanan_id'    => $pesanan_id,
        'pembayaran_id' => $pembayaran_id,
        'status'        => $status_awal
    ]);
    exit;
}

// =========================================================
// 15c. POST /orders/cash-settle (Admin Setting Uang Tunai & Kembalian + Tandai Lunas)
// =========================================================
if ($method === 'POST' && $path === '/orders/cash-settle') {
    $u          = wajibRole('admin');
    $pesanan_id = (int) ($body['pesanan_id'] ?? 0);
    $no_invoice = trim((string) ($body['no_invoice'] ?? ''));
    $uang_tunai = max(0, (int) ($body['uang_tunai'] ?? 0));

    if ($pesanan_id <= 0 && $no_invoice !== '') {
        $inv_s = mysqli_real_escape_string($koneksi, $no_invoice);
        $qp    = mysqli_query($koneksi, "SELECT id, total_bayar, total_harga FROM pesanan WHERE no_invoice = '$inv_s' LIMIT 1");
        $row   = $qp ? mysqli_fetch_assoc($qp) : null;
    } else {
        $qp    = mysqli_query($koneksi, "SELECT id, total_bayar, total_harga FROM pesanan WHERE id = $pesanan_id LIMIT 1");
        $row   = $qp ? mysqli_fetch_assoc($qp) : null;
    }

    if (!$row) {
        http_response_code(404);
        echo json_encode(['error' => 'Pesanan tidak ditemukan.']);
        exit;
    }

    $pid       = (int) $row['id'];
    $total_tag = (int) round((float) ($row['total_bayar'] ?: $row['total_harga'] ?: 0));
    if ($uang_tunai < $total_tag) {
        http_response_code(400);
        echo json_encode(['error' => 'Nominal uang tunai (Rp ' . number_format($uang_tunai, 0, ',', '.') . ') kurang dari total tagihan (Rp ' . number_format($total_tag, 0, ',', '.') . ').']);
        exit;
    }
    $kembalian = $uang_tunai - $total_tag;

    $st = $koneksi->prepare("UPDATE pesanan SET uang_tunai = ?, uang_kembalian = ?, status_pesanan = 'Selesai', status = 'Selesai' WHERE id = ?");
    $st->bind_param('iii', $uang_tunai, $kembalian, $pid);
    $st->execute();

    mysqli_query($koneksi, "UPDATE pembayaran SET status_bayar = 'lunas', tanggal_bayar = NOW() WHERE pesanan_id = $pid");

    $state = ambilStateMySQL($koneksi);
    echo json_encode([
        'ok'             => true,
        'pesanan_id'     => $pid,
        'total_tagihan'  => $total_tag,
        'uang_tunai'     => $uang_tunai,
        'uang_kembalian' => $kembalian,
        'state'          => saringState($state, $u)
    ]);
    exit;
}

// 16. POST /biteship/rates (Ambil Tarif Ongkir Live dari Biteship Testing API)
if ($method === 'POST' && $path === '/biteship/rates') {
    require_once __DIR__ . '/biteship.php';
    $kodePos = preg_replace('/\D+/', '', (string) ($body['destination_postal_code'] ?? '12710'));
    if (strlen($kodePos) !== 5) {
        $kodePos = '12710';
    }
    $kg    = max(1, (int) ($body['weight_kg'] ?? 10));
    $nilai = max(10000, (int) ($body['total_value'] ?? 320000));
    $kurir = (string) ($body['couriers'] ?? 'jne,sicepat,jnt');

    $r = biteship_rates($kodePos, $kg * 1000, $nilai, $kurir);
    if (!$r['ok']) {
        http_response_code(502);
        echo json_encode(['ok' => false, 'error' => $r['data']['error'] ?? 'Gagal mengambil tarif Biteship']);
        exit;
    }

    $tarif = [];
    foreach (($r['data']['pricing'] ?? []) as $idx => $p) {
        $comp = (string) ($p['company'] ?? 'jne');
        $type = (string) ($p['type'] ?? 'reg');
        $tarif[] = [
            'id'          => $comp . '|' . $type,
            'company'     => $comp,
            'type'        => $type,
            'name'        => trim(($p['courier_name'] ?? strtoupper($comp)) . ' — ' . ($p['courier_service_name'] ?? strtoupper($type))),
            'badge'       => ($p['shipping_type'] ?? '') === 'freight' ? 'Kargo / Grosir' : 'Biteship Testing',
            'eta'         => 'Estimasi ' . ($p['duration'] ?? '1 - 3 days') . ' • ' . ($p['description'] ?? 'Biteship API'),
            'price'       => (int) ($p['price'] ?? 0),
        ];
    }

    $dest = $r['data']['destination'] ?? [];
    $destLabel = trim(
        ($dest['administrative_division_level_3_name'] ?? '') . ', ' .
        ($dest['administrative_division_level_2_name'] ?? '') . ', ' .
        ($dest['administrative_division_level_1_name'] ?? ''),
        ', '
    );

    echo json_encode([
        'ok'          => true,
        'postal_code' => $kodePos,
        'destination' => $destLabel,
        'tarif'       => $tarif,
    ]);
    exit;
}

// 17. POST /biteship/simulate-status (Simulasi Perubahan Status Kurir Biteship Testing Mode)
if ($method === 'POST' && $path === '/biteship/simulate-status') {
    require_once __DIR__ . '/biteship.php';
    $pesanan_id  = (int) ($body['pesanan_id'] ?? 0);
    $status_baru = trim((string) ($body['status_biteship'] ?? 'picked'));
    if ($pesanan_id <= 0) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'ID pesanan tidak valid']);
        exit;
    }
    $res = biteship_simulasi_status($koneksi, $pesanan_id, $status_baru);
    echo json_encode($res);
    exit;
}

// 18. GET /print-queue & POST /print-queue/mark-printed (Antrean Cetak Struk Beda Device di Perangkat Mitra)
if ($method === 'GET' && $path === '/print-queue') {
    $q = mysqli_query(
        $koneksi,
        "SELECT p.id, p.no_invoice, p.varietas, p.jumlah_kg, p.jumlah_peti, p.tipe_pesanan,
                p.total_harga, p.ongkir, p.kurir_company, p.kurir_type, p.resi, p.status_biteship,
                p.alamat_tujuan, p.no_wa, p.batch_fifo, p.dibuat_pada, p.status_cetak_mitra, p.payload_struk,
                b.status_bayar, b.order_id, u.nama AS nama_pembeli
         FROM pesanan p
         LEFT JOIN pembayaran b ON b.pesanan_id = p.id
         LEFT JOIN users u ON u.id = p.user_id
         ORDER BY (p.status_cetak_mitra = 'antrean') DESC, p.id DESC
         LIMIT 25"
    );
    $items = [];
    if ($q) {
        while ($row = mysqli_fetch_assoc($q)) {
            $row['payload_decoded'] = !empty($row['payload_struk']) ? json_decode($row['payload_struk'], true) : null;
            unset($row['payload_struk']);
            $items[] = $row;
        }
    }
    echo json_encode(['ok' => true, 'items' => $items]);
    exit;
}

if ($method === 'POST' && $path === '/print-queue/mark-printed') {
    $pesanan_id = (int) ($body['pesanan_id'] ?? 0);
    if ($pesanan_id > 0) {
        $st = $koneksi->prepare("UPDATE pesanan SET status_cetak_mitra = 'tercetak' WHERE id = ?");
        $st->bind_param('i', $pesanan_id);
        $st->execute();
    }
    echo json_encode(['ok' => true, 'pesanan_id' => $pesanan_id]);
    exit;
}

// =========================================================
// 19. GET /printers & POST /printers/print-thermal
//     Deteksi & Cetak Langsung Struk 58mm ke Printer Thermal USB (POS58 YICHIP)
// =========================================================
if ($method === 'GET' && $path === '/printers') {
    $script = escapeshellarg(__DIR__ . '/usb_thermal_printer.py');
    $out    = @shell_exec("python3 $script --list 2>/dev/null");
    $data   = $out ? json_decode($out, true) : null;
    if (!is_array($data)) {
        $data = ['ok' => true, 'printers' => []];
    }
    echo json_encode($data);
    exit;
}

if ($method === 'POST' && $path === '/printers/print-thermal') {
    $script = __DIR__ . '/usb_thermal_printer.py';
    $desc   = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];
    $proc = @proc_open(['python3', $script, '--print'], $desc, $pipes);
    if (!is_resource($proc)) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'Gagal menjalankan driver printer thermal USB']);
        exit;
    }
    fwrite($pipes[0], json_encode($body, JSON_UNESCAPED_UNICODE));
    fclose($pipes[0]);
    $stdout = stream_get_contents($pipes[1]);
    $stderr = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    proc_close($proc);

    $res = $stdout ? json_decode($stdout, true) : null;
    if (!is_array($res)) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => trim($stderr ?: 'Gagal mengirim data ke printer thermal USB')]);
        exit;
    }
    echo json_encode($res);
    exit;
}

// =========================================================
// GET /wa/config — Nomor WhatsApp CS (bot WA-AKG) untuk tombol chat di FE.
// Publik & aman: hanya mengembalikan nomor, TIDAK ada API key / secret.
// =========================================================
if ($method === 'GET' && $path === '/wa/config') {
    $cfg = wa_cfg();
    echo json_encode([
        'cs_number' => $cfg['cs_number'],
        'aktif'     => $cfg['cs_number'] !== '',
    ]);
    exit;
}

// =========================================================
// POST /wa/send-po — Kirim Konfirmasi Pre-Order (PO) Otomatis dari Bot CS saat User Klik CTA PO di Web
// =========================================================
if ($method === 'POST' && $path === '/wa/send-po') {
    $u_sess       = $_SESSION['user'] ?? [];
    $no_wa        = trim((string) ($body['no_wa'] ?? ($u_sess['no_wa'] ?? '')));
    $nama_pemesan = trim((string) ($body['nama_pemesan'] ?? ($u_sess['nama'] ?? 'Pelanggan Setia')));
    $role_pemesan = trim((string) ($body['role_pemesan'] ?? 'Pelanggan Eceran'));
    $nama_produk  = trim((string) ($body['nama_produk'] ?? 'Mangga Gedong Gincu Super Grade A'));
    $grade_produk = trim((string) ($body['grade_produk'] ?? 'Grade A'));
    $kemasan      = trim((string) ($body['kemasan'] ?? 'Peti Kayu Kokoh (10 Kg)'));
    $jumlah_peti  = max(1, (int) ($body['jumlah_peti'] ?? 1));
    $total_kg     = max(10, (int) ($body['total_kg'] ?? ($jumlah_peti * 10)));
    $harga_satuan = trim((string) ($body['harga_satuan'] ?? 'Rp 320.000/Peti'));
    $estimasi_tot = trim((string) ($body['estimasi_total'] ?? 'Rp 320.000'));
    $asal_sentra  = trim((string) ($body['asal_sentra'] ?? 'Sentra Kebun Binaan UGM'));

    $no_po   = 'PO-UGM-' . date('Ym') . '-' . rand(10000, 99999);
    $tgl_po  = date('d M Y, H.i') . ' WIB';
    $cleanWa = preg_replace('/\D+/', '', $no_wa ?: '081234567890');
    $masked  = strlen($cleanWa) >= 8 ? (substr($cleanWa, 0, 4) . '-****-' . substr($cleanWa, -4)) : $cleanWa;

    $pesan_bot =
        "📋 *KONFIRMASI PRE-ORDER (PO) MANGGA* 📋\n"
        . "*UGM UMKM Gajah Madu* 🍯\n\n"
        . "Halo Kak *{$nama_pemesan}*! 👋😊\n"
        . "Permintaan *Pre-Order (PO)* Kakak dari katalog website sudah diterima dan dicatat oleh _Asisten AI_ kami 🤖✨\n\n"
        . "━━━━━━━━━━━━━━\n"
        . "🔖 *No. Registrasi PO*\n"
        . "*{$no_po}*\n\n"
        . "📅 *Tanggal Pengajuan PO*\n"
        . "{$tgl_po}\n\n"
        . "👤 *Data Pemesan*\n"
        . "Nama: *{$nama_pemesan}*\n"
        . "Kategori: _{$role_pemesan}_\n"
        . "No. WA: _{$masked}_\n"
        . "━━━━━━━━━━━━━━\n"
        . "🥭 *Rincian Produk Pre-Order (PO)*\n"
        . "*{$nama_produk}*\n"
        . "• Klasifikasi: _{$grade_produk}_\n"
        . "• Kemasan: _{$kemasan}_\n"
        . "• Asal Sentra: _{$asal_sentra}_\n"
        . "• Volume PO: *{$jumlah_peti} Peti ({$total_kg} Kg)*\n"
        . "• Harga Satuan: *{$harga_satuan}*\n"
        . "━━━━━━━━━━━━━━\n"
        . "💵 *ESTIMASI TOTAL PO*\n"
        . "*{$estimasi_tot}*\n"
        . "_(Belum termasuk ongkir ekspedisi Cold-Chain)_\n"
        . "━━━━━━━━━━━━━━\n\n"
        . "🌾 *Estimasi Jadwal Panen & Pengiriman*\n"
        . "• Batch Panen: _Alokasi Prioritas Panen Pagi (FIFO)_\n"
        . "• Ekspedisi: _Armada Cold-Chain / Kurir Pilihan (Biteship)_\n"
        . "• Status PO: *MENUNGGU KONFIRMASI JADWAL & PEMBAYARAN*\n\n"
        . "💡 *Langkah Selanjutnya:*\n"
        . "1️⃣ Ketik */admin* 💬 untuk konfirmasi jadwal pengiriman & kunci kuota panen bersama *Admin* kami.\n"
        . "2️⃣ Atau lanjutkan checkout di website agar *Nota (/nota)* & *Nomor Resi (/resi)* terbit otomatis.\n\n"
        . "Terima kasih sudah melakukan Pre-Order di *UGM UMKM Gajah Madu*! 🥰🍯";

    $hasil_wa = ['terkirim' => false];
    if ($no_wa !== '') {
        $botObj   = new BotWhatsAppAPI($koneksi);
        $hasil_wa = $botObj->kirimPesan($no_wa, $pesan_bot);
    }

    echo json_encode([
        'ok'       => true,
        'no_po'    => $no_po,
        'terkirim' => (bool) ($hasil_wa['terkirim'] ?? false),
        'pesan'    => $pesan_bot,
    ]);
    exit;
}

// =========================================================
// 20. CRUD PRODUK MANGGA (/produk & /produk/{id})
// =========================================================
if ($method === 'GET' && ($path === '/produk' || $path === '/products')) {
    $state = saringState(ambilStateMySQL($koneksi), []);
    echo json_encode([
        'ok'        => true,
        'products'  => $state['varieties'],
        'varieties' => $state['varieties'],
    ]);
    exit;
}

if ($method === 'POST' && ($path === '/produk' || $path === '/products')) {
    $u = wajibRole('admin');
    $nama      = trim((string) ($body['nama_varietas'] ?? $body['name'] ?? ''));
    $asal      = trim((string) ($body['asal'] ?? $body['origin'] ?? ''));
    $grade     = trim((string) ($body['grade'] ?? 'Grade A'));
    $brix      = trim((string) ($body['brix'] ?? '16 - 18° Brix'));
    $kategori  = trim((string) ($body['kategori'] ?? 'premium'));
    $deskripsi = trim((string) ($body['deskripsi'] ?? ''));
    $berat_p   = max(1, (int) ($body['berat_per_peti'] ?? 10));
    $stok_kg   = max(0, (int) ($body['stok_kg'] ?? 0));
    $hrg_ecer  = max(0, (float) ($body['harga_eceran'] ?? 0));
    $hrg_gros  = max(0, (float) ($body['harga_grosir'] ?? 0));
    $hrg_peti  = max(0, (int) ($body['harga_per_peti'] ?? $body['pricePerCrate'] ?? ($hrg_gros > 0 ? $hrg_gros * $berat_p : $hrg_ecer * $berat_p)));

    if ($nama === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Nama varietas produk wajib diisi.']);
        exit;
    }

    $gambar = simpanGambarProduk();
    if ($gambar === null && !empty($body['gambar'])) {
        $gambar = trim((string) $body['gambar']);
    }

    $st = $koneksi->prepare(
        "INSERT INTO produk (nama_varietas, varian_mangga, asal, grade, brix, kategori, deskripsi, gambar, berat_per_peti, stok_kg, harga_eceran, harga_grosir, harga_per_peti)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $st->bind_param('ssssssssiiddi', $nama, $nama, $asal, $grade, $brix, $kategori, $deskripsi, $gambar, $berat_p, $stok_kg, $hrg_ecer, $hrg_gros, $hrg_peti);
    $st->execute();
    $new_id = (int) $koneksi->insert_id;

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => $new_id, 'state' => saringState($state, $u)]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH', 'POST'], true) && preg_match('#^/produ(?:k|cts)/(\d+)$#', $path, $m)) {
    $u      = wajibRole('admin');
    $pid    = (int) $m[1];
    $q_old  = mysqli_query($koneksi, "SELECT * FROM produk WHERE id = $pid LIMIT 1");
    $old    = $q_old ? mysqli_fetch_assoc($q_old) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'Produk tidak ditemukan.']);
        exit;
    }

    $nama      = trim((string) ($body['nama_varietas'] ?? $body['name'] ?? $old['nama_varietas']));
    $asal      = trim((string) ($body['asal'] ?? $body['origin'] ?? $old['asal']));
    $grade     = trim((string) ($body['grade'] ?? $old['grade'] ?? 'Grade A'));
    $brix      = trim((string) ($body['brix'] ?? $old['brix'] ?? '16 - 18° Brix'));
    $kategori  = trim((string) ($body['kategori'] ?? $old['kategori'] ?? 'premium'));
    $deskripsi = trim((string) ($body['deskripsi'] ?? $old['deskripsi'] ?? ''));
    $berat_p   = max(1, (int) ($body['berat_per_peti'] ?? $old['berat_per_peti'] ?? 10));
    $stok_kg   = max(0, (int) ($body['stok_kg'] ?? $old['stok_kg']));
    $hrg_ecer  = max(0, (float) ($body['harga_eceran'] ?? $old['harga_eceran']));
    $hrg_gros  = max(0, (float) ($body['harga_grosir'] ?? $old['harga_grosir']));
    $hrg_peti  = max(0, (int) ($body['harga_per_peti'] ?? $body['pricePerCrate'] ?? $old['harga_per_peti']));

    $gambar = simpanGambarProduk();
    if ($gambar === null) {
        $gambar = isset($body['gambar']) && trim((string) $body['gambar']) !== '' ? trim((string) $body['gambar']) : ($old['gambar'] ?? '');
    }

    $st = $koneksi->prepare(
        "UPDATE produk SET nama_varietas=?, varian_mangga=?, asal=?, grade=?, brix=?, kategori=?, deskripsi=?, gambar=?, berat_per_peti=?, stok_kg=?, harga_eceran=?, harga_grosir=?, harga_per_peti=?
         WHERE id=?"
    );
    $st->bind_param('ssssssssiiddii', $nama, $nama, $asal, $grade, $brix, $kategori, $deskripsi, $gambar, $berat_p, $stok_kg, $hrg_ecer, $hrg_gros, $hrg_peti, $pid);
    $st->execute();

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'id' => $pid, 'state' => saringState($state, $u)]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/produ(?:k|cts)/(\d+)$#', $path, $m)) {
    $u   = wajibRole('admin');
    $pid = (int) $m[1];
    $st  = $koneksi->prepare("DELETE FROM produk WHERE id = ?");
    $st->bind_param('i', $pid);
    $st->execute();

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'deleted_id' => $pid, 'state' => saringState($state, $u)]);
    exit;
}

// =========================================================
// 21. CRUD USERS (/users & /users/{id})
// =========================================================
if ($method === 'GET' && $path === '/users') {
    wajibRole('admin');
    $rows = [];
    $q    = mysqli_query($koneksi, "SELECT id, nama, email, no_hp, no_wa, kota, role, status, dibuat_pada FROM users ORDER BY id DESC");
    if ($q) {
        while ($r = mysqli_fetch_assoc($q)) $rows[] = $r;
    }
    echo json_encode(['ok' => true, 'users' => $rows]);
    exit;
}

if ($method === 'POST' && $path === '/users') {
    $u      = wajibRole('admin');
    $nama   = trim((string) ($body['nama'] ?? $body['name'] ?? ''));
    $email  = trim((string) ($body['email'] ?? ''));
    $pass   = (string) ($body['password'] ?? '123456');
    $no_hp  = trim((string) ($body['no_hp'] ?? $body['no_wa'] ?? ''));
    $kota   = trim((string) ($body['kota'] ?? ''));
    $role   = in_array($body['role'] ?? 'user', ['admin', 'mitra', 'user'], true) ? $body['role'] : 'user';
    $status = ($body['status'] ?? 'aktif') === 'nonaktif' ? 'nonaktif' : 'aktif';

    if ($nama === '' || $email === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Nama dan email wajib diisi.']);
        exit;
    }
    $em_s = mysqli_real_escape_string($koneksi, $email);
    $cek  = mysqli_query($koneksi, "SELECT id FROM users WHERE email = '$em_s' LIMIT 1");
    if ($cek && mysqli_num_rows($cek) > 0) {
        http_response_code(409);
        echo json_encode(['error' => 'Email sudah terdaftar.']);
        exit;
    }
    $hash       = password_hash($pass !== '' ? $pass : '123456', PASSWORD_DEFAULT);
    $batas_maks = $role === 'user' ? 19 : 0;
    $batas_min  = $role === 'mitra' ? 20 : 0;

    $st = $koneksi->prepare(
        "INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $st->bind_param('sssssssiis', $nama, $email, $hash, $no_hp, $no_hp, $kota, $role, $batas_maks, $batas_min, $status);
    $st->execute();

    $state = ambilStateMySQL($koneksi);
    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => (int) $koneksi->insert_id, 'state' => saringState($state, $u)]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH'], true) && preg_match('#^/users/(\d+)$#', $path, $m)) {
    $u   = wajibRole('admin');
    $uid = (int) $m[1];
    $q   = mysqli_query($koneksi, "SELECT * FROM users WHERE id = $uid LIMIT 1");
    $old = $q ? mysqli_fetch_assoc($q) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'User tidak ditemukan.']);
        exit;
    }
    $nama   = trim((string) ($body['nama'] ?? $body['name'] ?? $old['nama']));
    $email  = trim((string) ($body['email'] ?? $old['email']));
    $no_hp  = trim((string) ($body['no_hp'] ?? $body['no_wa'] ?? $old['no_hp']));
    $kota   = trim((string) ($body['kota'] ?? $old['kota']));
    $role   = in_array($body['role'] ?? $old['role'], ['admin', 'mitra', 'user'], true) ? ($body['role'] ?? $old['role']) : $old['role'];
    $status = in_array($body['status'] ?? $old['status'], ['aktif', 'nonaktif'], true) ? ($body['status'] ?? $old['status']) : $old['status'];

    $st = $koneksi->prepare("UPDATE users SET nama=?, email=?, no_hp=?, no_wa=?, kota=?, role=?, status=? WHERE id=?");
    $st->bind_param('sssssssi', $nama, $email, $no_hp, $no_hp, $kota, $role, $status, $uid);
    $st->execute();

    if (!empty($body['password'])) {
        $hash = password_hash((string) $body['password'], PASSWORD_DEFAULT);
        $sp   = $koneksi->prepare("UPDATE users SET password=? WHERE id=?");
        $sp->bind_param('si', $hash, $uid);
        $sp->execute();
    }

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'id' => $uid, 'state' => saringState($state, $u)]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/users/(\d+)$#', $path, $m)) {
    $u   = wajibRole('admin');
    $uid = (int) $m[1];
    if ($uid === (int) $u['id_pengguna']) {
        http_response_code(400);
        echo json_encode(['error' => 'Tidak dapat menghapus akun admin yang sedang login.']);
        exit;
    }
    $st = $koneksi->prepare("DELETE FROM users WHERE id = ?");
    $st->bind_param('i', $uid);
    $st->execute();

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'deleted_id' => $uid, 'state' => saringState($state, $u)]);
    exit;
}

// =========================================================
// 22. DELETE MITRA & SHIPMENTS & ORDERS
// =========================================================
if ($method === 'DELETE' && preg_match('#^/mitra/(\d+)$#', $path, $m)) {
    $u   = wajibRole('admin');
    $mid = (int) $m[1];
    $st  = $koneksi->prepare("DELETE FROM mitra WHERE id = ?");
    $st->bind_param('i', $mid);
    $st->execute();

    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'deleted_id' => $mid, 'state' => saringState($state, $u)]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/shipments/(.+)$#', $path, $m)) {
    $u   = wajibRole('admin');
    $key = urldecode($m[1]);
    $ks  = mysqli_real_escape_string($koneksi, $key);
    mysqli_query($koneksi, "DELETE FROM pengiriman WHERE no_surat_jalan = '$ks'");
    if (mysqli_affected_rows($koneksi) === 0) {
        mysqli_query($koneksi, "DELETE FROM pesanan WHERE no_invoice = '$ks'");
    }
    $state = ambilStateMySQL($koneksi);
    echo json_encode(['ok' => true, 'state' => saringState($state, $u)]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/orders/(.+)$#', $path, $m)) {
    $u   = wajibLogin();
    $key = urldecode($m[1]);
    $ks  = mysqli_real_escape_string($koneksi, $key);
    $uid = (int) $u['id_pengguna'];
    $cond = (($u['role'] ?? '') === 'admin') ? '' : " AND user_id = $uid";
    if (ctype_digit($key)) {
        mysqli_query($koneksi, "DELETE FROM pesanan WHERE id = " . (int) $key . $cond);
    } else {
        mysqli_query($koneksi, "DELETE FROM pesanan WHERE no_invoice = '$ks'" . $cond);
    }
    echo json_encode(['ok' => true]);
    exit;
}

// =========================================================
// 23. CRUD STOK MITRA (/stok & /stok/{id})
// =========================================================
if ($method === 'GET' && $path === '/stok') {
    $u    = wajibLogin();
    $uid  = (int) $u['id_pengguna'];
    $where = (($u['role'] ?? '') === 'admin') ? '1=1' : "user_id = $uid";
    $rows = [];
    $q    = mysqli_query($koneksi, "SELECT * FROM stok WHERE $where ORDER BY id DESC");
    if ($q) {
        while ($r = mysqli_fetch_assoc($q)) $rows[] = $r;
    }
    echo json_encode(['ok' => true, 'stok' => $rows]);
    exit;
}

if ($method === 'POST' && $path === '/stok') {
    $u       = wajibRole('mitra', 'admin');
    $uid     = (int) $u['id_pengguna'];
    $prod_id = !empty($body['produk_id']) ? (int) $body['produk_id'] : null;
    $kode    = trim((string) ($body['kode_batch'] ?? ('BATCH-' . date('ymd') . '-' . rand(100, 999))));
    $var     = trim((string) ($body['varietas'] ?? $body['variety'] ?? ''));
    $kebun   = trim((string) ($body['asal_kebun'] ?? $body['origin'] ?? ''));
    $grade   = in_array($body['grade'] ?? 'Grade A', ['Grade AA', 'Grade A', 'Grade B'], true) ? ($body['grade'] ?? 'Grade A') : 'Grade A';
    $brix    = trim((string) ($body['brix'] ?? '16 - 18° Brix'));
    $hrg     = max(0, (int) ($body['harga_per_peti'] ?? $body['pricePerCrate'] ?? 0));
    $peti    = max(0, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? 0));
    $kg      = max(0, (int) ($body['stok_kg'] ?? ($peti * 10)));
    $status  = in_array($body['status'] ?? 'Siap Kirim', ['Siap Kirim', 'Panen Besok', 'Stok Menipis', 'Habis'], true) ? ($body['status'] ?? 'Siap Kirim') : 'Siap Kirim';

    if ($var === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Nama varietas stok wajib diisi.']);
        exit;
    }
    $st = $koneksi->prepare(
        "INSERT INTO stok (user_id, produk_id, kode_batch, varietas, asal_kebun, grade, brix, harga_per_peti, jumlah_peti, stok_kg, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $st->bind_param('iisssssiiis', $uid, $prod_id, $kode, $var, $kebun, $grade, $brix, $hrg, $peti, $kg, $status);
    $st->execute();
    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => (int) $koneksi->insert_id]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH'], true) && preg_match('#^/stok/(\d+)$#', $path, $m)) {
    $u   = wajibRole('mitra', 'admin');
    $sid = (int) $m[1];
    $uid = (int) $u['id_pengguna'];
    $cond = (($u['role'] ?? '') === 'admin') ? '' : " AND user_id = $uid";
    $q   = mysqli_query($koneksi, "SELECT * FROM stok WHERE id = $sid $cond LIMIT 1");
    $old = $q ? mysqli_fetch_assoc($q) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'Data stok tidak ditemukan.']);
        exit;
    }
    $var    = trim((string) ($body['varietas'] ?? $body['variety'] ?? $old['varietas']));
    $kebun  = trim((string) ($body['asal_kebun'] ?? $body['origin'] ?? $old['asal_kebun']));
    $grade  = in_array($body['grade'] ?? $old['grade'], ['Grade AA', 'Grade A', 'Grade B'], true) ? ($body['grade'] ?? $old['grade']) : $old['grade'];
    $brix   = trim((string) ($body['brix'] ?? $old['brix']));
    $hrg    = max(0, (int) ($body['harga_per_peti'] ?? $body['pricePerCrate'] ?? $old['harga_per_peti']));
    $peti   = max(0, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? $old['jumlah_peti']));
    $kg     = max(0, (int) ($body['stok_kg'] ?? ($peti * 10)));
    $status = in_array($body['status'] ?? $old['status'], ['Siap Kirim', 'Panen Besok', 'Stok Menipis', 'Habis'], true) ? ($body['status'] ?? $old['status']) : $old['status'];

    $st = $koneksi->prepare("UPDATE stok SET varietas=?, asal_kebun=?, grade=?, brix=?, harga_per_peti=?, jumlah_peti=?, stok_kg=?, status=? WHERE id=?");
    $st->bind_param('ssssiiisi', $var, $kebun, $grade, $brix, $hrg, $peti, $kg, $status, $sid);
    $st->execute();
    echo json_encode(['ok' => true, 'id' => $sid]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/stok/(\d+)$#', $path, $m)) {
    $u   = wajibRole('mitra', 'admin');
    $sid = (int) $m[1];
    $uid = (int) $u['id_pengguna'];
    $cond = (($u['role'] ?? '') === 'admin') ? '' : " AND user_id = $uid";
    mysqli_query($koneksi, "DELETE FROM stok WHERE id = $sid $cond");
    echo json_encode(['ok' => true, 'deleted_id' => $sid]);
    exit;
}

// =========================================================
// 24. CRUD KONTRAK PO MITRA (/po & /po/{id})
// =========================================================
if ($method === 'GET' && $path === '/po') {
    $u    = wajibLogin();
    $uid  = (int) $u['id_pengguna'];
    $where = (($u['role'] ?? '') === 'admin') ? '1=1' : "user_id = $uid";
    $rows = [];
    $q    = mysqli_query($koneksi, "SELECT * FROM po WHERE $where ORDER BY id DESC");
    if ($q) {
        while ($r = mysqli_fetch_assoc($q)) $rows[] = $r;
    }
    echo json_encode(['ok' => true, 'po' => $rows]);
    exit;
}

if ($method === 'POST' && $path === '/po') {
    $u      = wajibRole('mitra', 'admin');
    $uid    = (int) $u['id_pengguna'];
    $no_po  = trim((string) ($body['no_po'] ?? ('PO-MTR-' . date('ymd') . '-' . rand(100, 999))));
    $tujuan = trim((string) ($body['tujuan'] ?? $body['destination'] ?? ''));
    $var    = trim((string) ($body['varietas'] ?? $body['variety'] ?? ''));
    $peti   = max(1, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? 1));
    $total  = max(0, (int) ($body['total_nilai'] ?? $body['totalValue'] ?? 0));
    $jadwal = trim((string) ($body['jadwal_kirim'] ?? $body['schedule'] ?? date('Y-m-d')));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $jadwal)) {
        $jadwal = date('Y-m-d');
    }
    $armada = trim((string) ($body['armada'] ?? $body['fleet'] ?? 'Truk Reefer Cold-Chain (12°C)'));
    $status = in_array($body['status'] ?? 'Terjadwal', ['Terjadwal', 'Dikirim', 'Selesai'], true) ? ($body['status'] ?? 'Terjadwal') : 'Terjadwal';

    $st = $koneksi->prepare(
        "INSERT INTO po (user_id, no_po, tujuan, varietas, jumlah_peti, total_nilai, jadwal_kirim, armada, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $st->bind_param('isssiisss', $uid, $no_po, $tujuan, $var, $peti, $total, $jadwal, $armada, $status);
    $st->execute();
    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => (int) $koneksi->insert_id, 'no_po' => $no_po]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH'], true) && preg_match('#^/po/(\d+)$#', $path, $m)) {
    $u    = wajibRole('mitra', 'admin');
    $poid = (int) $m[1];
    $uid  = (int) $u['id_pengguna'];
    $cond = (($u['role'] ?? '') === 'admin') ? '' : " AND user_id = $uid";
    $q    = mysqli_query($koneksi, "SELECT * FROM po WHERE id = $poid $cond LIMIT 1");
    $old  = $q ? mysqli_fetch_assoc($q) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'Kontrak PO tidak ditemukan.']);
        exit;
    }
    $tujuan = trim((string) ($body['tujuan'] ?? $body['destination'] ?? $old['tujuan']));
    $var    = trim((string) ($body['varietas'] ?? $body['variety'] ?? $old['varietas']));
    $peti   = max(1, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? $old['jumlah_peti']));
    $total  = max(0, (int) ($body['total_nilai'] ?? $body['totalValue'] ?? $old['total_nilai']));
    $jadwal = trim((string) ($body['jadwal_kirim'] ?? $old['jadwal_kirim'] ?? date('Y-m-d')));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $jadwal)) $jadwal = $old['jadwal_kirim'] ?: date('Y-m-d');
    $armada = trim((string) ($body['armada'] ?? $body['fleet'] ?? $old['armada']));
    $status = in_array($body['status'] ?? $old['status'], ['Terjadwal', 'Dikirim', 'Selesai'], true) ? ($body['status'] ?? $old['status']) : $old['status'];

    $st = $koneksi->prepare("UPDATE po SET tujuan=?, varietas=?, jumlah_peti=?, total_nilai=?, jadwal_kirim=?, armada=?, status=? WHERE id=?");
    $st->bind_param('ssiisssi', $tujuan, $var, $peti, $total, $jadwal, $armada, $status, $poid);
    $st->execute();
    echo json_encode(['ok' => true, 'id' => $poid]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/po/(\d+)$#', $path, $m)) {
    $u    = wajibRole('mitra', 'admin');
    $poid = (int) $m[1];
    $uid  = (int) $u['id_pengguna'];
    $cond = (($u['role'] ?? '') === 'admin') ? '' : " AND user_id = $uid";
    mysqli_query($koneksi, "DELETE FROM po WHERE id = $poid $cond");
    echo json_encode(['ok' => true, 'deleted_id' => $poid]);
    exit;
}

// =========================================================
// 25. CRUD ALAMAT USER (/alamat & /alamat/{id})
// =========================================================
if ($method === 'GET' && $path === '/alamat') {
    $u    = wajibLogin();
    $uid  = (int) $u['id_pengguna'];
    $rows = [];
    $q    = mysqli_query($koneksi, "SELECT * FROM alamat WHERE user_id = $uid ORDER BY utama DESC, id DESC");
    if ($q) {
        while ($r = mysqli_fetch_assoc($q)) $rows[] = $r;
    }
    echo json_encode(['ok' => true, 'addresses' => $rows]);
    exit;
}

if ($method === 'POST' && $path === '/alamat') {
    $u       = wajibLogin();
    $uid     = (int) $u['id_pengguna'];
    $label   = trim((string) ($body['label'] ?? 'Alamat'));
    $penerima = trim((string) ($body['nama_penerima'] ?? $body['recipient'] ?? ($u['nama'] ?? '')));
    $no_hp   = trim((string) ($body['no_hp'] ?? $body['phone'] ?? ($u['no_wa'] ?? '')));
    $alamat  = trim((string) ($body['alamat_lengkap'] ?? $body['fullAddress'] ?? ''));
    $kota    = trim((string) ($body['kota'] ?? $body['city'] ?? ''));
    $kp      = preg_replace('/\D+/', '', (string) ($body['kode_pos'] ?? ''));
    $utama   = !empty($body['utama']) || !empty($body['isPrimary']) ? 1 : 0;

    if ($alamat === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Alamat lengkap wajib diisi.']);
        exit;
    }
    if ($utama === 1) {
        mysqli_query($koneksi, "UPDATE alamat SET utama = 0 WHERE user_id = $uid");
    }
    $st = $koneksi->prepare(
        "INSERT INTO alamat (user_id, label, nama_penerima, no_hp, alamat_lengkap, kota, kode_pos, utama)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $st->bind_param('issssssi', $uid, $label, $penerima, $no_hp, $alamat, $kota, $kp, $utama);
    $st->execute();
    http_response_code(201);
    echo json_encode(['ok' => true, 'id' => (int) $koneksi->insert_id]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH'], true) && preg_match('#^/alamat/(\d+)$#', $path, $m)) {
    $u   = wajibLogin();
    $aid = (int) $m[1];
    $uid = (int) $u['id_pengguna'];
    $q   = mysqli_query($koneksi, "SELECT * FROM alamat WHERE id = $aid AND user_id = $uid LIMIT 1");
    $old = $q ? mysqli_fetch_assoc($q) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'Alamat tidak ditemukan.']);
        exit;
    }
    $label    = trim((string) ($body['label'] ?? $old['label']));
    $penerima = trim((string) ($body['nama_penerima'] ?? $body['recipient'] ?? $old['nama_penerima']));
    $no_hp    = trim((string) ($body['no_hp'] ?? $body['phone'] ?? $old['no_hp']));
    $alamat   = trim((string) ($body['alamat_lengkap'] ?? $body['fullAddress'] ?? $old['alamat_lengkap']));
    $kota     = trim((string) ($body['kota'] ?? $body['city'] ?? $old['kota']));
    $kp       = preg_replace('/\D+/', '', (string) ($body['kode_pos'] ?? $old['kode_pos'] ?? ''));
    $utama    = isset($body['utama']) || isset($body['isPrimary'])
        ? ((!empty($body['utama']) || !empty($body['isPrimary'])) ? 1 : 0)
        : (int) $old['utama'];

    if ($utama === 1) {
        mysqli_query($koneksi, "UPDATE alamat SET utama = 0 WHERE user_id = $uid");
    }
    $st = $koneksi->prepare("UPDATE alamat SET label=?, nama_penerima=?, no_hp=?, alamat_lengkap=?, kota=?, kode_pos=?, utama=? WHERE id=? AND user_id=?");
    $st->bind_param('ssssssiii', $label, $penerima, $no_hp, $alamat, $kota, $kp, $utama, $aid, $uid);
    $st->execute();
    echo json_encode(['ok' => true, 'id' => $aid]);
    exit;
}

if ($method === 'DELETE' && preg_match('#^/alamat/(\d+)$#', $path, $m)) {
    $u   = wajibLogin();
    $aid = (int) $m[1];
    $uid = (int) $u['id_pengguna'];
    mysqli_query($koneksi, "DELETE FROM alamat WHERE id = $aid AND user_id = $uid");
    echo json_encode(['ok' => true, 'deleted_id' => $aid]);
    exit;
}

// =========================================================
// 26. PROFILE USER & MITRA (GET / PUT / POST /profile)
// =========================================================
if ($method === 'GET' && $path === '/profile') {
    $u   = wajibLogin();
    $uid = (int) $u['id_pengguna'];
    $qu  = mysqli_query($koneksi, "SELECT id, nama, email, no_hp, no_wa, kota, role, status, dibuat_pada FROM users WHERE id = $uid LIMIT 1");
    $usr = $qu ? mysqli_fetch_assoc($qu) : null;
    $mitra_data = null;
    if ($usr && $usr['role'] === 'mitra') {
        $qm = mysqli_query($koneksi, "SELECT * FROM mitra WHERE user_id = $uid ORDER BY id DESC LIMIT 1");
        $mitra_data = $qm ? mysqli_fetch_assoc($qm) : null;
    }
    echo json_encode(['ok' => true, 'user' => $usr, 'mitra' => $mitra_data]);
    exit;
}

if (in_array($method, ['PUT', 'PATCH', 'POST'], true) && $path === '/profile') {
    $u   = wajibLogin();
    $uid = (int) $u['id_pengguna'];
    $qu  = mysqli_query($koneksi, "SELECT * FROM users WHERE id = $uid LIMIT 1");
    $old = $qu ? mysqli_fetch_assoc($qu) : null;
    if (!$old) {
        http_response_code(404);
        echo json_encode(['error' => 'Akun tidak ditemukan.']);
        exit;
    }
    $nama  = trim((string) ($body['nama'] ?? $body['name'] ?? $body['pic'] ?? $old['nama']));
    $email = trim((string) ($body['email'] ?? $old['email']));
    $no_hp = trim((string) ($body['no_hp'] ?? $body['no_wa'] ?? $body['phone'] ?? $old['no_hp']));
    $kota  = trim((string) ($body['kota'] ?? $body['city'] ?? $old['kota']));

    $st = $koneksi->prepare("UPDATE users SET nama=?, email=?, no_hp=?, no_wa=?, kota=? WHERE id=?");
    $st->bind_param('sssssi', $nama, $email, $no_hp, $no_hp, $kota, $uid);
    $st->execute();

    $_SESSION['user']['nama']  = $nama;
    $_SESSION['user']['name']  = $nama;
    $_SESSION['user']['email'] = $email;
    $_SESSION['user']['no_wa'] = $no_hp;
    $_SESSION['user']['kota']  = $kota;

    if ($old['role'] === 'mitra') {
        $company = trim((string) ($body['company'] ?? $body['nama_usaha'] ?? ''));
        $quota   = trim((string) ($body['quota'] ?? $body['kuota_mingguan'] ?? ''));
        $docs    = trim((string) ($body['docs'] ?? $body['dokumen'] ?? $body['nib'] ?? ''));
        $qm = mysqli_query($koneksi, "SELECT id FROM mitra WHERE user_id = $uid LIMIT 1");
        if ($qm && ($rm = mysqli_fetch_assoc($qm))) {
            $mid = (int) $rm['id'];
            $sm  = $koneksi->prepare("UPDATE mitra SET nama_usaha=COALESCE(NULLIF(?, ''), nama_usaha), pic=?, email=?, no_hp=?, kota=?, kuota_mingguan=COALESCE(NULLIF(?, ''), kuota_mingguan), dokumen=COALESCE(NULLIF(?, ''), dokumen) WHERE id=?");
            $sm->bind_param('sssssssi', $company, $nama, $email, $no_hp, $kota, $quota, $docs, $mid);
            $sm->execute();
        }
    }

    echo json_encode(['ok' => true, 'user' => $_SESSION['user']]);
    exit;
}

http_response_code(404);
echo json_encode(['error' => 'Endpoint API Native PHP tidak ditemukan: ' . $path]);
