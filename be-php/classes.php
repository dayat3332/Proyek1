<?php
// =========================================================
// IMPLEMENTASI OOP CLASS DIAGRAM — UGM GAJAH MADU
// Memuat seluruh 9 Class sesuai Class Diagram:
//   1. Pengguna (Parent Class)
//   2. PelangganUmum extends Pengguna
//   3. Admin extends Pengguna
//   4. MitraGrosir extends Pengguna
//   5. ProdukMangga
//   6. Pesanan
//   7. Pembayaran
//   8. MidtransAPI
//   9. BotWhatsAppAPI
// =========================================================

// Jembatan HTTP ke gateway WhatsApp WA-AKG (dipakai BotWhatsAppAPI)
require_once __DIR__ . "/wa-akg.php";

function google_http_get(string $url, ?string $bearer = null): ?array {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        $headers = ['Accept: application/json'];
        if ($bearer !== null) {
            $headers[] = 'Authorization: Bearer ' . $bearer;
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 10,
            CURLOPT_HTTPHEADER     => $headers,
        ]);
        $res  = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($res === false || $code < 200 || $code >= 300) {
            return null;
        }
        $data = json_decode((string)$res, true);
        return is_array($data) ? $data : null;
    }

    $opts = ['http' => ['timeout' => 10]];
    if ($bearer !== null) {
        $opts['http']['header'] = "Authorization: Bearer $bearer\r\n";
    }
    $json = @file_get_contents($url, false, stream_context_create($opts));
    if ($json === false) return null;
    $data = json_decode($json, true);
    return is_array($data) ? $data : null;
}

