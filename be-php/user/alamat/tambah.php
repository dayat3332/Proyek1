<?php
include "../../koneksi.php";

$uid = (int)$_SESSION['user']['id_pengguna'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $label          = trim($_POST['label'] ?? '');
    $nama_penerima  = trim($_POST['nama_penerima'] ?? '');
    $no_hp          = trim($_POST['no_hp'] ?? '');
    $alamat_lengkap = trim($_POST['alamat_lengkap'] ?? '');
    $kota           = trim($_POST['kota'] ?? '');
    $kode_pos       = preg_replace('/[^0-9]/', '', substr(trim($_POST['kode_pos'] ?? ''), 0, 5));
    $utama          = ((int) ($_POST['utama'] ?? 0) === 1) ? 1 : 0; // 1 = utama, 0 = cadangan

    // Kalau alamat ini dijadikan utama, alamat lain milik user ini diubah jadi cadangan dulu
    if ($utama === 1) {
        $stmt_u = $koneksi->prepare("UPDATE alamat SET utama = 0 WHERE user_id = ?");
        $stmt_u->bind_param('i', $uid);
        $stmt_u->execute();
        $stmt_u->close();
    }

    $stmt = $koneksi->prepare(
        "INSERT INTO alamat (user_id, label, nama_penerima, no_hp, alamat_lengkap, kota, kode_pos, utama)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param('issssssi', $uid, $label, $nama_penerima, $no_hp, $alamat_lengkap, $kota, $kode_pos, $utama);

    if ($stmt->execute()) {
        $stmt->close();
        header("Location: index.php?pesan=tambah");
        exit;
    } else {
        $error = "Gagal menyimpan data: " . mysqli_error($koneksi);
        $stmt->close();
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tambah Alamat - User</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Buku Alamat</a>
    <h1>Tambah Alamat</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Label Lokasi</label>
            <input type="text" name="label" placeholder="Contoh: Rumah / Toko Buah" required>
        </div>
        <div class="form-group">
            <label>Nama Penerima</label>
            <input type="text" name="nama_penerima" required>
        </div>
        <div class="form-group">
            <label>No. HP Penerima</label>
            <input type="text" name="no_hp">
        </div>
        <div class="form-group">
            <label>Alamat Lengkap</label>
            <textarea name="alamat_lengkap" rows="3" required></textarea>
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota">
        </div>
        <div class="form-group">
            <label>Kode Pos (5 Digit — Wajib untuk Tarif Ongkir Biteship)</label>
            <input type="text" name="kode_pos" maxlength="5" pattern="[0-9]{5}" placeholder="Contoh: 55581" required>
        </div>
        <div class="form-group">
            <label>Jadikan Alamat Utama?</label>
            <select name="utama">
                <option value="0">Tidak, Alamat Cadangan</option>
                <option value="1">Ya, Alamat Utama</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
