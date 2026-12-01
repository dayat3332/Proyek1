<?php
include "../../koneksi.php";

$adminObj  = new Admin($koneksi);
$ulasanObj = new UlasanProduk($koneksi);

// Fitur Admin::updateStok(id_produk) langsung dari tabel
if (isset($_POST['aksi_update_stok'])) {
    $id_produk = (int) $_POST['id_produk'];
    $stok_kg   = (int) $_POST['stok_kg'];
    if ($adminObj->updateStok($id_produk, $stok_kg)) {
        header("Location: index.php?pesan=stok");
        exit;
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Data ProdukMangga - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <h1>Data ProdukMangga, Pembeda Harga &amp; Rating</h1>
    <p><small>Atribut Class <code>ProdukMangga</code>: <code>id_produk</code>, <code>varian_mangga</code>, <code>stok_kg</code>, <code>harga_eceran</code> (User), <code>harga_grosir</code> (Mitra), Rata-rata Rating ★, &amp; <code>Admin::updateStok(id_produk)</code></small></p>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah ProdukMangga</a>

    <table>
        <tr>
            <th>ID</th>
            <th>Varian Mangga &amp; Rating ★</th>
            <th>Stok (<code>stok_kg</code>)</th>
            <th>Harga Eceran / Kg<br><small>(User &le; 19 Kg)</small></th>
            <th>Harga Grosir / Kg<br><small>(Mitra &ge; 20 Kg)</small></th>
            <th>Update Stok Cepat<br><small><code>updateStok(id_produk)</code></small></th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="7">Belum ada data.</td>
            </tr>
        <?php } ?>

        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <?php $stat_rating = $ulasanObj->hitungRataRating((int) $data['id'], $data['nama_varietas']); ?>
            <tr>
                <td>#<?php echo $data['id']; ?></td>
                <td>
                    <b><?php echo htmlspecialchars($data['varian_mangga'] ?: $data['nama_varietas']); ?></b><br>
                    <small>Asal: <?php echo htmlspecialchars($data['asal']); ?></small><br>
                    <?php if ($stat_rating['jumlah_ulasan'] > 0) { ?>
                        <span style="color: #e67e22; font-weight: bold;">
                            <?php echo UlasanProduk::formatBintang($stat_rating['rata_rating']); ?>
                            <?php echo $stat_rating['rata_rating']; ?>/5
                        </span>
                        <small>(<?php echo $stat_rating['jumlah_ulasan']; ?> ulasan)</small>
                    <?php } else { ?>
                        <small>Belum ada ulasan</small>
                    <?php } ?>
                </td>
                <td>
                    <b><?php echo number_format($data['stok_kg'], 0, ',', '.'); ?> Kg</b><br>
                    <small>(<?php echo ceil($data['stok_kg'] / 10); ?> peti)</small>
                </td>
                <td>Rp <?php echo number_format($data['harga_eceran'], 0, ',', '.'); ?> / Kg</td>
                <td>
                    <b>Rp <?php echo number_format($data['harga_grosir'], 0, ',', '.'); ?> / Kg</b><br>
                    <small>(Rp <?php echo number_format($data['harga_per_peti'], 0, ',', '.'); ?> / peti)</small>
                </td>
                <td>
                    <form action="" method="post" style="display: flex; gap: 5px; align-items: center;">
        <?php echo csrf_field(); ?>
                        <input type="hidden" name="id_produk" value="<?php echo $data['id']; ?>">
                        <input type="number" name="stok_kg" value="<?php echo (int) $data['stok_kg']; ?>" min="0" style="width: 90px; padding: 5px;">
                        <button type="submit" name="aksi_update_stok" class="tombol-kecil">Update</button>
                    </form>
                </td>
                <td>
                    <a href="edit.php?id=<?php echo $data['id']; ?>" class="tombol tombol-kecil edit">Edit</a>

                    <form action="hapus.php" method="post" class="form-hapus" onsubmit="return confirm('Yakin mau hapus data ini?')">
        <?php echo csrf_field(); ?>
                        <input type="hidden" name="id" value="<?php echo $data['id']; ?>">
                        <button type="submit" class="tombol-kecil hapus">Hapus</button>
                    </form>
                </td>
            </tr>
        <?php } ?>
    </table>
</div>
</body>
</html>