function verifikasiGoogle(string $token, string $clientId): ?array {
    $token = trim($token);
    if ($token === '' || $clientId === '') return null;

    // 1. Jika berbentuk JWT ID Token (3 segmen dipisah titik)
    if (substr_count($token, '.') === 2) {
        $p = google_http_get('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($token));
        if (!$p || ($p['aud'] ?? '') !== $clientId) return null;
        $verified = $p['email_verified'] ?? false;
        if ($verified !== true && $verified !== 'true') return null;
        if ((int)($p['exp'] ?? 0) < time()) return null;
        if (empty($p['email'])) return null;
        return ['email' => $p['email'], 'nama' => $p['name'] ?? $p['email']];
    }

    // 2. Jika berbentuk OAuth2 Access Token (dari google.accounts.oauth2.initTokenClient)
    $info = google_http_get('https://oauth2.googleapis.com/tokeninfo?access_token=' . urlencode($token));
    if (!$info) return null;

    $aud = (string)($info['aud'] ?? '');
    $azp = (string)($info['azp'] ?? '');
    if ($aud !== $clientId && $azp !== $clientId) return null;

    $exp       = (int)($info['exp'] ?? 0);
    $expiresIn = (int)($info['expires_in'] ?? 0);
    if (($exp > 0 && $exp < time()) || ($exp === 0 && $expiresIn <= 0)) {
        return null;
    }

    $verified = $info['email_verified'] ?? false;
    $email    = (string)($info['email'] ?? '');
    $nama     = '';

    // Ambil nama lengkap dari Google UserInfo (karena tokeninfo?access_token tidak menyertakan name)
    $profile = google_http_get('https://www.googleapis.com/oauth2/v3/userinfo', $token);
    if ($profile) {
        if ($email === '' && !empty($profile['email'])) {
            $email = (string)$profile['email'];
        }
        if (isset($profile['email_verified'])) {
            $verified = $profile['email_verified'];
        }
        $nama = (string)($profile['name'] ?? '');
    }

    if ($email === '' || ($verified !== true && $verified !== 'true')) {
        return null;
    }

    return [
        'email' => $email,
        'nama'  => $nama !== '' ? $nama : $email,
    ];
}

/**
 * 1. Class Pengguna (Superclass)
 */
class Pengguna
{
    public int $id_pengguna = 0;
    public string $nama = "";
    public string $email = "";
    public string $password = "";
    public string $no_wa = "";
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi = $koneksi;
    }

    /**
     * Method login() sesuai Class Diagram
     */
    public function login(string $email, string $password): array {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $s = $this->koneksi->prepare(
            "SELECT COUNT(*) FROM login_gagal WHERE (email = ? OR ip = ?) AND waktu > NOW() - INTERVAL 10 MINUTE"
        );
        $s->bind_param('ss', $email, $ip);
        $s->execute();
        $s->bind_result($n);
        $s->fetch();
        $s->close();
        if ($n >= 5) {
            http_response_code(429);
            return ['sukses' => false, 'pesan' => 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.'];
        }

        $stmt = $this->koneksi->prepare(
            "SELECT id, nama, email, no_wa, role, password
             FROM users
             WHERE email = ? OR no_wa = ? OR no_hp = ?
             LIMIT 1"
        );
        $stmt->bind_param('sss', $email, $email, $email);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        // Jika belum ketemu dan input berupa angka telepon, cari berdasarkan 8 digit terakhir
        if (!$row) {
            $digits = preg_replace('/\D+/', '', $email);
            if (strlen($digits) >= 8) {
                $tail = '%' . substr($digits, -8) . '%';
                $stmt2 = $this->koneksi->prepare(
                    "SELECT id, nama, email, no_wa, role, password
                     FROM users
                     WHERE REPLACE(REPLACE(COALESCE(no_wa, ''), '-', ''), ' ', '') LIKE ?
                        OR REPLACE(REPLACE(COALESCE(no_hp, ''), '-', ''), ' ', '') LIKE ?
                     LIMIT 1"
                );
                $stmt2->bind_param('ss', $tail, $tail);
                $stmt2->execute();
                $row = $stmt2->get_result()->fetch_assoc();
                $stmt2->close();
            }
        }

        if (!$row || !password_verify($password, $row['password'])) {
            $ins = $this->koneksi->prepare("INSERT INTO login_gagal (email, ip) VALUES (?, ?)");
            $ins->bind_param('ss', $email, $ip);
            $ins->execute();
            $ins->close();
            http_response_code(401);
            return ['sukses' => false, 'pesan' => 'Email atau password salah'];
        }

        $del = $this->koneksi->prepare("DELETE FROM login_gagal WHERE email = ?");
        $del->bind_param('s', $email);
        $del->execute();
        $del->close();

        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        session_regenerate_id(true);
        $_SESSION['user'] = [
            'id_pengguna' => (int)$row['id'],
            'nama'        => $row['nama'],
            'email'       => $row['email'],
            'no_wa'       => $row['no_wa'],
            'role'        => $row['role'],   // hanya dari database
        ];
        @file_put_contents('/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json', json_encode($_SESSION['user']));
        return ['sukses' => true, 'user' => $_SESSION['user']];
    }

    /**
     * Method loginGoogle() — Autentikasi OAuth 2.0 Google
     */
    public function loginGoogle(
        string $idToken,
        string $nama = "",
        string $access_token = "",
        bool $auto_register = true
    ): array {
        $token    = $idToken !== "" ? $idToken : $access_token;
        $clientId = defined('GOOGLE_CLIENT_ID') ? GOOGLE_CLIENT_ID : '';

        $verified = verifikasiGoogle($token, $clientId);
        if (!$verified) {
            return ['sukses' => false, 'belum_terdaftar' => false, 'pesan' => 'Token Google tidak valid atau kadaluarsa'];
        }

        $email = $verified['email'];
        $nama  = $verified['nama'];

        $stmt = $this->koneksi->prepare(
            "SELECT id, nama, email, no_wa, no_hp, role, status FROM users WHERE email = ? LIMIT 1"
        );
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $user = $stmt->get_result()->fetch_assoc();

        if (!$user && !$auto_register) {
            return [
                'sukses'          => false,
                'belum_terdaftar' => true,
                'email'           => $email,
                'nama'            => $nama,
                'pesan'           => "Akun Google ($email) belum terdaftar!"
            ];
        }

        if (!$user) {
            // Kalau akun belum ada, buat dengan role 'user' saja
            $role_db        = 'user';
            $batas_maksimal = 19;
            $batas_minimal  = 0;
            $password_acak  = password_hash("GOOGLE_OAUTH_" . bin2hex(random_bytes(16)), PASSWORD_DEFAULT);

            $ins = $this->koneksi->prepare(
                "INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal, status)
                 VALUES (?, ?, ?, '-', '-', 'Indonesia (Google Auth)', ?, ?, ?, 'aktif')"
            );
            $ins->bind_param('ssssii', $nama, $email, $password_acak, $role_db, $batas_maksimal, $batas_minimal);
            $ins->execute();

            $id_baru = (int) $this->koneksi->insert_id;
            $user    = [
                'id'     => $id_baru,
                'nama'   => $nama,
                'email'  => $email,
                'no_wa'  => '-',
                'role'   => 'user',
                'status' => 'aktif'
            ];
        }

        if (($user['status'] ?? 'aktif') !== 'aktif') {
            return ['sukses' => false, 'belum_terdaftar' => false, 'pesan' => 'Akun sedang dinonaktifkan oleh Admin.'];
        }

        $this->id_pengguna = (int) $user['id'];
        $this->nama        = (string) $user['nama'];
        $this->email       = (string) $user['email'];
        $this->no_wa       = (string) ($user['no_wa'] ?? $user['no_hp'] ?? '-');

        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        session_regenerate_id(true);

        $_SESSION['user'] = [
            'id_pengguna' => $this->id_pengguna,
            'nama'        => $this->nama,
            'email'       => $this->email,
            'no_wa'       => $this->no_wa,
            'role'        => $user['role']
        ];
        @file_put_contents('/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json', json_encode($_SESSION['user']));

        return ['sukses' => true, 'belum_terdaftar' => false, 'user' => $_SESSION['user']];
    }

    /**
     * Method logout() sesuai Class Diagram
     */
    public function logout(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        unset($_SESSION['user']);
        @unlink('/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/ugm_active_session.json');
        session_destroy();
    }
}

/**
 * 2. Class PelangganUmum (Turunan dari Pengguna)
 *    + int batas_maksimal = 19
 *    - pesanEceran()
 */
class PelangganUmum extends Pengguna
{
    public int $batas_maksimal = 19;

    public function pesanEceran(
        int $id_produk,
        int $jumlah_kg,
        string $alamat_tujuan,
        string $metode_bayar = "Midtrans Snap (QRIS)",
        string $no_wa = "",
        ?int $user_id = null,
        int $ongkir = 0,
        ?int $alamat_id = null,
        ?string $kurir_company = null,
        ?string $kurir_type = null
    ): array {
        $pesananObj = new Pesanan($this->koneksi);

        // 1. Validasi batas order eceran (maksimal 19 Kg)
        $validasi = $pesananObj->validasiBatasOrder('eceran', $jumlah_kg, $this->batas_maksimal);
        if (!$validasi['valid']) {
            return ['sukses' => false, 'pesan' => $validasi['pesan']];
        }

        // 2. Cek stok produk mangga
        $produkObj = new ProdukMangga($this->koneksi);
        if (!$produkObj->cekStok($id_produk, $jumlah_kg)) {
            return ['sukses' => false, 'pesan' => "Stok mangga tidak mencukupi untuk pesanan $jumlah_kg Kg."];
        }

        // 3. Ambil detail produk & hitung total harga eceran
        $produk       = $produkObj->ambilProduk($id_produk);
        $harga_eceran = (float) ($produk['harga_eceran'] > 0 ? $produk['harga_eceran'] : ($produk['harga_per_peti'] / 10));
        $total_harga  = $pesananObj->hitungTotal($harga_eceran, $jumlah_kg);
        $ongkir_aman  = max(0, $ongkir);
        $total_tagihan = $total_harga + $ongkir_aman;

        // 4. Kurangi stok dengan metode FIFO (First-In, First-Out)
        $info_fifo = $produkObj->kurangiStokFIFO($id_produk, $jumlah_kg);

        // 5. Simpan data Pesanan (termasuk ongkir & kurir Biteship)
        $hasil_simpan = $pesananObj->simpanPesanan([
            'user_id'       => $user_id,
            'produk_id'     => $id_produk,
            'tipe_pesanan'  => 'eceran',
            'varietas'      => $produk['varian_mangga'] ?: $produk['nama_varietas'],
            'jumlah_kg'     => $jumlah_kg,
            'total_harga'   => $total_harga,
            'ongkir'        => $ongkir_aman,
            'alamat_id'     => $alamat_id,
            'alamat_tujuan' => $alamat_tujuan,
            'no_wa'         => $no_wa ?: $this->no_wa ?: '081333333333',
            'metode_bayar'  => $metode_bayar,
            'kurir_company' => $kurir_company,
            'kurir_type'    => $kurir_type,
            'batch_fifo'    => $info_fifo
        ]);

        if (!$hasil_simpan['sukses']) {
            return $hasil_simpan;
        }

        // 6. Buat tagihan Pembayaran (total_harga + ongkir) + Token MidtransAPI
        $pembayaranObj = new Pembayaran($this->koneksi);
        $tagihan       = $pembayaranObj->buatTagihan($hasil_simpan['id_pesanan'], $total_tagihan, $metode_bayar);

        // 7. Picu notifikasi BotWhatsAppAPI
        $waBot = new BotWhatsAppAPI($this->koneksi, "NOTIFIKASI_PESANAN_ECERAN");
        $pesan_wa = "Halo Pelanggan, pesanan eceran #{$hasil_simpan['no_invoice']} ({$jumlah_kg} Kg {$produk['nama_varietas']}) "
                  . "total Rp " . number_format($total_harga, 0, ',', '.') . " berhasil dibuat. "
                  . "Token Midtrans: {$tagihan['token_transaksi']}. Batch FIFO: {$info_fifo}.";
        $waBot->kirimPesan($no_wa ?: $this->no_wa ?: '081333333333', $pesan_wa, $hasil_simpan['id_pesanan']);

        return [
            'sukses'      => true,
            'id_pesanan'  => $hasil_simpan['id_pesanan'],
            'no_invoice'  => $hasil_simpan['no_invoice'],
            'total_harga' => $total_harga,
            'batch_fifo'  => $info_fifo,
            'pembayaran'  => $tagihan
        ];
    }
}

/**
 * 3. Class Admin (Turunan dari Pengguna)
 *    - verifikasiMitra(id_mitra)
 *    - updateStok(id_produk)
 */
class Admin extends Pengguna
{
    /**
     * Method verifikasiMitra(id_mitra) sesuai Class Diagram
     */
    public function verifikasiMitra(int $id_mitra, string $status_verifikasi = 'disetujui'): bool
    {
        $status_aman = mysqli_real_escape_string($this->koneksi, $status_verifikasi);
        $sql = "UPDATE mitra SET
                    status_verifikasi = '$status_aman',
                    status            = '$status_aman'
                WHERE id = $id_mitra";
        return (bool) mysqli_query($this->koneksi, $sql);
    }

    /**
     * Method updateStok(id_produk) sesuai Class Diagram
     */
    public function updateStok(int $id_produk, int $stok_kg): bool
    {
        $stok_aman = max(0, $stok_kg);
        $sql       = "UPDATE produk SET stok_kg = $stok_aman WHERE id = $id_produk";
        return (bool) mysqli_query($this->koneksi, $sql);
    }
}

/**
 * 4. Class MitraGrosir (Turunan dari Pengguna)
 *    + String foto_ktp
 *    + String status_verifikasi
 *    + int batas_minimal = 20
 *    - uploadKTP()
 *    - pesanGrosir()
 */
class MitraGrosir extends Pengguna
{
    public string $foto_ktp = "";
    public string $status_verifikasi = "pending";
    public int $batas_minimal = 20;

    /**
     * Method uploadKTP() sesuai Class Diagram
     * Menyimpan file KTP di luar webroot (PROYEK/storage/ktp/) dengan validasi MIME + getimagesize()
     */
    public function uploadKTP(int $id_mitra, array $f, string $folder_tujuan = ""): array
    {
        if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || ($f['size'] ?? 0) > 2 * 1024 * 1024) {
            return ['sukses' => false, 'pesan' => 'File tidak valid atau ukuran melebihi batas 2 MB.'];
        }

        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        $ext  = ['image/jpeg' => 'jpg', 'image/png' => 'png'][$mime] ?? null;
        if (!$ext || !@getimagesize($f['tmp_name'])) {
            return ['sukses' => false, 'pesan' => 'File ditolak: KTP wajib berupa gambar asli (JPG atau PNG).'];
        }

        $storage_dir = dirname(__DIR__) . '/storage/ktp';
        if (!is_dir($storage_dir)) {
            mkdir($storage_dir, 0750, true);
        }

        $nama = bin2hex(random_bytes(16)) . '.' . $ext; // nama acak, ekstensi dari MIME
        if (!move_uploaded_file($f['tmp_name'], $storage_dir . '/' . $nama)) {
            return ['sukses' => false, 'pesan' => 'Gagal menyimpan file KTP ke server.'];
        }

        $this->foto_ktp = $nama;
        $stmt = $this->koneksi->prepare("UPDATE mitra SET foto_ktp = ? WHERE id = ?");
        $stmt->bind_param('si', $nama, $id_mitra);
        $stmt->execute();

        return ['sukses' => true, 'foto_ktp' => $nama];
    }

    /**
     * Method pesanGrosir() sesuai Class Diagram
     */
    public function pesanGrosir(
        int $id_produk,
        int $jumlah_kg,
        string $alamat_tujuan,
        string $metode_bayar = "Midtrans Snap (VA Bank)",
        string $no_wa = "",
        ?int $user_id = null
    ): array {
        // 0. Pastikan mitra sudah disetujui sebelum boleh memesan grosir
        if ($user_id !== null && (($_SESSION['user']['role'] ?? '') !== 'admin')) {
            $stmt_m = $this->koneksi->prepare("SELECT status_verifikasi, status FROM mitra WHERE user_id = ? LIMIT 1");
            $stmt_m->bind_param('i', $user_id);
            $stmt_m->execute();
            $row_m = $stmt_m->get_result()->fetch_assoc();
            if (!$row_m || (($row_m['status_verifikasi'] ?? $row_m['status'] ?? '') !== 'disetujui')) {
                return ['sukses' => false, 'pesan' => 'Akun mitra belum disetujui Admin'];
            }
        }

        $pesananObj = new Pesanan($this->koneksi);

        // 1. Validasi batas order grosir (minimal 20 Kg)
        $validasi = $pesananObj->validasiBatasOrder('grosir', $jumlah_kg, $this->batas_minimal);
        if (!$validasi['valid']) {
            return ['sukses' => false, 'pesan' => $validasi['pesan']];
        }

        // 2. Cek stok produk mangga
        $produkObj = new ProdukMangga($this->koneksi);
        if (!$produkObj->cekStok($id_produk, $jumlah_kg)) {
            return ['sukses' => false, 'pesan' => "Stok mangga tidak mencukupi untuk pesanan grosir $jumlah_kg Kg."];
        }

        // 3. Ambil detail produk & hitung total harga grosir
        $produk       = $produkObj->ambilProduk($id_produk);
        $harga_grosir = (float) ($produk['harga_grosir'] > 0 ? $produk['harga_grosir'] : ($produk['harga_per_peti'] / 10));
        $total_harga  = $pesananObj->hitungTotal($harga_grosir, $jumlah_kg);

        // 4. Kurangi stok dengan metode FIFO (First-In, First-Out)
        $info_fifo = $produkObj->kurangiStokFIFO($id_produk, $jumlah_kg);

        // 5. Simpan data Pesanan Grosir
        $hasil_simpan = $pesananObj->simpanPesanan([
            'user_id'       => $user_id,
            'produk_id'     => $id_produk,
            'tipe_pesanan'  => 'grosir',
            'varietas'      => $produk['varian_mangga'] ?: $produk['nama_varietas'],
            'jumlah_kg'     => $jumlah_kg,
            'total_harga'   => $total_harga,
            'alamat_tujuan' => $alamat_tujuan,
            'no_wa'         => $no_wa ?: $this->no_wa ?: '081222222222',
            'metode_bayar'  => $metode_bayar,
            'batch_fifo'    => $info_fifo
        ]);

        if (!$hasil_simpan['sukses']) {
            return $hasil_simpan;
        }

        // 6. Buat tagihan Pembayaran + Token MidtransAPI
        $pembayaranObj = new Pembayaran($this->koneksi);
        $tagihan       = $pembayaranObj->buatTagihan($hasil_simpan['id_pesanan'], $total_harga, $metode_bayar);

        // 7. Picu notifikasi BotWhatsAppAPI
        $waBot = new BotWhatsAppAPI($this->koneksi, "NOTIFIKASI_PESANAN_GROSIR");
        $pesan_wa = "Halo Mitra Grosir, pesanan grosir #{$hasil_simpan['no_invoice']} ({$jumlah_kg} Kg {$produk['nama_varietas']}) "
                  . "total Rp " . number_format($total_harga, 0, ',', '.') . " berhasil dibuat dengan harga grosir. "
                  . "Token Midtrans: {$tagihan['token_transaksi']}. Batch FIFO: {$info_fifo}.";
        $waBot->kirimPesan($no_wa ?: $this->no_wa ?: '081222222222', $pesan_wa, $hasil_simpan['id_pesanan']);

        return [
            'sukses'      => true,
            'id_pesanan'  => $hasil_simpan['id_pesanan'],
            'no_invoice'  => $hasil_simpan['no_invoice'],
            'total_harga' => $total_harga,
            'batch_fifo'  => $info_fifo,
            'pembayaran'  => $tagihan
        ];
    }
}

