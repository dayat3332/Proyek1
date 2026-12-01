<?php
include "../../koneksi.php";

$id       = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$adminObj = new Admin($koneksi);
$mitraObj = new MitraGrosir($koneksi);

if (isset($_POST['simpan'])) {
    $nama_usaha        = mysqli_real_escape_string($koneksi, $_POST['nama_usaha']);
    $pic               = mysqli_real_escape_string($koneksi, $_POST['pic']);
    $email             = mysqli_real_escape_string($koneksi, $_POST['email']);
    $no_hp             = mysqli_real_escape_string($koneksi, $_POST['no_hp']);
    $kota              = mysqli_real_escape_string($koneksi, $_POST['kota']);
    $kuota_mingguan    = mysqli_real_escape_string($koneksi, $_POST['kuota_mingguan']);
    $dokumen           = mysqli_real_escape_string($koneksi, $_POST['dokumen']);
    $batas_minimal     = max(20, (int) ($_POST['batas_minimal'] ?? 20));
    $status_verifikasi = mysqli_real_escape_string($koneksi, $_POST['status_verifikasi']);

    $sql = "UPDATE mitra SET
                nama_usaha     = '$nama_usaha',
                pic            = '$pic',
                email          = '$email',
                no_hp          = '$no_hp',
                kota           = '$kota',
                kuota_mingguan = '$kuota_mingguan',
                dokumen        = '$dokumen',
                batas_minimal  = $batas_minimal
            WHERE id = $id";

    if (mysqli_query($koneksi, $sql) && $adminObj->verifikasiMitra($id, $status_verifikasi)) {
        if (isset($_FILES['file_ktp']) && $_FILES['file_ktp']['error'] === UPLOAD_ERR_OK) {
            $mitraObj->uploadKTP($id, $_FILES['file_ktp'], __DIR__ . "/../../uploads/ktp");
        }
        header("Location: index.php?pesan=edit");
        exit;
    } else {
        $error = "Gagal mengubah data: " . mysqli_error($koneksi);
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM mitra WHERE id = $id");
$data  = mysqli_fetch_assoc($hasil);

if (!$data) {
    die("Data tidak ditemukan. <a href='index.php'>Kembali</a>");
}
$st = $data['status_verifikasi'] ?: $data['status'];
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit / Verifikasi Mitra - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Verifikasi Mitra</a>
    <h1>Edit / Verifikasi Mitra (<code>Admin::verifikasiMitra</code>)</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post" enctype="multipart/form-data">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Usaha (PT / CV / UD)</label>
            <input type="text" name="nama_usaha" value="<?php echo htmlspecialchars($data['nama_usaha']); ?>" required>
        </div>
        <div class="form-group">
            <label>Nama Penanggung Jawab (PIC)</label>
            <input type="text" name="pic" value="<?php echo htmlspecialchars($data['pic']); ?>" required>
        </div>
        <div class="form-group">
            <label>Email</label>
            <input type="email" name="email" value="<?php echo htmlspecialchars($data['email']); ?>">
        </div>
        <div class="form-group">
            <label>No. HP / WhatsApp</label>
            <input type="text" name="no_hp" value="<?php echo htmlspecialchars($data['no_hp']); ?>">
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota" value="<?php echo htmlspecialchars($data['kota']); ?>">
        </div>
        <div class="form-group">
            <label>Kuota Mingguan</label>
            <input type="text" name="kuota_mingguan" value="<?php echo htmlspecialchars($data['kuota_mingguan']); ?>">
        </div>
        <div class="form-group">
            <label>Dokumen</label>
            <input type="text" name="dokumen" value="<?php echo htmlspecialchars($data['dokumen']); ?>">
        </div>
        <div class="form-group">
            <label>Foto KTP Saat Ini (<code>foto_ktp</code>): <b><?php echo htmlspecialchars($data['foto_ktp'] ?: 'Belum ada'); ?></b></label>
            <input type="file" name="file_ktp" accept=".jpg,.jpeg,.png,.webp,.pdf">
            <small>Kosongkan jika tidak ingin mengganti file foto KTP.</small>
        </div>
        <div class="form-group">
            <label>Batas Minimal Order Grosir Kg (<code>batas_minimal</code>)</label>
            <input type="number" name="batas_minimal" min="20" value="<?php echo (int) ($data['batas_minimal'] ?: 20); ?>" required>
        </div>
        <div class="form-group">
            <label>Status Verifikasi (<code>status_verifikasi</code>)</label>
            <select name="status_verifikasi">
                <option value="pending" <?php if ($st == "pending") echo "selected"; ?>>Pending (Menunggu)</option>
                <option value="disetujui" <?php if ($st == "disetujui") echo "selected"; ?>>Disetujui</option>
                <option value="ditolak" <?php if ($st == "ditolak") echo "selected"; ?>>Ditolak</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
