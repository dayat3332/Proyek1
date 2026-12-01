<?php
include "../../koneksi.php";

$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$adminObj = new Admin($koneksi);

if (isset($_POST['simpan'])) {
    $varian_mangga  = mysqli_real_escape_string($koneksi, $_POST['varian_mangga']);
    $asal           = mysqli_real_escape_string($koneksi, $_POST['asal']);
    $stok_kg        = (int) $_POST['stok_kg'];
    $harga_eceran   = (float) $_POST['harga_eceran'];
    $harga_grosir   = (float) $_POST['harga_grosir'];
    $harga_per_peti = (int) round($harga_grosir * 10);

    $sql = "UPDATE produk SET
                nama_varietas  = '$varian_mangga',
                varian_mangga  = '$varian_mangga',
                asal           = '$asal',
                harga_eceran   = $harga_eceran,
                harga_grosir   = $harga_grosir,
                harga_per_peti = $harga_per_peti
            WHERE id = $id";

    if (mysqli_query($koneksi, $sql) && $adminObj->updateStok($id, $stok_kg)) {
        header("Location: index.php?pesan=edit");
        exit;
    } else {
        $error = "Gagal mengubah data: " . mysqli_error($koneksi);
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM produk WHERE id = $id");
$data  = mysqli_fetch_assoc($hasil);

if (!$data) {
    die("Data tidak ditemukan. <a href='index.php'>Kembali</a>");
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit ProdukMangga - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data ProdukMangga</a>
    <h1>Edit ProdukMangga</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Varian Mangga (<code>varian_mangga</code>)</label>
            <input type="text" name="varian_mangga" value="<?php echo htmlspecialchars($data['varian_mangga'] ?: $data['nama_varietas']); ?>" required>
        </div>
        <div class="form-group">
            <label>Asal Daerah</label>
            <input type="text" name="asal" value="<?php echo htmlspecialchars($data['asal']); ?>">
        </div>
        <div class="form-group">
            <label>Stok Tersedia dalam Kg (<code>stok_kg</code>)</label>
            <input type="number" name="stok_kg" min="0" value="<?php echo (int) $data['stok_kg']; ?>" required>
        </div>
        <div class="form-group">
            <label>Harga Eceran per Kg (<code>harga_eceran</code>)</label>
            <input type="number" name="harga_eceran" min="0" value="<?php echo $data['harga_eceran']; ?>" required>
        </div>
        <div class="form-group">
            <label>Harga Grosir per Kg (<code>harga_grosir</code>)</label>
            <input type="number" name="harga_grosir" min="0" value="<?php echo $data['harga_grosir']; ?>" required>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
