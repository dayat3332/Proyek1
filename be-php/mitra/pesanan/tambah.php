<?php
include "../../koneksi.php";

if (empty($_SESSION['user']['id_pengguna'])) {
    header('Location: ../../login.php'); exit;
}
if (($_SESSION['user']['role'] ?? '') !== 'mitra') {
    http_response_code(403); exit('Akses ditolak');
}
$user_id = (int)$_SESSION['user']['id_pengguna'];

// Cek apakah mitra sudah disetujui sebelum boleh memesan
$stmt_mitra = $koneksi->prepare("SELECT status_verifikasi, status FROM mitra WHERE user_id = ? LIMIT 1");
$stmt_mitra->bind_param('i', $user_id);
$stmt_mitra->execute();
$row_mitra = $stmt_mitra->get_result()->fetch_assoc();
if (!$row_mitra || (($row_mitra['status_verifikasi'] ?? $row_mitra['status'] ?? '') !== 'disetujui')) {
    http_response_code(403); exit('Akses ditolak: Akun mitra belum disetujui Admin');
}

$mitraObj = new MitraGrosir($koneksi);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $produk_id     = (int) ($_POST['produk_id'] ?? 0);
    $jumlah_kg     = (int) ($_POST['jumlah_kg'] ?? 0);
    $alamat_tujuan = trim($_POST['alamat_tujuan'] ?? '');
    $no_wa         = trim($_POST['no_wa'] ?? '081222222222');
    $metode_bayar  = $_POST['metode_bayar'] ?? 'Midtrans Snap (VA BCA)';

    $hasil = $mitraObj->pesanGrosir($produk_id, $jumlah_kg, $alamat_tujuan, $metode_bayar, $no_wa, $user_id);

    if ($hasil['sukses']) {
        header("Location: index.php?pesan=tambah");
        exit;
    } else {
        http_response_code(400);
        $error = $hasil['pesan'];
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pesan Grosir - MitraGrosir</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Daftar Pesanan Grosir</a>
    <h1>Pesan Mangga Grosir (<code>MitraGrosir::pesanGrosir</code>)</h1>
    <p><small>Otomatis menjalankan: <code>Pesanan::validasiBatasOrder()</code> (&ge; 20 Kg), <code>ProdukMangga::cekStok()</code>, <code>ProdukMangga::kurangiStokFIFO()</code>, <code>Pesanan::hitungTotal()</code> (dengan <code>harga_grosir</code>), <code>Pembayaran::buatTagihan()</code> (Midtrans), &amp; <code>BotWhatsAppAPI::kirimPesan()</code>.</small></p>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Pilih ProdukMangga</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>">
                        <?php echo htmlspecialchars($p['varian_mangga'] ?: $p['nama_varietas']); ?>
                        — Harga Grosir: Rp <?php echo number_format($p['harga_grosir'], 0, ',', '.'); ?>/Kg
                        (Stok: <?php echo (int) $p['stok_kg']; ?> Kg)
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Jumlah Pesanan dalam Kg (<code>jumlah_kg</code> — Minimal 20 Kg)</label>
            <input type="number" name="jumlah_kg" value="20" required>
            <small>Jika diisi di bawah 20 Kg, <code>validasiBatasOrder()</code> akan menolak pesanan sesuai Class Diagram (<code>batas_minimal = 20</code>).</small>
        </div>
        <div class="form-group">
            <label>Nomor WhatsApp Penerima Notifikasi (<code>no_wa</code>)</label>
            <input type="text" name="no_wa" value="081222222222" required>
        </div>
        <div class="form-group">
            <label>Alamat Gudang / Tujuan Pengiriman</label>
            <input type="text" name="alamat_tujuan" placeholder="Contoh: Gudang Distribusi Segar Retail, Jakarta" required>
        </div>
        <div class="form-group">
            <label>Metode Pembayaran (<code>MidtransAPI</code>)</label>
            <select name="metode_bayar">
                <option value="Midtrans Snap (VA BCA)">Midtrans Snap (VA BCA)</option>
                <option value="Midtrans Snap (VA Mandiri)">Midtrans Snap (VA Mandiri)</option>
                <option value="Midtrans Snap (QRIS)">Midtrans Snap (QRIS)</option>
            </select>
        </div>

        <button type="submit" name="simpan">Buat Pesanan Grosir</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
