<?php
include "koneksi.php";

$pengguna = new Pengguna($koneksi);

// 1. Jika Login via Google OAuth 2.0 (wajib sudah terdaftar, tidak auto-register)
if (isset($_POST['google_login'])) {
    $credential = (string) ($_POST['credential'] ?? $_POST['id_token'] ?? $_POST['access_token'] ?? '');
    $hasil      = $pengguna->loginGoogle($credential, '', '', false);
    $oauthNext  = (string) ($_POST['oauth_next'] ?? '');
    $feOrigin   = '';
    if ($oauthNext !== '' && strpos($oauthNext, 'fe|') === 0) {
        $cand = substr($oauthNext, 3);
        if (preg_match('#^https?://[a-zA-Z0-9.\-:]+$#', $cand)) {
            $feOrigin = rtrim($cand, '/');
        }
    }
    if ($feOrigin === '') {
        $scheme   = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $feOrigin = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost:5000');
    }
    $prefix = (strpos($feOrigin, ':5500') !== false) ? '/fe' : '';

    if (!empty($hasil['belum_terdaftar'])) {
        $em = (string) ($hasil['email'] ?? '');
        $nm = (string) ($hasil['nama'] ?? '');
        $regUrl = $feOrigin . $prefix . '/halaman-utama/auth/register.html?from_google=1&email=' . urlencode($em) . '&name=' . urlencode($nm);
        $pesanPopup = 'Akun Google (' . $em . ') belum terdaftar! Silakan daftar akun terlebih dahulu.';
        echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Akun Belum Terdaftar</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;">'
           . '<script>'
           . 'alert(' . json_encode($pesanPopup) . ');'
           . 'window.location.replace(' . json_encode($regUrl) . ');'
           . '</script>'
           . '<p>Mengalihkan ke halaman Pendaftaran...</p></body></html>';
        exit;
    }

    if ($hasil['sukses']) {
        $role      = $hasil['user']['role'] ?? 'user';
        $destPath  = ($role === 'admin') ? '/dashboard-admin/index.html' : '/halaman-utama/beranda/index.html';
        $targetUrl = $feOrigin . $prefix . $destPath;
        $userEmail = (string) ($hasil['user']['email'] ?? '');
        echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><script>'
           . 'try{'
           . 'localStorage.setItem("ugm_logged_user",' . json_encode($userEmail) . ');'
           . 'localStorage.setItem("ugm_logged_profile",' . json_encode($hasil['user']) . ');'
           . '}catch(e){}'
           . 'window.location.replace(' . json_encode($targetUrl) . ');'
           . '</script></head><body></body></html>';
        exit;
    } else {
        $errMsg   = (string) ($hasil['pesan'] ?? 'Login Google gagal.');
        $loginUrl = $feOrigin . $prefix . '/halaman-utama/auth/login.html';
        echo '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><script>'
           . 'alert(' . json_encode($errMsg) . ');'
           . 'window.location.replace(' . json_encode($loginUrl) . ');'
           . '</script></head><body></body></html>';
        exit;
    }
}

// 2. Jika Login biasa (Email & Password)
if (isset($_POST['login'])) {
    $email    = $_POST['email'] ?? '';
    $password = $_POST['password'] ?? '';

    $hasil = $pengguna->login($email, $password);

    if ($hasil['sukses']) {
        $role = $hasil['user']['role'];
        header("Location: " . ($role === 'admin' ? "/dashboard-admin/index.html" : "/halaman-utama/beranda/index.html"));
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
    <title>Memverifikasi Login — UGM Gajah Madu</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f8fafc;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: #0f172a;
        }
        .loader-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            padding: 32px 40px;
            text-align: center;
            box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
            max-width: 360px;
        }
        .spinner {
            width: 38px;
            height: 38px;
            border: 3.5px solid #dcfce7;
            border-top-color: #16a34a;
            border-radius: 50%;
            margin: 0 auto 16px;
            animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        h2 { margin: 0 0 6px; font-size: 1.05rem; color: #14532d; }
        p { margin: 0; font-size: 0.85rem; color: #64748b; }
    </style>
</head>
<body>
<div class="loader-card">
    <div class="spinner"></div>
    <h2>Memverifikasi Akun...</h2>
    <p>Mohon tunggu, mengarahkan ke Web Utama UGM Gajah Madu.</p>
</div>

<!-- Form tersembunyi untuk menangani redirect callback Google OAuth (#access_token=...) -->
<form id="googleHashForm" action="" method="post" style="display:none;">
    <?php echo csrf_field(); ?>
    <input type="hidden" name="google_login" value="1">
    <input type="hidden" name="access_token" id="ghAccessToken" value="">
    <input type="hidden" name="oauth_next" id="ghOauthNext" value="">
</form>
<script>
(function () {
    var hash = window.location.hash ? window.location.hash.substring(1) : '';
    var params = new URLSearchParams(hash);
    var token = params.get('access_token') || params.get('id_token') || '';
    var state = params.get('state') || '';
    if (token) {
        document.getElementById('ghAccessToken').value = token;
        document.getElementById('ghOauthNext').value = state;
        document.getElementById('googleHashForm').submit();
    } else {
        window.location.replace('/halaman-utama/auth/login.html');
    }
})();
</script>
</body>
</html>
