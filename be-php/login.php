<?php
include "koneksi.php";

$pengguna = new Pengguna($koneksi);

// 1. Jika Login via Google OAuth 2.0
if (isset($_POST['google_login'])) {
    $credential = (string) ($_POST['credential'] ?? $_POST['id_token'] ?? $_POST['access_token'] ?? '');
    $hasil      = $pengguna->loginGoogle($credential);

    if ($hasil['sukses']) {
        $role      = $hasil['user']['role'];
        $oauthNext = (string) ($_POST['oauth_next'] ?? '');
        $allowedFe = [
            'http://localhost:5000',
            'http://127.0.0.1:5000',
            'http://localhost:5500',
            'http://127.0.0.1:5500',
        ];
        if ($oauthNext !== '' && strpos($oauthNext, 'fe|') === 0) {
            $feOrigin = substr($oauthNext, 3);
            if (in_array($feOrigin, $allowedFe, true)) {
                $prefix = (strpos($feOrigin, ':5500') !== false) ? '/fe' : '';
                $dash   = $role === 'admin'
                    ? '/dashboard-admin/index.html'
                    : ($role === 'mitra' ? '/dashboard-mitra/index.html' : '/dashboard-user/index.html');
                $targetUrl = $feOrigin . $prefix . $dash;
                $userEmail = (string) ($hasil['user']['email'] ?? '');
                echo '<!DOCTYPE html><html><head><meta charset="UTF-8"><script>'
                   . 'try{localStorage.setItem("ugm_logged_user",' . json_encode($userEmail) . ');}catch(e){}'
                   . 'window.location.replace(' . json_encode($targetUrl) . ');'
                   . '</script></head><body>Mengalihkan ke Dashboard...</body></html>';
                exit;
            }
        }

        if ($role === 'admin') {
            header("Location: admin/index.php");
        } elseif ($role === 'mitra') {
            header("Location: mitra/index.php");
        } else {
            header("Location: user/index.php");
        }
        exit;
    } else {
        $error = $hasil['pesan'];
    }
}

// 2. Jika Login biasa (Email & Password)
if (isset($_POST['login'])) {
    $email    = $_POST['email'] ?? '';
    $password = $_POST['password'] ?? '';

    $hasil = $pengguna->login($email, $password);

    if ($hasil['sukses']) {
        $role = $hasil['user']['role'];
        if ($role === 'admin') {
            header("Location: admin/index.php");
        } elseif ($role === 'mitra') {
            header("Location: mitra/index.php");
        } else {
            header("Location: user/index.php");
        }
        exit;
    } else {
        $error = $hasil['pesan'];
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Pengguna - UGM Gajah Madu</title>
    <link rel="stylesheet" href="style.css">
    <!-- Google Identity Services SDK Resmi -->
    <script src="https://accounts.google.com/gsi/client" async defer></script>
    <style>
        .tombol-google {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            width: 100%;
            padding: 11px 16px;
            background: #202124;
            color: #fff;
            border: 1px solid #5f6368;
            border-radius: 6px;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            margin-top: 12px;
        }
        .tombol-google:hover {
            background: #303134;
            opacity: 1;
        }
        .pemisah-atau {
            text-align: center;
            margin: 16px 0 6px;
            color: #777;
            font-size: 13px;
        }
    </style>
</head>
<body>
<div class="container" style="max-width: 520px;">
    <a href="index.php">&larr; Kembali ke Beranda</a>
    <h1>Login Pengguna</h1>
    <p><small>Jika akun Google sudah terdaftar &amp; memiliki role, Anda langsung masuk ke Dashboard. Jika belum ada, Anda akan diarahkan ke halaman Register.</small></p>

    <?php if (isset($_GET['pesan']) && $_GET['pesan'] === 'terdaftar') { ?>
        <div class="pesan sukses">Pendaftaran berhasil! Akun &amp; Role Anda sudah terdaftar. Silakan klik <b>Sign in with Google</b> atau Login di bawah untuk langsung masuk.</div>
    <?php } ?>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Email</label>
            <input type="email" name="email" placeholder="Contoh: admin@gajahmadu.id" required>
        </div>
        <div class="form-group">
            <label>Password</label>
            <input type="password" name="password" placeholder="Default contoh: 123456" required>
        </div>

        <button type="submit" name="login" style="width: 100%; padding: 10px;">Login dengan Email</button>
    </form>

    <p style="text-align: center; margin-top: 15px; font-size: 14px;">
        Belum punya akun? <a href="register.php"><b>Daftar di sini (Register)</b></a>
    </p>

    <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
    <small>
        <b>Akun Contoh yang Sudah Terdaftar (Password: <code>123456</code>):</b><br>
        • Admin: <code>admin@gajahmadu.id</code><br>
        • Mitra Grosir (min. 20 Kg): <code>hendra@segarretail.co.id</code><br>
        • Pelanggan Umum (maks. 19 Kg): <code>budi.santoso99@gmail.com</code>
    </small>
</div>
</body>
</html>