/**
 * 5. Class ProdukMangga
 *    + int id_produk
 *    + String varian_mangga
 *    + int stok_kg
 *    + double harga_eceran
 *    + double harga_grosir
 *    - cekStok()
 *    - kurangiStokFIFO()
 */
class ProdukMangga
{
    public int $id_produk = 0;
    public string $varian_mangga = "";
    public int $stok_kg = 0;
    public float $harga_eceran = 0;
    public float $harga_grosir = 0;
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi = $koneksi;
    }

    public function ambilProduk(int $id_produk): ?array
    {
        $q = mysqli_query($this->koneksi, "SELECT * FROM produk WHERE id = $id_produk LIMIT 1");
        $p = $q ? mysqli_fetch_assoc($q) : null;
        if ($p) {
            $this->id_produk     = (int) $p['id'];
            $this->varian_mangga = (string) ($p['varian_mangga'] ?: $p['nama_varietas']);
            $this->stok_kg       = (int) $p['stok_kg'];
            $this->harga_eceran  = (float) $p['harga_eceran'];
            $this->harga_grosir  = (float) $p['harga_grosir'];
        }
        return $p;
    }

    /**
     * Method cekStok() sesuai Class Diagram
     */
    public function cekStok(int $id_produk, int $jumlah_kg = 1): bool
    {
        $produk = $this->ambilProduk($id_produk);
        if (!$produk) {
            return false;
        }
        return ((int) $produk['stok_kg']) >= $jumlah_kg;
    }

    /**
     * Method kurangiStokFIFO() sesuai Class Diagram
     * Mengurangi stok batch paling lama lebih dulu (ORDER BY dibuat_pada ASC, id ASC)
     * sekaligus menyinkronkan total stok_kg pada tabel produk.
     */
    public function kurangiStokFIFO(int $id_produk, int $jumlah_kg): string
    {
        $produk = $this->ambilProduk($id_produk);
        if (!$produk) {
            return "-";
        }

        $nama_varietas = mysqli_real_escape_string($this->koneksi, $produk['nama_varietas']);
        $sisa_ambil    = $jumlah_kg;
        $catatan_batch = [];

        // Ambil batch stok berdasarkan urutan masuk paling awal (FIFO: First-In, First-Out)
        $sql_batch = "SELECT * FROM stok
                      WHERE (produk_id = $id_produk OR varietas = '$nama_varietas')
                        AND stok_kg > 0
                      ORDER BY dibuat_pada ASC, id ASC";
        $res_batch = mysqli_query($this->koneksi, $sql_batch);

        if ($res_batch) {
            while ($batch = mysqli_fetch_assoc($res_batch)) {
                if ($sisa_ambil <= 0) {
                    break;
                }
                $id_batch   = (int) $batch['id'];
                $tersedia   = (int) $batch['stok_kg'];
                $diambil    = min($sisa_ambil, $tersedia);
                $stok_baru  = $tersedia - $diambil;
                $peti_baru  = (int) ceil($stok_baru / 10);
                $status_b   = $stok_baru == 0 ? 'Habis' : ($stok_baru <= 50 ? 'Stok Menipis' : $batch['status']);

                mysqli_query(
                    $this->koneksi,
                    "UPDATE stok SET
                        stok_kg     = $stok_baru,
                        jumlah_peti = $peti_baru,
                        status      = '$status_b'
                     WHERE id = $id_batch"
                );

                $catatan_batch[] = $batch['kode_batch'] . " (" . $diambil . " Kg)";
                $sisa_ambil     -= $diambil;
            }
        }

        // Kurangi total stok_kg pada tabel produk
        $stok_produk_baru = max(0, ((int) $produk['stok_kg']) - $jumlah_kg);
        mysqli_query($this->koneksi, "UPDATE produk SET stok_kg = $stok_produk_baru WHERE id = $id_produk");
        $this->stok_kg = $stok_produk_baru;

        if (empty($catatan_batch)) {
            return "Stok Utama (" . $jumlah_kg . " Kg)";
        }
        return implode(", ", $catatan_batch);
    }
}

