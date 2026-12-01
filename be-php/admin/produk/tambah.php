<?php
include "../../koneksi.php";

if (isset($_POST['simpan'])) {
    $varian_mangga  = mysqli_real_escape_string($koneksi, $_POST['varian_mangga']);
    $asal           = mysqli_real_escape_string($koneksi, $_POST['asal']);
    $stok_kg        = (int) $_POST['stok_kg'];
    $harga_eceran   = (float) $_POST['harga_eceran'];
    $harga_grosir   = (float) $_POST['harga_grosir'];
    $harga_per_peti = (int) round($harga_grosir * 10);

    $sql = "INSERT INTO produk (nama_varietas, varian_mangga, asal, stok_kg, harga_eceran, harga_grosir, harga_per_peti)
            VALUES ('$varian_mangga', '$varian_mangga', '$asal', $stok_kg, $harga_eceran, $harga_grosir, $harga_per_peti)";

    if (mysqli_query($koneksi, $sql)) {
        header("Location: index.php?pesan=tambah");
        exit;
    } else {
        $error = "Gagal menyimpan data: " . mysqli_error($koneksi);
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tambah ProdukMangga - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data ProdukMangga</a>
    <h1>Tambah ProdukMangga</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Varian Mangga (<code>varian_mangga</code>)</label>
            <input type="text" name="varian_mangga" placeholder="Contoh: Mangga Gedong Gincu Super Grade A" required>
        </div>
        <div class="form-group">
            <label>Asal Daerah</label>
            <input type="text" name="asal" placeholder="Contoh: Indramayu">
        </div>
        <div class="form-group">
            <label>Stok Awal dalam Kg (<code>stok_kg</code>)</label>
            <input type="number" name="stok_kg" min="0" value="100" required>
        </div>
        <div class="form-group">
            <label>Harga Eceran per Kg (<code>harga_eceran</code> - untuk Pelanggan Umum &le; 19 Kg)</label>
            <input type="number" name="harga_eceran" min="0" placeholder="Contoh: 38000" required>
        </div>
        <div class="form-group">
            <label>Harga Grosir per Kg (<code>harga_grosir</code> - untuk Mitra Grosir &ge; 20 Kg)</label>
            <input type="number" name="harga_grosir" min="0" placeholder="Contoh: 32000" required>
            <small>Harga per peti (10 Kg) akan otomatis dihitung = <code>harga_grosir x 10</code>.</small>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
