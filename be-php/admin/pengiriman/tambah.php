<?php
include "../../koneksi.php";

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

        // Nomor surat jalan dibuat otomatis dari tanggal & jam
        $no_surat_jalan = "SJ-" . date("YmdHis");

        $sql = "INSERT INTO pengiriman (no_surat_jalan, nama_mitra, kota_tujuan, varietas, jumlah_peti, armada, total_nilai, status)
                VALUES ('$no_surat_jalan', '$nama_mitra', '$kota_tujuan', '$varietas', $jumlah_peti, '$armada', $total_nilai, '$status')";

        if (mysqli_query($koneksi, $sql)) {
            header("Location: index.php?pesan=tambah");
            exit;
        } else {
            $error = "Gagal menyimpan data: " . mysqli_error($koneksi);
        }
    }
}

// Ambil daftar produk untuk pilihan di form
$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tambah Pengiriman - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data Pengiriman</a>
    <h1>Tambah Pengiriman</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Mitra / Perusahaan</label>
            <input type="text" name="nama_mitra" placeholder="Contoh: PT Segar Retailindo" required>
        </div>
        <div class="form-group">
            <label>Kota Tujuan</label>
            <input type="text" name="kota_tujuan" placeholder="Contoh: Jakarta Selatan" required>
        </div>
        <div class="form-group">
            <label>Varietas Mangga</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>">
                        <?php echo htmlspecialchars($p['nama_varietas']); ?> - Rp <?php echo number_format($p['harga_per_peti'], 0, ',', '.'); ?>/peti
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Jumlah Peti (10 Kg / Peti)</label>
            <input type="number" name="jumlah_peti" min="1" value="1" required>
            <small>Total nilai dihitung otomatis: harga produk x jumlah peti.</small>
        </div>
        <div class="form-group">
            <label>Armada</label>
            <select name="armada">
                <option value="Truk Reefer Cold-Chain (12°C)">Truk Reefer Cold-Chain (12°C)</option>
                <option value="Wingbox Pendingin Ekspor (10°C)">Wingbox Pendingin Ekspor (10°C)</option>
                <option value="Blindvan Insulasi Termo (14°C)">Blindvan Insulasi Termo (14°C)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status Pengiriman</label>
            <select name="status">
                <option value="packing">Packing (Sortir Gudang)</option>
                <option value="transit">Transit (Dalam Perjalanan)</option>
                <option value="tiba">Tiba di Tujuan</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