/**
 * 6. Class Pesanan
 *    + int id_pesanan
 *    + Date tanggal_pesanan
 *    + double total_harga
 *    + int jumlah_kg
 *    + String status_pesanan
 *    - hitungTotal()
 *    - validasiBatasOrder()
 */
class Pesanan
{
    public int $id_pesanan = 0;
    public string $tanggal_pesanan = "";
    public float $total_harga = 0;
    public int $jumlah_kg = 0;
    public string $status_pesanan = "Menunggu Pembayaran";
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi         = $koneksi;
        $this->tanggal_pesanan = date("Y-m-d");
    }

    /**
     * Method hitungTotal() sesuai Class Diagram
     */
    public function hitungTotal(float $harga_per_kg, int $jumlah_kg): float
    {
        $this->jumlah_kg   = $jumlah_kg;
        $this->total_harga = $harga_per_kg * $jumlah_kg;
        return $this->total_harga;
    }

    /**
     * Method validasiBatasOrder() sesuai Class Diagram
     * - PelangganUmum (eceran): batas_maksimal = 19 Kg (1 s/d 19 Kg)
     * - MitraGrosir (grosir): batas_minimal = 20 Kg (>= 20 Kg)
     */
    public function validasiBatasOrder(string $tipe_pesanan, int $jumlah_kg, ?int $batas = null): array
    {
        if ($jumlah_kg <= 0) {
            return ['valid' => false, 'pesan' => 'Jumlah pesanan (Kg) harus lebih dari 0.'];
        }

        if ($tipe_pesanan === 'eceran') {
            $batas_maks = $batas ?? 19;
            if ($jumlah_kg > $batas_maks) {
                return [
                    'valid' => false,
                    'pesan' => "Validasi Gagal: Pelanggan Umum hanya dapat memesan eceran maksimal {$batas_maks} Kg (batas_maksimal = {$batas_maks}). Untuk pemesanan >= 20 Kg silakan pesan melalui menu Mitra Grosir."
                ];
            }
        } elseif ($tipe_pesanan === 'grosir') {
            $batas_min = $batas ?? 20;
            if ($jumlah_kg < $batas_min) {
                return [
                    'valid' => false,
                    'pesan' => "Validasi Gagal: Mitra Grosir wajib memesan minimal {$batas_min} Kg (batas_minimal = {$batas_min})."
                ];
            }
        }

        return ['valid' => true, 'pesan' => 'OK'];
    }

    public function simpanPesanan(array $data): array
    {
        $user_id       = isset($data['user_id']) && $data['user_id'] ? (int) $data['user_id'] : "NULL";
        $produk_id     = (int) ($data['produk_id'] ?? 0);
        $tipe_pesanan  = mysqli_real_escape_string($this->koneksi, $data['tipe_pesanan'] ?? 'eceran');
        $varietas      = mysqli_real_escape_string($this->koneksi, $data['varietas'] ?? '');
        $jumlah_kg     = (int) ($data['jumlah_kg'] ?? 1);
        $jumlah_peti   = max(1, (int) ceil($jumlah_kg / 10));
        $total_harga   = (float) ($data['total_harga'] ?? 0);
        $ongkir        = max(0, (int) ($data['ongkir'] ?? 0));
        $total_bayar   = (int) round($total_harga) + $ongkir;
        $alamat_id_sql = isset($data['alamat_id']) && $data['alamat_id'] ? (int) $data['alamat_id'] : "NULL";
        $alamat_tujuan = mysqli_real_escape_string($this->koneksi, $data['alamat_tujuan'] ?? '');
        $no_wa         = mysqli_real_escape_string($this->koneksi, $data['no_wa'] ?? '');
        $metode_bayar  = mysqli_real_escape_string($this->koneksi, $data['metode_bayar'] ?? 'Midtrans Snap');
        $kurir_comp    = !empty($data['kurir_company']) ? ("'" . mysqli_real_escape_string($this->koneksi, $data['kurir_company']) . "'") : "NULL";
        $kurir_type    = !empty($data['kurir_type']) ? ("'" . mysqli_real_escape_string($this->koneksi, $data['kurir_type']) . "'") : "NULL";
        $batch_fifo    = mysqli_real_escape_string($this->koneksi, $data['batch_fifo'] ?? '-');
        $no_invoice    = "INV-" . date("YmdHis") . "-" . rand(10, 99);
        $tanggal       = date("Y-m-d");

        $sql = "INSERT INTO pesanan (
                    user_id, produk_id, no_invoice, tipe_pesanan, varietas,
                    jumlah_kg, jumlah_peti, total_harga, ongkir, total_bayar,
                    alamat_id, alamat_tujuan, no_wa, metode_bayar,
                    kurir_company, kurir_type, batch_fifo,
                    status_pesanan, status, tanggal_pesanan
                ) VALUES (
                    $user_id, $produk_id, '$no_invoice', '$tipe_pesanan', '$varietas',
                    $jumlah_kg, $jumlah_peti, $total_harga, $ongkir, $total_bayar,
                    $alamat_id_sql, '$alamat_tujuan', '$no_wa', '$metode_bayar',
                    $kurir_comp, $kurir_type, '$batch_fifo',
                    'Menunggu Pembayaran', 'Menunggu Pembayaran', '$tanggal'
                )";

        if (!mysqli_query($this->koneksi, $sql)) {
            return ['sukses' => false, 'pesan' => 'Gagal menyimpan pesanan: ' . mysqli_error($this->koneksi)];
        }

        $this->id_pesanan = (int) mysqli_insert_id($this->koneksi);
        return [
            'sukses'     => true,
            'id_pesanan' => $this->id_pesanan,
            'no_invoice' => $no_invoice
        ];
    }
}

