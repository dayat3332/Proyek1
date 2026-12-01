<?php
include "koneksi.php";

$email_awal  = trim($_GET['email'] ?? '');
$nama_awal   = trim($_GET['nama'] ?? '');
$from_google = isset($_GET['from_google']) && $_GET['from_google'] == '1';

if (isset($_POST['daftar'])) {
    $nama           = mysqli_real_escape_string($koneksi, trim($_POST['nama'] ?? ''));
    $email          = mysqli_real_escape_string($koneksi, trim($_POST['email'] ?? ''));
    $no_wa          = mysqli_real_escape_string($koneksi, trim($_POST['no_wa'] ?? ''));
    $kota           = mysqli_real_escape_string($koneksi, trim($_POST['kota'] ?? 'Indonesia'));
    $role           = mysqli_real_escape_string($koneksi, $_POST['role'] ?? 'user');
    $password       = password_hash($_POST['password'] ?? '123456', PASSWORD_DEFAULT);
    $nama_usaha     = mysqli_real_escape_string($koneksi, trim($_POST['nama_usaha'] ?? ('Mitra Usaha ' . ($_POST['nama'] ?? ''))));
    $jenis_dokumen  = mysqli_real_escape_string($koneksi, strtoupper(trim($_POST['jenis_dokumen'] ?? 'KTP')));
    $nomor_dokumen  = mysqli_real_escape_string($koneksi, trim($_POST['nomor_dokumen'] ?? ''));

    $batas_maksimal = ($role === 'user') ? 19 : 0;
    $batas_minimal  = ($role === 'mitra') ? 20 : 0;

    $cek = mysqli_query($koneksi, "SELECT id FROM users WHERE email = '$email' LIMIT 1");
    if ($cek && mysqli_num_rows($cek) > 0) {
        $error = "Email $email sudah terdaftar. Silakan langsung Login.";
    } else {
        $nama_file_ktp = null;
        if ($role === 'mitra') {
            if (empty($_FILES['foto_ktp_nib']['tmp_name']) || !is_uploaded_file($_FILES['foto_ktp_nib']['tmp_name'])) {
                $error = "Pendaftaran Mitra Grosir wajib mengunggah Foto KTP atau NIB.";
            } else {
                $tmp     = $_FILES['foto_ktp_nib']['tmp_name'];
                $mime    = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
                $ext_map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
                if (!isset($ext_map[$mime])) {
                    $error = "Format file KTP/NIB harus berupa gambar JPG, PNG, atau WEBP.";
                } else {
                    $dir_ktp = dirname(__DIR__) . '/storage/ktp';
                    if (!is_dir($dir_ktp)) {
                        @mkdir($dir_ktp, 0775, true);
                    }
                    $nama_file_ktp = strtolower($jenis_dokumen) . '_mitra_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext_map[$mime];
                    move_uploaded_file($tmp, $dir_ktp . '/' . $nama_file_ktp);
                }
            }
        }

        if (!isset($error)) {
            $sql = "INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal, status)
                    VALUES ('$nama', '$email', '$password', '$no_wa', '$no_wa', '$kota', '$role', $batas_maksimal, $batas_minimal, 'aktif')";

            if (mysqli_query($koneksi, $sql)) {
                $id_baru = (int) mysqli_insert_id($koneksi);

                if ($role === 'mitra') {
                    $dok_label = trim($jenis_dokumen . ($nomor_dokumen !== '' ? " ($nomor_dokumen)" : ''));
                    $ktp_aman  = mysqli_real_escape_string($koneksi, (string) $nama_file_ktp);
                    mysqli_query(
                        $koneksi,
                        "INSERT INTO mitra (user_id, nama_usaha, pic, email, no_hp, kota, kuota_mingguan, dokumen, foto_ktp, batas_minimal, status_verifikasi, status)
                         VALUES ($id_baru, '$nama_usaha', '$nama', '$email', '$no_wa', '$kota', '2,5 Ton / Minggu', '$dok_label', '$ktp_aman', 20, 'disetujui', 'verified')"
                    );
                }

                $_SESSION['user'] = [
                    'id_pengguna' => $id_baru,
                    'nama'        => $_POST['nama'],
                    'email'       => $_POST['email'],
                    'no_wa'       => $_POST['no_wa'],
                    'role'        => $role
                ];

                header("Location: login.php?pesan=terdaftar");
                exit;
            } else {
                $error = "Gagal mendaftarkan akun: " . mysqli_error($koneksi);
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Register Pengguna Baru - UGM Gajah Madu</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="container" style="max-width: 560px;">
    <a href="login.php">&larr; Kembali ke Halaman Login</a>
    <h1>Register Akun Baru</h1>

    <?php if ($from_google) { ?>
        <div class="pesan gagal">
            <b>Pemberitahuan Google Auth:</b> Akun Google (<b><?php echo htmlspecialchars($email_awal); ?></b>) belum terdaftar di database. Silakan pilih <b>Role</b> dan lengkapi pendaftaran di bawah ini terlebih dahulu!
        </div>
    <?php } ?>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post" enctype="multipart/form-data" id="phpRegisterForm">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Pilih Role Akun</label>
            <select name="role" id="selectRolePhp" required>
                <option value="user">Pelanggan Umum (Harga Eceran • maks. 19 Kg)</option>
                <option value="mitra">Mitra Grosir / Reseller (Harga Khusus Grosir • min. 20 Kg)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Nama Lengkap</label>
            <input type="text" name="nama" value="<?php echo htmlspecialchars($nama_awal); ?>" placeholder="Nama Lengkap Anda" required>
        </div>
        <div class="form-group">
            <label>Email (Google / Aktif)</label>
            <input type="email" name="email" value="<?php echo htmlspecialchars($email_awal); ?>" placeholder="contoh@gmail.com" required>
        </div>
        <div class="form-group">
            <label>Nomor WhatsApp (<code>no_wa</code>)</label>
            <input type="text" name="no_wa" placeholder="Contoh: 081234567890" required>
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota" placeholder="Contoh: Yogyakarta" required>
        </div>
        <div class="form-group">
            <label>Buat Password</label>
            <input type="password" name="password" placeholder="Minimal 6 karakter" required>
        </div>

        <!-- Langkah 2 Khusus Mitra Grosir (Muncul setelah setuju pop-up persyaratan) -->
        <div id="mitraUploadBoxPhp" style="display:none; background:#f0fdf4; border:1.5px solid #86efac; border-radius:8px; padding:14px; margin-bottom:15px;">
            <b style="color:#15803d;">✅ Persyaratan Mitra Disetujui • Langkah 2: Upload KTP atau NIB</b>
            <div class="form-group" style="margin-top:10px;">
                <label>Nama Usaha / Toko Reseller</label>
                <input type="text" name="nama_usaha" id="inpNamaUsahaPhp" placeholder="Contoh: Toko Buah Segar Jaya">
            </div>
            <div class="form-group">
                <label>Pilih Jenis Dokumen</label>
                <select name="jenis_dokumen">
                    <option value="KTP">Foto KTP Penanggung Jawab</option>
                    <option value="NIB">Dokumen / Foto NIB</option>
                </select>
            </div>
            <div class="form-group">
                <label>Nomor NIK KTP / Nomor NIB</label>
                <input type="text" name="nomor_dokumen" id="inpNomorDokPhp" placeholder="16 digit NIK / Nomor NIB">
            </div>
            <div class="form-group">
                <label>Upload Foto KTP atau NIB (JPG / PNG)</label>
                <input type="file" name="foto_ktp_nib" id="inpFileKtpPhp" accept="image/jpeg,image/png,image/webp">
            </div>
        </div>

        <button type="submit" name="daftar" style="width: 100%; padding: 10px;">Daftar Sekarang</button>
    </form>

    <p style="text-align: center; margin-top: 15px; font-size: 14px;">
        Sudah punya akun? <a href="login.php"><b>Login di sini</b></a>
    </p>
</div>

<!-- Pop-up Persyaratan Mitra Grosir -->
<div id="modalSyaratMitraPhp" style="display:none; position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:999; align-items:center; justify-content:center; padding:16px;">
    <div style="background:#fff; max-width:480px; width:100%; border-radius:10px; padding:20px; box-shadow:0 20px 40px rgba(0,0,0,0.2);">
        <h3 style="margin-top:0; color:#15803d;">Langkah 1: Persyaratan Mitra Grosir / Reseller</h3>
        <p style="font-size:13px; color:#555;">Centang ketiga persyaratan kemitraan berikut untuk melanjutkan ke tahap upload KTP/NIB:</p>
        <label style="display:flex; gap:8px; align-items:flex-start; margin:10px 0; font-size:13px;">
            <input type="checkbox" class="chk-syarat-php">
            <span>1. Bersedia memenuhi minimal pemesanan grosir <b>20 Kg (2 Peti)</b> per transaksi untuk harga khusus Reseller.</span>
        </label>
        <label style="display:flex; gap:8px; align-items:flex-start; margin:10px 0; font-size:13px;">
            <input type="checkbox" class="chk-syarat-php">
            <span>2. Bersedia melampirkan foto <b>KTP Penanggung Jawab</b> atau <b>NIB</b> yang asli.</span>
        </label>
        <label style="display:flex; gap:8px; align-items:flex-start; margin:10px 0; font-size:13px;">
            <input type="checkbox" class="chk-syarat-php">
            <span>3. Menyetujui standar kualitas penyimpanan &amp; prosedur distribusi PT UGM Gajah Madu Indonesia.</span>
        </label>
        <div id="warnSyaratPhp" style="display:none; color:#c0392b; font-size:12px; font-weight:bold; margin-bottom:10px;">⚠️ Harap centang semua persyaratan di atas.</div>
        <div style="display:flex; justify-content:space-between; gap:10px; margin-top:14px;">
            <button type="button" id="btnBatalSyaratPhp" class="abu" style="padding:8px 14px;">Batal (Pelanggan Biasa)</button>
            <button type="button" id="btnNextSyaratPhp" style="padding:8px 16px;">Setuju &amp; Next (Upload KTP/NIB) &rarr;</button>
        </div>
    </div>
</div>

<script>
(function () {
    var selRole = document.getElementById('selectRolePhp');
    var modal = document.getElementById('modalSyaratMitraPhp');
    var box = document.getElementById('mitraUploadBoxPhp');
    var warn = document.getElementById('warnSyaratPhp');
    var chks = document.querySelectorAll('.chk-syarat-php');
    var approved = false;

    selRole.addEventListener('change', function () {
        if (selRole.value === 'mitra') {
            if (!approved) {
                modal.style.display = 'flex';
            } else {
                box.style.display = 'block';
            }
        } else {
            box.style.display = 'none';
        }
    });

    document.getElementById('btnNextSyaratPhp').addEventListener('click', function () {
        var all = true;
        chks.forEach(function (c) { if (!c.checked) all = false; });
        if (!all) { warn.style.display = 'block'; return; }
        approved = true;
        modal.style.display = 'none';
        box.style.display = 'block';
        document.getElementById('inpNamaUsahaPhp').required = true;
        document.getElementById('inpNomorDokPhp').required = true;
        document.getElementById('inpFileKtpPhp').required = true;
    });

    document.getElementById('btnBatalSyaratPhp').addEventListener('click', function () {
        selRole.value = 'user';
        modal.style.display = 'none';
        box.style.display = 'none';
    });
})();
</script>
</body>
</html>
