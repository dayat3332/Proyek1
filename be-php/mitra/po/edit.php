<?php
include "../../koneksi.php";

$id  = (int)($_GET['id'] ?? 0);
$uid = (int)$_SESSION['user']['id_pengguna'];

$stmt = $koneksi->prepare("SELECT * FROM po WHERE id = ? AND user_id = ? LIMIT 1");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$data = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$data) {
    http_response_code(404);
    exit('Data tidak ditemukan');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $jumlah_peti = (int) ($_POST['jumlah_peti'] ?? 0);
    if ($jumlah_peti < 1 || $jumlah_peti > 100000) {
        http_response_code(400);
        exit('Jumlah tidak valid');
    }

    $tujuan       = trim($_POST['tujuan'] ?? '');
    $jadwal_kirim = trim($_POST['jadwal_kirim'] ?? '');
    $armada       = trim($_POST['armada'] ?? '');
    $status       = $_POST['status'] ?? '';
    $produk_id    = (int) ($_POST['produk_id'] ?? 0);

    if (!in_array($status, ['Terjadwal', 'Dikirim', 'Selesai'], true)) {
        http_response_code(400);
        exit('Status tidak valid');
    }

    // Hitung total_nilai di server dari jumlah_peti dan harga_per_peti produk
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

        $stmt_up = $koneksi->prepare(
            "UPDATE po SET
                tujuan       = ?,
                varietas     = ?,
                jumlah_peti  = ?,
                total_nilai  = ?,
                jadwal_kirim = ?,
                armada       = ?,
                status       = ?
             WHERE id = ? AND user_id = ?"
        );
        $stmt_up->bind_param('ssiisssii', $tujuan, $varietas, $jumlah_peti, $total_nilai, $jadwal_kirim, $armada, $status, $id, $uid);

        if ($stmt_up->execute()) {
            $stmt_up->close();
            header("Location: index.php?pesan=edit");
            exit;
        } else {
            $error = "Gagal mengubah data: " . mysqli_error($koneksi);
            $stmt_up->close();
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
    <title>Edit Kontrak PO - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Kontrak PO</a>
    <h1>Edit Kontrak <?php echo htmlspecialchars($data['no_po']); ?></h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Gudang / Mitra Tujuan</label>
            <input type="text" name="tujuan" value="<?php echo htmlspecialchars($data['tujuan']); ?>" required>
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
            <label>Jumlah Peti</label>
            <input type="number" name="jumlah_peti" min="1" value="<?php echo $data['jumlah_peti']; ?>" required>
            <small>Total nilai dihitung ulang otomatis: harga produk x jumlah peti.</small>
        </div>
        <div class="form-group">
            <label>Jadwal Kirim</label>
            <input type="date" name="jadwal_kirim" value="<?php echo $data['jadwal_kirim']; ?>" required>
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
            <label>Status PO</label>
            <select name="status">
                <option value="Terjadwal" <?php if ($data['status'] == "Terjadwal") echo "selected"; ?>>Terjadwal</option>
                <option value="Dikirim" <?php if ($data['status'] == "Dikirim") echo "selected"; ?>>Dikirim</option>
                <option value="Selesai" <?php if ($data['status'] == "Selesai") echo "selected"; ?>>Selesai</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