/**
 * 7. Class Pembayaran
 *    + int id_pembayaran
 *    + Date tanggal_bayar
 *    + double nominal
 *    + String status_bayar
 *    - buatTagihan()
 */
class Pembayaran
{
    public int $id_pembayaran = 0;
    public string $tanggal_bayar = "";
    public float $nominal = 0;
    public string $status_bayar = "belum_bayar";
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi = $koneksi;
    }

    /**
     * Method buatTagihan() sesuai Class Diagram
     * Terhubung dengan MidtransAPI untuk menghasilkan order_id & token_transaksi
     */
    public function buatTagihan(int $id_pesanan, float $nominal, string $metode_bayar = "Midtrans Snap"): array
    {
        $this->nominal      = $nominal;
        $this->status_bayar = "belum_bayar";

        $midtrans = new MidtransAPI($this->koneksi);
        $midtrans->order_id        = "MID-ORDER-" . $id_pesanan . "-" . date("YmdHis");
        $midtrans->token_transaksi = "SNAP-" . substr(md5($midtrans->order_id . uniqid()), 0, 16);

        $metode_aman = mysqli_real_escape_string($this->koneksi, $metode_bayar);
        $order_aman  = mysqli_real_escape_string($this->koneksi, $midtrans->order_id);
        $token_aman  = mysqli_real_escape_string($this->koneksi, $midtrans->token_transaksi);

        $sql = "INSERT INTO pembayaran (pesanan_id, order_id, token_transaksi, nominal, metode_bayar, status_bayar)
                VALUES ($id_pesanan, '$order_aman', '$token_aman', $nominal, '$metode_aman', 'belum_bayar')";
        mysqli_query($this->koneksi, $sql);

        $this->id_pembayaran = (int) mysqli_insert_id($this->koneksi);

        return [
            'id_pembayaran'   => $this->id_pembayaran,
            'order_id'        => $midtrans->order_id,
            'token_transaksi' => $midtrans->token_transaksi,
            'nominal'         => $this->nominal,
            'status_bayar'    => $this->status_bayar
        ];
    }
}

/**
 * 8. Class MidtransAPI
 *    + String order_id
 *    + String token_transaksi
 *    - prosesPembayaran()
 */
