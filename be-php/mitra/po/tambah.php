<?php
include "../../koneksi.php";

$uid = (int)$_SESSION['user']['id_pengguna'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $jumlah_peti = (int) ($_POST['jumlah_peti'] ?? 0);
    if ($jumlah_peti < 1 || $jumlah_peti > 100000) {
        http_response_code(400);
        exit('Jumlah tidak valid');
    }

    $tujuan       = trim($_POST['tujuan'] ?? '');
    $jadwal_kirim = trim($_POST['jadwal_kirim'] ?? '');
    $armada       = trim($_POST['armada'] ?? '');
    $status       = $_POST['status'] ?? 'Terjadwal';
    $produk_id    = (int) ($_POST['produk_id'] ?? 0);

    if (!in_array($status, ['Terjadwal', 'Dikirim', 'Selesai'], true)) {
        http_response_code(400);
        exit('Status tidak valid');
    }

    // Cari produk yang dipilih untuk mengambil nama & harganya (total_nilai dihitung di server)
    $stmt_p = $koneksi->prepare("SELECT * FROM produk WHERE id = ? LIMIT 1");
    $stmt_p->bind_param('i', $produk_id);
    $stmt_p->execute();
    $produk = $stmt_p->get_result()->fetch_assoc();
    $stmt_p->close();

    if (!$produk) {
        http_response_code(400);
        exit('Produk tidak ditemukan');
    } else {
        $varietas    = $produk['nama_varietas'];
        $total_nilai = (int) ($produk['harga_per_peti'] * $jumlah_peti);

        // Nomor PO dibuat otomatis dari tanggal & jam
        $no_po = "PO-" . date("YmdHis");

        $stmt = $koneksi->prepare(
            "INSERT INTO po (user_id, no_po, tujuan, varietas, jumlah_peti, total_nilai, jadwal_kirim, armada, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        );
        $stmt->bind_param('isssiisss', $uid, $no_po, $tujuan, $varietas, $jumlah_peti, $total_nilai, $jadwal_kirim, $armada, $status);

        if ($stmt->execute()) {
            $stmt->close();
            header("Location: index.php?pesan=tambah");
            exit;
        } else {
            $error = "Gagal menyimpan data: " . mysqli_error($koneksi);
            $stmt->close();
        }
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Buat Kontrak PO - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Kontrak PO</a>
    <h1>Buat Kontrak PO</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Gudang / Mitra Tujuan</label>
            <input type="text" name="tujuan" placeholder="Contoh: Gudang Distribusi Cilandak, Jakarta" required>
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
            <label>Jumlah Peti</label>
            <input type="number" name="jumlah_peti" min="1" value="1" required>
            <small>Total nilai dihitung otomatis: harga produk x jumlah peti.</small>
        </div>
        <div class="form-group">
            <label>Jadwal Kirim</label>
            <input type="date" name="jadwal_kirim" required>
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
            <label>Status PO</label>
            <select name="status">
                <option value="Terjadwal">Terjadwal</option>
                <option value="Dikirim">Dikirim</option>
                <option value="Selesai">Selesai</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
