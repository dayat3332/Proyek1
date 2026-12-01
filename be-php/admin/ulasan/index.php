<?php
include "../../koneksi.php";

$ulasanObj = new UlasanProduk($koneksi);

if (isset($_POST['hapus_id'])) {
    $hapus_id = (int) $_POST['hapus_id'];
    mysqli_query($koneksi, "DELETE FROM ulasan WHERE id = $hapus_id");
    header("Location: index.php?pesan=hapus");
    exit;
}

$daftar_ulasan = mysqli_query($koneksi, "SELECT u.*, p.no_invoice, p.jumlah_kg FROM ulasan u LEFT JOIN pesanan p ON p.id = u.pesanan_id ORDER BY u.id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kelola Rating &amp; Ulasan Produk - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <h1>Data Rating &amp; Ulasan Produk (Admin)</h1>

    <?php include "../../pesan.php"; ?>

    <table>
        <tr>
            <th>No</th>
            <th>Tanggal</th>
            <th>Nama Pengulas &amp; Role</th>
            <th>Varian Mangga &amp; Invoice</th>
            <th>Rating Bintang</th>
            <th>Komentar Ulasan</th>
            <th>Aksi</th>
        </tr>
        <?php if (!$daftar_ulasan || mysqli_num_rows($daftar_ulasan) == 0) { ?>
            <tr>
                <td colspan="7">Belum ada data ulasan.</td>
            </tr>
        <?php } else { ?>
            <?php $no = 1; ?>
            <?php while ($u = mysqli_fetch_assoc($daftar_ulasan)) { ?>
                <tr>
                    <td><?php echo $no++; ?></td>
                    <td><small><?php echo htmlspecialchars($u['tanggal_ulasan'] ?: $u['dibuat_pada']); ?></small></td>
                    <td>
                        <b><?php echo htmlspecialchars($u['nama_pengulas']); ?></b><br>
                        <small><?php echo htmlspecialchars($u['role_pengulas']); ?></small>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars($u['varietas']); ?></b><br>
                        <small><?php echo htmlspecialchars($u['no_invoice'] ?: ('Pesanan #' . $u['pesanan_id'])); ?> (<?php echo (int) ($u['jumlah_kg'] ?? 0); ?> Kg)</small>
                    </td>
                    <td style="color: #e67e22; font-weight: bold;">
                        <?php echo UlasanProduk::formatBintang((float) $u['rating']); ?> (<?php echo (int) $u['rating']; ?>/5)
                    </td>
                    <td><?php echo htmlspecialchars($u['komentar']); ?></td>
                    <td>
                        <a href="../../struk.php?id=<?php echo $u['pesanan_id']; ?>&amp;from=admin/ulasan/index.php" class="tombol tombol-kecil edit">Lihat Struk</a>
                        <form action="" method="post" class="form-hapus" onsubmit="return confirm('Hapus ulasan ini?')">
        <?php echo csrf_field(); ?>
                            <input type="hidden" name="hapus_id" value="<?php echo $u['id']; ?>">
                            <button type="submit" class="tombol-kecil hapus">Hapus</button>
                        </form>
                    </td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>
</div>
</body>
</html>