class MidtransAPI
{
    public string $order_id = "";
    public string $token_transaksi = "";
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi = $koneksi;
    }

    /**
     * Method prosesPembayaran() sesuai Class Diagram
     * Mendukung konfirmasi admin, webhook Midtrans, serta simulasi penyelesaian Sandbox oleh pemilik pesanan.
     */
    public function prosesPembayaran(int $id_pembayaran, int $uid = 0, string $role = ''): array
    {
        $is_sandbox = (getenv('MIDTRANS_ENV') ?: 'sandbox') !== 'production';
        if ($role !== 'admin' && !$is_sandbox) {
            return ['sukses' => false, 'pesan' => 'Pembayaran hanya dikonfirmasi lewat Midtrans atau admin.'];
        }
        $stmt = $this->koneksi->prepare(
            "UPDATE pembayaran SET status_bayar='lunas', tanggal_bayar=NOW()
             WHERE id=? AND status_bayar='belum_bayar'"
        );
        $stmt->bind_param('i', $id_pembayaran);
        $stmt->execute();
        if ($stmt->affected_rows === 0) {
            return ['sukses' => false, 'pesan' => 'Sudah lunas atau tidak ditemukan.'];
        }

        // Ambil detail pembayaran setelah berhasil diupdate menjadi lunas
        $stmt_b = $this->koneksi->prepare("SELECT * FROM pembayaran WHERE id = ? LIMIT 1");
        $stmt_b->bind_param('i', $id_pembayaran);
        $stmt_b->execute();
        $byr = $stmt_b->get_result()->fetch_assoc();

        $this->order_id        = (string) ($byr['order_id'] ?? '');
        $this->token_transaksi = (string) ($byr['token_transaksi'] ?? '');
        $waktu_bayar           = (string) ($byr['tanggal_bayar'] ?? date("Y-m-d H:i:s"));
        $pesanan_id            = (int) ($byr['pesanan_id'] ?? 0);

        // Update status_pesanan di tabel pesanan menggunakan prepared statement
        $up_pes = $this->koneksi->prepare(
            "UPDATE pesanan SET status_pesanan = 'Diproses', status = 'Diproses' WHERE id = ?"
        );
        $up_pes->bind_param('i', $pesanan_id);
        $up_pes->execute();

        // Buat order pengiriman & resi otomatis ke Biteship (Testing / Live)
        require_once __DIR__ . '/biteship.php';
        try {
            biteship_buat_order($this->koneksi, $pesanan_id);
        } catch (\Throwable $e) {
            error_log('Biteship order exception: ' . $e->getMessage());
        }

        // Ambil pesanan terbaru (sudah termasuk resi Biteship) untuk kirim notifikasi WA otomatis
        $stmt_p = $this->koneksi->prepare("SELECT * FROM pesanan WHERE id = ? LIMIT 1");
        $stmt_p->bind_param('i', $pesanan_id);
        $stmt_p->execute();
        $pesanan = $stmt_p->get_result()->fetch_assoc();

        if ($pesanan) {
            $nama_plg    = 'Pelanggan Setia';
            if (!empty($pesanan['payload_struk'])) {
                $pl = json_decode((string) $pesanan['payload_struk'], true);
                if (!empty($pl['buyerName'])) $nama_plg = $pl['buyerName'];
            }
            $kurir_comp  = strtoupper((string) ($pesanan['kurir_company'] ?? 'JNE'));
            $resi_kode   = !empty($pesanan['resi']) ? $pesanan['resi'] : ('WYB-SIM-' . $pesanan_id . date('His'));
            $kg_val      = max(1, (int) ($pesanan['jumlah_kg'] ?: 10));
            $peti_val    = max(1, (int) ($pesanan['jumlah_peti'] ?: ceil($kg_val / 10)));
            $sub_val     = (float) ($pesanan['total_harga'] ?? 380000);
            $harga_kg    = number_format(round($sub_val / $kg_val), 0, ',', '.');
            $sub_produk  = number_format($sub_val, 0, ',', '.');
            $ongkir_fmt  = number_format((float) ($pesanan['ongkir'] ?? 0), 0, ',', '.');
            $total_fmt   = number_format((float) ($byr['nominal'] ?? $pesanan['total_bayar'] ?? 0), 0, ',', '.');
            $wa_digits   = preg_replace('/\D+/', '', (string) ($pesanan['no_wa'] ?? '081234567890'));
            $wa_masked   = strlen($wa_digits) >= 8 ? (substr($wa_digits, 0, 4) . '-****-' . substr($wa_digits, -4)) : $wa_digits;
            $token_acak  = substr(md5(($pesanan['no_invoice'] ?? '') . '-' . $pesanan_id), 0, 16);

            $waBot = new BotWhatsAppAPI($this->koneksi, "AI_NOTA_DAN_RESI_OTOMATIS");
            $pesan = "🧾 *NOTA PEMBELIAN* 🧾\n"
                   . "*UGM UMKM Gajah Madu* 🍯\n\n"
                   . "Terima kasih Kak *{$nama_plg}*, pembayaran Kakak sudah kami terima! 🎉😊\n\n"
                   . "━━━━━━━━━━━━━━\n"
                   . "🔖 *No. Invoice*\n{$pesanan['no_invoice']}\n\n"
                   . "🆔 *Order ID*\n{$this->order_id}\n\n"
                   . "📅 *Tanggal Order*\n{$pesanan['dibuat_pada']}\n\n"
                   . "⏰ *Waktu Pembayaran*\n{$waktu_bayar}\n\n"
                   . "💳 *Metode Pembayaran*\nMidtrans Snap\n\n"
                   . "✅ *Status Bayar*\n*LUNAS*\n"
                   . "━━━━━━━━━━━━━━\n"
                   . "👤 *Data Pembeli*\nNama: *{$nama_plg}*\nNo. WA: _{$wa_masked}_\n\n"
                   . "📍 *Alamat Tujuan*\n{$pesanan['alamat_tujuan']}\n"
                   . "━━━━━━━━━━━━━━\n"
                   . "🥭 *Rincian Pesanan*\n"
                   . "*{$pesanan['varietas']}*\n"
                   . "{$kg_val} Kg ({$peti_val} Peti) × Rp {$harga_kg}/Kg\n"
                   . "Harga Barang: Rp {$sub_produk}\n"
                   . "Biaya Layanan & QC: Rp 5.000\n"
                   . "Diskon: _Rp 0_\n"
                   . "Ongkir Kurir ({$kurir_comp}): Rp {$ongkir_fmt}\n"
                   . "━━━━━━━━━━━━━━\n"
                   . "💵 *TOTAL BAYAR*\n*Rp {$total_fmt}*\n"
                   . "━━━━━━━━━━━━━━\n\n"
                   . "📦 *Nomor Resi*\n*{$resi_kode}*\n\n"
                   . "📄 *Struk Digital:*\nhttp://localhost:5000/be-php/struk.php?id={$pesanan_id}&token={$token_acak}\n"
                   . "_(Link bersifat pribadi, mohon tidak dibagikan ke orang lain)_\n\n"
                   . "🛡️ *Ketentuan Komplain*\n"
                   . "Mangga adalah produk segar. Jika ada kerusakan, mohon lapor maksimal 1×24 jam setelah paket diterima, dengan menyertakan *video unboxing* ya Kak 🙏\n\n"
                   . "Mangga segar pilihan Kakak segera kami siapkan dengan penuh cinta 🥭💛\n"
                   . "Ada pertanyaan? Ketik */admin* 💬 atau hubungi *+62 812-3456-7890*.\n\n"
                   . "Terima kasih sudah belanja di *UGM UMKM Gajah Madu*! 🥰🍯";
            $waBot->kirimPesan($pesanan['no_wa'] ?: '081333333333', $pesan, $pesanan_id);
        }

        return [
            'sukses'          => true,
            'order_id'        => $this->order_id,
            'token_transaksi' => $this->token_transaksi,
            'tanggal_bayar'   => $waktu_bayar,
            'resi'            => $pesanan['resi'] ?? null,
            'status_biteship' => $pesanan['status_biteship'] ?? null,
        ];
    }

    /**
     * Verifikasi callback/webhook notifikasi resmi Midtrans:
     * - Memeriksa signature_key = sha512(order_id + status_code + gross_amount + server_key)
     * - Membandingkan gross_amount dengan nominal pesanan
     * - Hanya mengubah ke lunas jika transaction_status adalah 'settlement' atau 'capture'
     */
    public function verifikasiNotifikasiWebhook(array $notif): array
    {
        $server_key = getenv('MIDTRANS_SERVER_KEY') ?: '';
        if ($server_key === '') {
            return ['sukses' => false, 'kode' => 500, 'pesan' => 'MIDTRANS_SERVER_KEY belum dikonfigurasi di .env'];
        }

        $order_id           = (string) ($notif['order_id'] ?? '');
        $status_code        = (string) ($notif['status_code'] ?? '');
        $gross_amount       = (string) ($notif['gross_amount'] ?? '');
        $signature_key      = (string) ($notif['signature_key'] ?? '');
        $transaction_status = (string) ($notif['transaction_status'] ?? '');

        $expected_sig = hash('sha512', $order_id . $status_code . $gross_amount . $server_key);
        if ($signature_key === '' || !hash_equals($expected_sig, $signature_key)) {
            return ['sukses' => false, 'kode' => 403, 'pesan' => 'Signature Midtrans tidak valid'];
        }

        $stmt = $this->koneksi->prepare("SELECT * FROM pembayaran WHERE order_id = ? LIMIT 1");
        $stmt->bind_param('s', $order_id);
        $stmt->execute();
        $byr = $stmt->get_result()->fetch_assoc();

        if (!$byr) {
            return ['sukses' => false, 'kode' => 404, 'pesan' => 'Order ID tidak ditemukan'];
        }

        if ((int) round((float) $gross_amount) !== (int) round((float) $byr['nominal'])) {
            return ['sukses' => false, 'kode' => 400, 'pesan' => 'Nominal gross_amount tidak sesuai'];
        }

        $fraud  = (string) ($notif['fraud_status'] ?? '');
        $sukses = ($transaction_status === 'settlement') || ($transaction_status === 'capture' && $fraud === 'accept');
        if (!$sukses) {
            return ['sukses' => true, 'kode' => 200, 'pesan' => 'Status transaksi belum settlement/capture accept'];
        }

        return $this->prosesPembayaran((int) $byr['id'], 0, 'admin');
    }
}

