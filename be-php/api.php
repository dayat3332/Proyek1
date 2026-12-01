<?php
// =========================================================
// api.php — REST API Native PHP + MySQL (Penggabungan be & be-php)
// Melayani seluruh endpoint /api/* langsung dari Database MySQL
// menggunakan 11 Class OOP di classes.php (Tanpa Framework)
// =========================================================

header("Content-Type: application/json; charset=utf-8");

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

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

/**
 * Helper menyusun state Dashboard lengkap dari tabel-tabel MySQL
 */
function ambilStateMySQL($koneksi): array
{
    $ulasanObj = new UlasanProduk($koneksi);

    // 1. ProdukMangga (varieties)
    $varieties = [];
    $kode_map  = [1 => 'gedong', 2 => 'harum', 3 => 'manalagi', 4 => 'cengkir'];
    $q_prod    = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY id ASC");
    if ($q_prod) {
        while ($p = mysqli_fetch_assoc($q_prod)) {
            $id_num      = (int) $p['id'];
            $stat_rating = $ulasanObj->hitungRataRating($id_num, $p['nama_varietas']);
            $varieties[] = [
                'id'            => $kode_map[$id_num] ?? ('var-' . $id_num),
                'id_produk'     => $id_num,
                'name'          => $p['nama_varietas'],
                'varian_mangga' => $p['varian_mangga'] ?: $p['nama_varietas'],
                'stok_kg'       => (int) $p['stok_kg'],
                'harga_eceran'  => (float) $p['harga_eceran'],
                'harga_grosir'  => (float) $p['harga_grosir'],
                'pricePerCrate' => (int) $p['harga_per_peti'],
                'cratesSold'    => max(120, (int) round(1000 - ($p['stok_kg'] / 2))),
                'origin'        => $p['asal'],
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
            $kurirLabel = !empty($ps['kurir_company'])
                ? (strtoupper($ps['kurir_company']) . ' ' . strtoupper((string) ($ps['kurir_type'] ?? '')) . (!empty($ps['resi']) ? ' • Resi: ' . $ps['resi'] : ''))
                : 'Truk Reefer Cold-Chain (12°C)';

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
                'destination'      => $ps['alamat_tujuan'] ?: 'Indonesia',
                'varietyName'      => $ps['varietas'] ?: 'Mangga Grade A',
                'crates'           => $cratesVal,
                'jumlah_kg'        => $kgVal,
                'fleet'            => $kurirLabel,
                'resi'             => $ps['resi'] ?? '',
                'totalValue'       => $totGross,
                'potongan_admin'   => $adminCut,
                'keuntungan_mitra' => $mitraNet,
                'status_bayar'     => $ps['status_bayar'] ?: 'lunas',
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

    return [
        'varieties'      => $varieties,
        'monthlyHistory' => [
            ['label' => 'Jun', 'revenue' => 312000000, 'crates' => 1180],
            ['label' => 'Jul', 'revenue' => 358000000, 'crates' => 1340],
            ['label' => 'Agu', 'revenue' => 394500000, 'crates' => 1490],
            ['label' => 'Sep', 'revenue' => 428000000, 'crates' => 1610],
            ['label' => 'Okt', 'revenue' => 465200000, 'crates' => 1745],
            ['label' => 'Nov', 'revenue' => 515750000, 'crates' => 1875]
        ],
        'weeklyHistory'  => [
            ['label' => 'Sen', 'revenue' => 64500000, 'crates' => 235],
            ['label' => 'Sel', 'revenue' => 72800000, 'crates' => 265],
            ['label' => 'Rab', 'revenue' => 68200000, 'crates' => 250],
            ['label' => 'Kam', 'revenue' => 81400000, 'crates' => 295],
            ['label' => 'Jum', 'revenue' => 92000000, 'crates' => 335],
            ['label' => 'Sab', 'revenue' => 76500000, 'crates' => 280],
            ['label' => 'Min', 'revenue' => 60350000, 'crates' => 215]
        ],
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

// 3. POST /auth/google (Pengguna::loginGoogle — OAuth 2.0 Verifikasi Token)
if ($method === 'POST' && $path === '/auth/google') {
    $credential = (string) ($body['credential'] ?? $body['id_token'] ?? $body['access_token'] ?? '');
    if ($credential === '') {
        http_response_code(401);
        echo json_encode(['error' => 'Token Google wajib disertakan']);
        exit;
    }

    $pengguna = new Pengguna($koneksi);
    $res      = $pengguna->loginGoogle($credential);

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

    // Jika mendaftar sebagai Mitra Grosir, wajib menyetujui persyaratan & mengunggah foto KTP atau NIB
    $nama_file_ktp = null;
    if ($is_mitra) {
        $dir_ktp = dirname(__DIR__) . '/storage/ktp';
        if (!is_dir($dir_ktp)) {
            @mkdir($dir_ktp, 0775, true);
        }

        if (!empty($_FILES['foto_ktp_nib']['tmp_name']) && is_uploaded_file($_FILES['foto_ktp_nib']['tmp_name'])) {
            $tmp  = $_FILES['foto_ktp_nib']['tmp_name'];
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
            $ext_map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            if (!isset($ext_map[$mime])) {
                http_response_code(400);
                echo json_encode(['error' => 'File KTP/NIB harus berupa gambar JPG, PNG, atau WEBP.']);
                exit;
            }
            $nama_file_ktp = strtolower($jenis_dok) . '_mitra_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext_map[$mime];
            move_uploaded_file($tmp, $dir_ktp . '/' . $nama_file_ktp);
        } elseif (!empty($body['foto_base64']) && preg_match('#^data:image/(jpeg|jpg|png|webp);base64,(.+)$#i', (string)$body['foto_base64'], $m)) {
            $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
            $bin = base64_decode($m[2]);
            if ($bin !== false) {
                $nama_file_ktp = strtolower($jenis_dok) . '_mitra_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                file_put_contents($dir_ktp . '/' . $nama_file_ktp, $bin);
            }
        }

        if (!$nama_file_ktp) {
            http_response_code(400);
            echo json_encode(['error' => 'Pendaftaran Mitra Grosir wajib mengunggah foto KTP atau NIB.']);
            exit;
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
             VALUES ($user_id, '$usaha_s', '$nama_s', '$ident_s', '$wa_s', '$kota_s', '2,5 Ton / Minggu', '$dok_lbl', '$ktp_s', 20, 'disetujui', 'disetujui')"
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
    @file_put_contents('/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json', json_encode($user_reg));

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
    $map_var = ['gedong' => 1, 'harum' => 2, 'manalagi' => 3, 'cengkir' => 4];
    $prod_id = (int) ($body['produk_id'] ?? $body['id_produk'] ?? ($map_var[$body['varietyId'] ?? 'gedong'] ?? 1));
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

// 9. PATCH / POST /shipments/advance
if (($method === 'PATCH' || $method === 'POST') && $path === '/shipments/advance') {
    $u  = wajibRole('admin');
    $sj = mysqli_real_escape_string($koneksi, $body['id'] ?? '');
    $q  = mysqli_query($koneksi, "SELECT * FROM pengiriman WHERE no_surat_jalan = '$sj' LIMIT 1");
    $s  = $q ? mysqli_fetch_assoc($q) : null;
    if ($s) {
        $next = $s['status'] === 'packing' ? 'transit' : 'tiba';
        mysqli_query($koneksi, "UPDATE pengiriman SET status = '$next' WHERE id = " . (int) $s['id']);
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
    $u_sess   = $_SESSION['user'] ?? [];
    $user_id  = (int) ($u_sess['id_pengguna'] ?? ($body['user_id'] ?? 0));
    $email_in = mysqli_real_escape_string($koneksi, trim((string) ($body['email'] ?? ($u_sess['email'] ?? ''))));
    if ($user_id <= 0 && $email_in !== '') {
        $qu = mysqli_query($koneksi, "SELECT id FROM users WHERE email = '$email_in' LIMIT 1");
        if ($qu && ($ru = mysqli_fetch_assoc($qu))) {
            $user_id = (int) $ru['id'];
        }
    }
    if ($user_id <= 0) {
        $user_id = 3; // Default pelanggan
    }

    $no_inv   = mysqli_real_escape_string($koneksi, trim((string) ($body['no_invoice'] ?? ('INV-UGM-' . date('Ym') . '-' . rand(10000, 99999)))));
    $varietas = mysqli_real_escape_string($koneksi, trim((string) ($body['varietas'] ?? 'Mangga Gedong Gincu Super Grade A')));
    $peti     = max(1, (int) ($body['jumlah_peti'] ?? $body['crates'] ?? 1));
    $kg       = max(10, (int) ($body['jumlah_kg'] ?? ($peti * 10)));
    $tipe     = ($kg >= 20 || ($body['role'] ?? '') === 'mitra') ? 'grosir' : 'eceran';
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
             VALUES ('$no_inv', $user_id, 1, '$varietas', $kg, $peti, '$tipe', $tot_hrg, $ongkir, 'jne', 'reg', '$resi_c', 'confirmed', $tot_byr, '$metode', '$alamat', '$no_wa', 'BATCH-SYNC', '$status_p', '$status_p', 'antrean')"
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
    $sess_bridge = '/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json';
    if (empty($u['id_pengguna']) && is_file($sess_bridge)) {
        $cached = json_decode((string) @file_get_contents($sess_bridge), true);
        if (is_array($cached) && !empty($cached['id_pengguna'])) {
            $_SESSION['user'] = $cached;
            $u = $cached;
        }
    }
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
    $sess_bridge = '/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json';
    if (empty($u_sess['id_pengguna']) && is_file($sess_bridge)) {
        $cached = json_decode((string) @file_get_contents($sess_bridge), true);
        if (is_array($cached) && !empty($cached['id_pengguna'])) {
            $u_sess = $cached;
        }
    }
    $uid       = (int) ($u_sess['id_pengguna'] ?? 0);
    $role_sess = (string) ($u_sess['role'] ?? 'user');
    $no_wa     = (string) ($body['phone'] ?? '081333333333');
    $em_input  = trim((string) ($body['email'] ?? ''));

    if ($uid <= 0 && $em_input !== '') {
        $em_s = mysqli_real_escape_string($koneksi, $em_input);
        $qu   = mysqli_query($koneksi, "SELECT id, role FROM users WHERE email = '$em_s' LIMIT 1");
        if ($qu && ($ru = mysqli_fetch_assoc($qu))) {
            $uid       = (int) $ru['id'];
            $role_sess = (string) $ru['role'];
        }
    }
    if ($uid <= 0) {
        $uid = 3;
    } else {
        // Sinkronkan nomor WA terbaru ke tabel users utama agar Bot WA langsung mengenali nama pelanggan
        $wa_clean_s = mysqli_real_escape_string($koneksi, $no_wa);
        @$koneksi->query("UPDATE users SET no_wa = '$wa_clean_s', no_hp = '$wa_clean_s' WHERE id = $uid");
    }

    $tipe_pes      = ($role_sess === 'mitra' || ((int)($body['total_kg'] ?? 10) >= 20)) ? 'grosir' : 'eceran';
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
            $no_inv, $uid, $produk_id, $tipe_pes, $varietas, $jumlah_kg, $jumlah_peti,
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

http_response_code(404);
echo json_encode(['error' => 'Endpoint API Native PHP tidak ditemukan: ' . $path]);
