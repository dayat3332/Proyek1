<?php
include "../../koneksi.php";

$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

if (isset($_POST['simpan'])) {
    $nama_mitra  = mysqli_real_escape_string($koneksi, $_POST['nama_mitra']);
    $kota_tujuan = mysqli_real_escape_string($koneksi, $_POST['kota_tujuan']);
    $armada      = mysqli_real_escape_string($koneksi, $_POST['armada']);
    $status      = mysqli_real_escape_string($koneksi, $_POST['status']);
    $produk_id   = (int) $_POST['produk_id'];
    $jumlah_peti = (int) $_POST['jumlah_peti'];

    // Cari produk yang dipilih untuk mengambil nama & harganya
    $cari   = mysqli_query($koneksi, "SELECT * FROM produk WHERE id = $produk_id");
    $produk = mysqli_fetch_assoc($cari);

    if (!$produk) {
        $error = "Produk tidak ditemukan.";
    } else {
        $varietas    = mysqli_real_escape_string($koneksi, $produk['nama_varietas']);
        $total_nilai = $produk['harga_per_peti'] * $jumlah_peti;

        $sql = "UPDATE pengiriman SET
                    nama_mitra  = '$nama_mitra',
                    kota_tujuan = '$kota_tujuan',
                    varietas    = '$varietas',
                    jumlah_peti = $jumlah_peti,
                    armada      = '$armada',
                    total_nilai = $total_nilai,
                    status      = '$status'
                WHERE id = $id";

        if (mysqli_query($koneksi, $sql)) {
            header("Location: index.php?pesan=edit");
            exit;
        } else {
            $error = "Gagal mengubah data: " . mysqli_error($koneksi);
        }
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM pengiriman WHERE id = $id");
$data  = mysqli_fetch_assoc($hasil);

if (!$data) {
    die("Data tidak ditemukan. <a href='index.php'>Kembali</a>");
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit Pengiriman - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data Pengiriman</a>
    <h1>Edit Pengiriman <?php echo htmlspecialchars($data['no_surat_jalan']); ?></h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Mitra / Perusahaan</label>
            <input type="text" name="nama_mitra" value="<?php echo htmlspecialchars($data['nama_mitra']); ?>" required>
        </div>
        <div class="form-group">
            <label>Kota Tujuan</label>
            <input type="text" name="kota_tujuan" value="<?php echo htmlspecialchars($data['kota_tujuan']); ?>" required>
        </div>
        <div class="form-group">
            <label>Varietas Mangga</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>" <?php if ($p['nama_varietas'] == $data['varietas']) echo "selected"; ?>>
                        <?php echo htmlspecialchars($p['nama_varietas']); ?> - Rp <?php echo number_format($p['harga_per_peti'], 0, ',', '.'); ?>/peti
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Jumlah Peti (10 Kg / Peti)</label>
            <input type="number" name="jumlah_peti" min="1" value="<?php echo $data['jumlah_peti']; ?>" required>
            <small>Total nilai dihitung ulang otomatis: harga produk x jumlah peti.</small>
        </div>
        <div class="form-group">
            <label>Armada</label>
            <select name="armada">
                <option value="Truk Reefer Cold-Chain (12°C)" <?php if ($data['armada'] == "Truk Reefer Cold-Chain (12°C)") echo "selected"; ?>>Truk Reefer Cold-Chain (12°C)</option>
                <option value="Wingbox Pendingin Ekspor (10°C)" <?php if ($data['armada'] == "Wingbox Pendingin Ekspor (10°C)") echo "selected"; ?>>Wingbox Pendingin Ekspor (10°C)</option>
                <option value="Blindvan Insulasi Termo (14°C)" <?php if ($data['armada'] == "Blindvan Insulasi Termo (14°C)") echo "selected"; ?>>Blindvan Insulasi Termo (14°C)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status Pengiriman</label>
            <select name="status">
                <option value="packing" <?php if ($data['status'] == "packing") echo "selected"; ?>>Packing (Sortir Gudang)</option>
                <option value="transit" <?php if ($data['status'] == "transit") echo "selected"; ?>>Transit (Dalam Perjalanan)</option>
                <option value="tiba" <?php if ($data['status'] == "tiba") echo "selected"; ?>>Tiba di Tujuan</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
