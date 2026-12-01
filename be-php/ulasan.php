<?php
include "koneksi.php";

$ulasanObj  = new UlasanProduk($koneksi);
$pesanan_id = isset($_GET['pesanan_id']) ? (int) $_GET['pesanan_id'] : 0;

$pesanan = null;
if ($pesanan_id > 0) {
    $qp      = mysqli_query($koneksi, "SELECT * FROM pesanan WHERE id = $pesanan_id LIMIT 1");
    $pesanan = $qp ? mysqli_fetch_assoc($qp) : null;
}

if (isset($_POST['simpan_ulasan'])) {
    if (empty($_SESSION['user']['id_pengguna'])) {
        header('Location: /login.php');
        exit;
    }
    $u          = $_SESSION['user'];
    $pesanan_id = (int) $_POST['pesanan_id'];
    $rating     = (int) $_POST['rating'];
    $komentar   = $_POST['komentar'] ?? '';

    $stmt_p = $koneksi->prepare("SELECT user_id FROM pesanan WHERE id = ? LIMIT 1");
    $stmt_p->bind_param('i', $pesanan_id);
    $stmt_p->execute();
    $cek_p = $stmt_p->get_result()->fetch_assoc();
    if (!$cek_p || (($u['role'] ?? '') !== 'admin' && (int) $cek_p['user_id'] !== (int) $u['id_pengguna'])) {
        http_response_code(403);
        exit('Akses ditolak');
    }

    $nama_pengulas = (string) ($u['nama'] ?? '');
    $role_pengulas = (($u['role'] ?? '') === 'mitra') ? 'Mitra Grosir' : 'Pelanggan Umum';

    $hasil = $ulasanObj->tambahUlasan($pesanan_id, $rating, $komentar, $nama_pengulas, $role_pengulas);

    if ($hasil['sukses']) {
        $tujuan = ($role_pengulas === 'Mitra Grosir') ? 'mitra/pesanan/index.php?pesan=ulasan' : 'user/pesanan/index.php?pesan=ulasan';
        header("Location: " . $tujuan);
        exit;
    } else {
        $error = $hasil['pesan'];
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY id ASC");
$daftar_ulasan = mysqli_query($koneksi, "SELECT u.*, p.no_invoice, p.jumlah_kg FROM ulasan u LEFT JOIN pesanan p ON p.id = u.pesanan_id ORDER BY u.id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rating &amp; Ulasan Produk Mangga - UGM Gajah Madu</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Beranda Dashboard</a>
    <h1>Rating Bintang &amp; Ulasan Produk Mangga</h1>

    <?php include "pesan.php"; ?>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <?php if ($pesanan) { ?>
        <?php
        $role_default = ($pesanan['tipe_pesanan'] === 'grosir') ? 'Mitra Grosir' : 'Pelanggan Umum';
        $nama_default = $_SESSION['user']['nama'] ?? '';
        ?>
        <div style="background: #fffaf5; padding: 20px; border: 1px solid #f5cba7; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="margin-top: 0; color: #e67e22;">Beri Rating &amp; Ulasan untuk Pesanan #<?php echo htmlspecialchars($pesanan['no_invoice']); ?></h3>
            <p>
                Produk: <b><?php echo htmlspecialchars($pesanan['varietas']); ?></b> (<?php echo (int) $pesanan['jumlah_kg']; ?> Kg) —
                Status Pesanan: <b><?php echo htmlspecialchars($pesanan['status_pesanan'] ?: $pesanan['status']); ?></b>
            </p>

            <form action="" method="post">
        <?php echo csrf_field(); ?>
                <input type="hidden" name="pesanan_id" value="<?php echo $pesanan['id']; ?>">
                <input type="hidden" name="role_pengulas" value="<?php echo htmlspecialchars($role_default); ?>">

                <div class="form-group">
                    <label>Nama Pengulas (<?php echo htmlspecialchars($role_default); ?>)</label>
                    <input type="text" name="nama_pengulas" value="<?php echo htmlspecialchars($nama_default); ?>" required>
                </div>

                <div class="form-group">
                    <label>Pilih Rating Bintang (1 s/d 5)</label>
                    <select name="rating" required>
                        <option value="5">★★★★★ (5/5 - Sangat Puas / Kualitas Super)</option>
                        <option value="4">★★★★☆ (4/5 - Puas / Manis &amp; Segar)</option>
                        <option value="3">★★★☆☆ (3/5 - Cukup Baik)</option>
                        <option value="2">★★☆☆☆ (2/5 - Kurang Memuaskan)</option>
                        <option value="1">★☆☆☆☆ (1/5 - Kecewa)</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Ulasan / Komentar Produk</label>
                    <textarea name="komentar" rows="3" placeholder="Ceritakan kualitas rasa, kemanisan (Brix), kesegaran mangga, dan ketepatan pengiriman..." required></textarea>
                </div>

                <button type="submit" name="simpan_ulasan">Kirim Rating &amp; Ulasan</button>
            </form>
        </div>
    <?php } ?>

    <h3>Rekap Rata-rata Rating &amp; Pembeda Harga per Varietas Mangga</h3>
    <table>
        <tr>
            <th>Varian Mangga</th>
            <th>Harga Eceran (User &le; 19 Kg)</th>
            <th>Harga Grosir (Mitra &ge; 20 Kg)</th>
            <th>Rata-rata Rating</th>
            <th>Total Ulasan</th>
        </tr>
        <?php while ($prod = mysqli_fetch_assoc($daftar_produk)) { ?>
            <?php $stat = $ulasanObj->hitungRataRating((int) $prod['id'], $prod['nama_varietas']); ?>
            <tr>
                <td><b><?php echo htmlspecialchars($prod['varian_mangga'] ?: $prod['nama_varietas']); ?></b></td>
                <td>Rp <?php echo number_format($prod['harga_eceran'], 0, ',', '.'); ?> / Kg</td>
                <td><b>Rp <?php echo number_format($prod['harga_grosir'], 0, ',', '.'); ?> / Kg</b></td>
                <td style="color: #e67e22; font-weight: bold;">
                    <?php if ($stat['jumlah_ulasan'] > 0) { ?>
                        <?php echo UlasanProduk::formatBintang($stat['rata_rating']); ?> (<?php echo $stat['rata_rating']; ?> / 5.0)
                    <?php } else { ?>
                        <small style="color: #777;">Belum ada rating</small>
                    <?php } ?>
                </td>
                <td><?php echo $stat['jumlah_ulasan']; ?> ulasan</td>
            </tr>
        <?php } ?>
    </table>

    <h3 style="margin-top: 25px;">Daftar Ulasan Pembeli &amp; Mitra</h3>
    <table>
        <tr>
            <th>Tanggal</th>
            <th>Pengulas &amp; Kategori</th>
            <th>Varian Mangga &amp; Invoice</th>
            <th>Rating Bintang</th>
            <th>Ulasan Produk</th>
        </tr>
        <?php if (!$daftar_ulasan || mysqli_num_rows($daftar_ulasan) == 0) { ?>
            <tr>
                <td colspan="5">Belum ada ulasan produk.</td>
            </tr>
        <?php } else { ?>
            <?php while ($u = mysqli_fetch_assoc($daftar_ulasan)) { ?>
                <tr>
                    <td><small><?php echo htmlspecialchars($u['tanggal_ulasan'] ?: $u['dibuat_pada']); ?></small></td>
                    <td>
                        <b><?php echo htmlspecialchars($u['nama_pengulas']); ?></b><br>
                        <small><?php echo htmlspecialchars($u['role_pengulas']); ?></small>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars($u['varietas']); ?></b><br>
                        <small>Invoice: <?php echo htmlspecialchars($u['no_invoice'] ?: ('#' . $u['pesanan_id'])); ?> (<?php echo (int) ($u['jumlah_kg'] ?? 0); ?> Kg)</small>
                    </td>
                    <td style="color: #e67e22; font-weight: bold;">
                        <?php echo UlasanProduk::formatBintang((float) $u['rating']); ?><br>
                        <small>(<?php echo (int) $u['rating']; ?> / 5)</small>
                    </td>
                    <td><?php echo htmlspecialchars($u['komentar']); ?></td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>
</div>
</body>
</html>
