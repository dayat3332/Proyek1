<?php
include "../../koneksi.php";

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

    $sql = "INSERT INTO mitra (nama_usaha, pic, email, no_hp, kota, kuota_mingguan, dokumen, batas_minimal, status_verifikasi, status)
            VALUES ('$nama_usaha', '$pic', '$email', '$no_hp', '$kota', '$kuota_mingguan', '$dokumen', $batas_minimal, '$status_verifikasi', '$status_verifikasi')";

    if (mysqli_query($koneksi, $sql)) {
        $id_baru = (int) mysqli_insert_id($koneksi);
        if (isset($_FILES['file_ktp']) && $_FILES['file_ktp']['error'] === UPLOAD_ERR_OK) {
            $mitraObj->uploadKTP($id_baru, $_FILES['file_ktp'], __DIR__ . "/../../uploads/ktp");
        }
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
    <title>Tambah Mitra Grosir - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Verifikasi Mitra</a>
    <h1>Tambah Mitra Grosir</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post" enctype="multipart/form-data">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Usaha (PT / CV / UD)</label>
            <input type="text" name="nama_usaha" required>
        </div>
        <div class="form-group">
            <label>Nama Penanggung Jawab (PIC)</label>
            <input type="text" name="pic" required>
        </div>
        <div class="form-group">
            <label>Email</label>
            <input type="email" name="email">
        </div>
        <div class="form-group">
            <label>No. HP / WhatsApp (<code>no_wa</code>)</label>
            <input type="text" name="no_hp">
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota">
        </div>
        <div class="form-group">
            <label>Kuota Mingguan</label>
            <input type="text" name="kuota_mingguan" placeholder="Contoh: 3,0 Ton / Minggu">
        </div>
        <div class="form-group">
            <label>Dokumen Pendukung</label>
            <input type="text" name="dokumen" placeholder="Contoh: NIB, NPWP, SIUP">
        </div>
        <div class="form-group">
            <label>Upload Foto KTP (<code>foto_ktp</code> - <code>MitraGrosir::uploadKTP()</code>)</label>
            <input type="file" name="file_ktp" accept=".jpg,.jpeg,.png,.webp,.pdf">
        </div>
        <div class="form-group">
            <label>Batas Minimal Order Grosir Kg (<code>batas_minimal = 20</code>)</label>
            <input type="number" name="batas_minimal" min="20" value="20" required>
        </div>
        <div class="form-group">
            <label>Status Verifikasi (<code>status_verifikasi</code>)</label>
            <select name="status_verifikasi">
                <option value="pending">Pending (Menunggu)</option>
                <option value="disetujui">Disetujui</option>
                <option value="ditolak">Ditolak</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
