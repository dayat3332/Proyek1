<?php
include "koneksi.php";
$sesi_user = $_SESSION['user'] ?? null;
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>UGM Gajah Madu - Pilih Dashboard</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="container">
    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <h1 style="margin: 0;">UGM Gajah Madu - Sistem Backend (OOP &amp; CRUD)</h1>
        <div>
            <?php if ($sesi_user) { ?>
                <span>Login sebagai: <b><?php echo htmlspecialchars($sesi_user['nama']); ?></b> (<?php echo htmlspecialchars($sesi_user['role']); ?>)</span>
                &nbsp;|&nbsp;
                <a href="logout.php" class="tombol tombol-kecil hapus">Logout</a>
            <?php } else { ?>
                <a href="login.php" class="tombol tombol-kecil">Login Pengguna</a>
            <?php } ?>
        </div>
    </div>

    <?php if (isset($_GET['pesan']) && $_GET['pesan'] === 'logout') { ?>
        <div class="pesan sukses">Anda telah berhasil logout (<code>Pengguna::logout()</code>).</div>
    <?php } ?>

    <p>Silakan pilih dashboard sesuai aktor pada Class Diagram:</p>

    <div class="menu">
        <a href="admin/index.php" class="kartu">
            <h3>Dashboard Admin</h3>
            <p>Kelola <code>ProdukMangga</code> (<code>updateStok</code>, harga eceran &amp; grosir), <code>verifikasiMitra</code> (cek KTP), user, pengiriman, pembayaran Midtrans, &amp; log Bot WhatsApp.</p>
        </a>
        <a href="mitra/index.php" class="kartu">
            <h3>Dashboard Mitra Grosir</h3>
            <p>Upload KTP (<code>uploadKTP</code>), Pesan Grosir min. 20 Kg (<code>pesanGrosir</code>), kelola batch stok FIFO, dan kontrak PO.</p>
        </a>
        <a href="user/index.php" class="kartu">
            <h3>Dashboard Pelanggan Umum</h3>
            <p>Pesan Eceran maks. 19 Kg (<code>pesanEceran</code>), pembayaran <code>MidtransAPI</code>, notifikasi <code>BotWhatsAppAPI</code>, dan buku alamat.</p>
        </a>
    </div>
</div>
</body>
</html>