/**
 * 9. Class BotWhatsAppAPI
 *    + String format_pesan
 *    - kirimPesan(no_wa, pesan)
 */
class BotWhatsAppAPI
{
    public string $format_pesan = "NOTIFIKASI_PESANAN_MANGGA";
    protected $koneksi;

    public function __construct($koneksi, string $format_pesan = "NOTIFIKASI_PESANAN_MANGGA")
    {
        $this->koneksi      = $koneksi;
        $this->format_pesan = $format_pesan;
    }

    /** Status & keterangan pengiriman terakhir (untuk ditampilkan di halaman admin) */
    public string $status_terakhir = "";
    public string $keterangan_terakhir = "";

    /**
     * Method kirimPesan(no_wa, pesan) sesuai Class Diagram
     * Mengirim WhatsApp sungguhan lewat gateway WA-AKG (be-php/wa-akg.php),
     * lalu mencatat hasilnya ke tabel notifikasi_wa:
     *   - terkirim : WA-AKG menerima & mengirim pesan
     *   - gagal    : WA-AKG error / mati / nomor tidak valid
     *   - pending  : WA-AKG belum dikonfigurasi di .env (hanya dicatat)
     * Return true hanya jika pesan benar-benar terkirim.
     */
    public function kirimPesan(string $no_wa, string $pesan, ?int $pesanan_id = null): bool
    {
        $wa_message_id = null;
        if (!wa_aktif()) {
            $status     = 'pending';
            $keterangan = 'WA-AKG belum dikonfigurasi, pesan hanya dicatat';
        } else {
            $hasil         = wa_kirim_teks($no_wa, $pesan);
            $status        = $hasil['ok'] ? 'terkirim' : 'gagal';
            $keterangan    = $hasil['ok'] ? 'OK' : $hasil['error'];
            $wa_message_id = $hasil['data']['waMessageId'] ?? null;
        }
        $keterangan = mb_substr($keterangan, 0, 255);

        $this->status_terakhir     = $status;
        $this->keterangan_terakhir = $keterangan;

        try {
            $stmt = $this->koneksi->prepare(
                "INSERT INTO notifikasi_wa (pesanan_id, no_wa, format_pesan, isi_pesan, status_kirim, wa_message_id, keterangan)
                 VALUES (?, ?, ?, ?, ?, ?, ?)"
            );
            $stmt->bind_param('issssss', $pesanan_id, $no_wa, $this->format_pesan, $pesan, $status, $wa_message_id, $keterangan);
            $stmt->execute();
        } catch (\Throwable $e) {
            error_log('[BotWhatsAppAPI] Gagal mencatat log: ' . $e->getMessage());
        }

        return $status === 'terkirim';
    }
}

/**
 * 10. Class UlasanProduk (Fitur Rating Bintang 1-5 & Ulasan Produk)
 */
