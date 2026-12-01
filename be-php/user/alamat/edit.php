<?php
include "../../koneksi.php";

$id  = (int)($_GET['id'] ?? 0);
$uid = (int)$_SESSION['user']['id_pengguna'];

$stmt = $koneksi->prepare("SELECT * FROM alamat WHERE id = ? AND user_id = ? LIMIT 1");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$data = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$data) {
    http_response_code(404);
    exit('Data tidak ditemukan');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $label          = trim($_POST['label'] ?? '');
    $nama_penerima  = trim($_POST['nama_penerima'] ?? '');
    $no_hp          = trim($_POST['no_hp'] ?? '');
    $alamat_lengkap = trim($_POST['alamat_lengkap'] ?? '');
    $kota           = trim($_POST['kota'] ?? '');
    $kode_pos       = preg_replace('/[^0-9]/', '', substr(trim($_POST['kode_pos'] ?? ''), 0, 5));
    $utama          = isset($_POST['utama']) ? ((int)$_POST['utama'] === 1 ? 1 : 0) : (int)$data['utama'];

    // Kalau alamat ini dijadikan utama, alamat lain milik user ini diubah jadi cadangan dulu
    if ($utama === 1) {
        $stmt_u = $koneksi->prepare("UPDATE alamat SET utama = 0 WHERE user_id = ?");
        $stmt_u->bind_param('i', $uid);
        $stmt_u->execute();
        $stmt_u->close();
    }

    $stmt_up = $koneksi->prepare(
        "UPDATE alamat SET
            label          = ?,
            nama_penerima  = ?,
            no_hp          = ?,
            alamat_lengkap = ?,
            kota           = ?,
            kode_pos       = ?,
            utama          = ?
         WHERE id = ? AND user_id = ?"
    );
    $stmt_up->bind_param('ssssssiii', $label, $nama_penerima, $no_hp, $alamat_lengkap, $kota, $kode_pos, $utama, $id, $uid);

    if ($stmt_up->execute()) {
        $stmt_up->close();
        header("Location: index.php?pesan=edit");
        exit;
    } else {
        $error = "Gagal mengubah data: " . mysqli_error($koneksi);
        $stmt_up->close();
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit Alamat - User</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Buku Alamat</a>
    <h1>Edit Alamat</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Label Lokasi</label>
            <input type="text" name="label" value="<?php echo htmlspecialchars($data['label']); ?>" required>
        </div>
        <div class="form-group">
            <label>Nama Penerima</label>
            <input type="text" name="nama_penerima" value="<?php echo htmlspecialchars($data['nama_penerima']); ?>" required>
        </div>
        <div class="form-group">
            <label>No. HP Penerima</label>
            <input type="text" name="no_hp" value="<?php echo htmlspecialchars($data['no_hp']); ?>">
        </div>
        <div class="form-group">
            <label>Alamat Lengkap</label>
            <textarea name="alamat_lengkap" rows="3" required><?php echo htmlspecialchars($data['alamat_lengkap']); ?></textarea>
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota" value="<?php echo htmlspecialchars($data['kota']); ?>">
        </div>
        <div class="form-group">
            <label>Kode Pos (5 Digit — Wajib untuk Tarif Ongkir Biteship)</label>
            <input type="text" name="kode_pos" maxlength="5" pattern="[0-9]{5}" value="<?php echo htmlspecialchars($data['kode_pos'] ?? ''); ?>" required>
        </div>
        <div class="form-group">
            <label>Jadikan Alamat Utama?</label>
            <select name="utama">
                <option value="0" <?php if ($data['utama'] == 0) echo "selected"; ?>>Tidak, Alamat Cadangan</option>
                <option value="1" <?php if ($data['utama'] == 1) echo "selected"; ?>>Ya, Alamat Utama</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