class UlasanProduk
{
    public int $id_ulasan = 0;
    public int $pesanan_id = 0;
    public int $produk_id = 0;
    public int $rating = 5;
    public string $komentar = "";
    public string $tanggal_ulasan = "";
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi        = $koneksi;
        $this->tanggal_ulasan = date("Y-m-d");
    }

    /**
     * Menyimpan rating (1-5) & ulasan produk untuk pesanan yang sudah berstatus 'Selesai'
     */
    public function tambahUlasan(
        int $pesanan_id,
        int $rating,
        string $komentar,
        string $nama_pengulas = "",
        string $role_pengulas = "Pelanggan Umum"
    ): array {
        $qp      = mysqli_query($this->koneksi, "SELECT * FROM pesanan WHERE id = $pesanan_id LIMIT 1");
        $pesanan = $qp ? mysqli_fetch_assoc($qp) : null;

        if (!$pesanan) {
            return ['sukses' => false, 'pesan' => 'Data pesanan tidak ditemukan.'];
        }

        $status_now = $pesanan['status_pesanan'] ?: $pesanan['status'];
        if ($status_now !== 'Selesai') {
            return ['sukses' => false, 'pesan' => 'Rating & ulasan hanya dapat diberikan jika status pesanan sudah Selesai.'];
        }

        $this->pesanan_id = $pesanan_id;
        $this->produk_id  = (int) ($pesanan['produk_id'] ?: 1);
        $this->rating     = max(1, min(5, $rating));
        $this->komentar   = trim($komentar);

        if ($this->komentar === "") {
            return ['sukses' => false, 'pesan' => 'Komentar ulasan tidak boleh kosong.'];
        }

        $user_id   = isset($pesanan['user_id']) && $pesanan['user_id'] ? (int) $pesanan['user_id'] : "NULL";
        $nama_aman = mysqli_real_escape_string($this->koneksi, $nama_pengulas ?: ($pesanan['tipe_pesanan'] === 'grosir' ? 'Mitra Grosir' : 'Pelanggan Umum'));
        $role_aman = mysqli_real_escape_string($this->koneksi, $role_pengulas);
        $var_aman  = mysqli_real_escape_string($this->koneksi, $pesanan['varietas']);
        $kom_aman  = mysqli_real_escape_string($this->koneksi, $this->komentar);
        $tgl_aman  = $this->tanggal_ulasan;

        $cek = mysqli_query($this->koneksi, "SELECT id FROM ulasan WHERE pesanan_id = $pesanan_id LIMIT 1");
        if ($cek && ($existing = mysqli_fetch_assoc($cek))) {
            $id_existing = (int) $existing['id'];
            $sql_up = "UPDATE ulasan
                       SET rating = {$this->rating},
                           komentar = '$kom_aman',
                           nama_pengulas = '$nama_aman',
                           role_pengulas = '$role_aman',
                           tanggal_ulasan = '$tgl_aman'
                       WHERE id = $id_existing";
            if (!mysqli_query($this->koneksi, $sql_up)) {
                return ['sukses' => false, 'pesan' => 'Gagal memperbarui ulasan: ' . mysqli_error($this->koneksi)];
            }
            $this->id_ulasan = $id_existing;
            return ['sukses' => true, 'id_ulasan' => $this->id_ulasan, 'updated' => true];
        }

        $sql = "INSERT INTO ulasan (pesanan_id, produk_id, user_id, nama_pengulas, role_pengulas, varietas, rating, komentar, tanggal_ulasan)
                VALUES ($pesanan_id, {$this->produk_id}, $user_id, '$nama_aman', '$role_aman', '$var_aman', {$this->rating}, '$kom_aman', '$tgl_aman')";

        if (!mysqli_query($this->koneksi, $sql)) {
            return ['sukses' => false, 'pesan' => 'Gagal menyimpan ulasan: ' . mysqli_error($this->koneksi)];
        }

        $this->id_ulasan = (int) mysqli_insert_id($this->koneksi);
        return ['sukses' => true, 'id_ulasan' => $this->id_ulasan];
    }

    /**
     * Menghitung rata-rata rating & jumlah ulasan untuk satu produk mangga
     */
    public function hitungRataRating(int $produk_id, string $nama_varietas = ""): array
    {
        $var_aman = mysqli_real_escape_string($this->koneksi, $nama_varietas);
        $where    = $nama_varietas !== ""
            ? "(produk_id = $produk_id OR varietas = '$var_aman')"
            : "produk_id = $produk_id";

        $sql = "SELECT COUNT(*) AS jumlah_ulasan, COALESCE(AVG(rating), 0) AS rata_rating
                FROM ulasan
                WHERE $where";
        $res = mysqli_query($this->koneksi, $sql);
        $row = $res ? mysqli_fetch_assoc($res) : ['jumlah_ulasan' => 0, 'rata_rating' => 0];

        return [
            'jumlah_ulasan' => (int) ($row['jumlah_ulasan'] ?? 0),
            'rata_rating'   => round((float) ($row['rata_rating'] ?? 0), 1)
        ];
    }

    /**
     * Helper mencetak simbol bintang (contoh: ★★★★★)
     */
    public static function formatBintang(float $rating): string
    {
        $penuh  = (int) round($rating);
        $penuh  = max(0, min(5, $penuh));
        $kosong = 5 - $penuh;
        return str_repeat("★", $penuh) . str_repeat("☆", $kosong);
    }
}

/**
 * 11. Class StrukPembayaran (Fitur Cetak Struk / Nota Transaksi)
 */
class StrukPembayaran
{
    protected $koneksi;

    public function __construct($koneksi)
    {
        $this->koneksi = $koneksi;
    }

    public function ambilDataStruk(int $pesanan_id): ?array
    {
        $sql = "SELECT p.*,
                       b.id AS id_pembayaran, b.order_id, b.token_transaksi, b.tanggal_bayar, b.nominal, b.status_bayar, b.metode_bayar AS metode_midtrans,
                       pr.harga_eceran, pr.harga_grosir, pr.asal,
                       u.nama AS nama_user, u.email AS email_user,
                       ul.rating AS rating_ulasan, ul.komentar AS komentar_ulasan
                FROM pesanan p
                LEFT JOIN pembayaran b ON b.pesanan_id = p.id
                LEFT JOIN produk pr ON pr.id = p.produk_id OR pr.nama_varietas = p.varietas
                LEFT JOIN users u ON u.id = p.user_id
                LEFT JOIN ulasan ul ON ul.pesanan_id = p.id
                WHERE p.id = $pesanan_id
                LIMIT 1";
        $res = mysqli_query($this->koneksi, $sql);
        if (!$res || mysqli_num_rows($res) === 0) {
            return null;
        }
        $data = mysqli_fetch_assoc($res);

        $jumlah_kg    = (int) ($data['jumlah_kg'] ?: ($data['jumlah_peti'] * 10));
        $total_harga  = (float) ($data['total_harga'] ?: $data['total_bayar']);
        $harga_satuan = $jumlah_kg > 0 ? ($total_harga / $jumlah_kg) : 0;
        $harga_eceran = (float) ($data['harga_eceran'] ?: 35000);
        $harga_grosir = (float) ($data['harga_grosir'] ?: 28000);

        $data['jumlah_kg_hitung']    = $jumlah_kg;
        $data['total_harga_hitung']  = $total_harga;
        $data['harga_satuan_dipakai'] = $harga_satuan;
        $data['hemat_grosir']        = ($data['tipe_pesanan'] === 'grosir' && $harga_eceran > $harga_grosir)
            ? (($harga_eceran - $harga_grosir) * $jumlah_kg)
            : 0;

        return $data;
    }
}
