<?php
include "../../koneksi.php";

if (isset($_POST['simpan'])) {
    $nama   = mysqli_real_escape_string($koneksi, $_POST['nama']);
    $email  = mysqli_real_escape_string($koneksi, $_POST['email']);
    $no_wa  = mysqli_real_escape_string($koneksi, $_POST['no_wa']);
    $kota   = mysqli_real_escape_string($koneksi, $_POST['kota']);
    $role   = mysqli_real_escape_string($koneksi, $_POST['role']);
    $status = mysqli_real_escape_string($koneksi, $_POST['status']);

    $batas_maksimal = ($role === 'user') ? 19 : 0;
    $batas_minimal  = ($role === 'mitra') ? 20 : 0;

    $password = password_hash($_POST['password'], PASSWORD_DEFAULT);

    $sql = "INSERT INTO users (nama, email, password, no_hp, no_wa, kota, role, batas_maksimal, batas_minimal, status)
            VALUES ('$nama', '$email', '$password', '$no_wa', '$no_wa', '$kota', '$role', $batas_maksimal, $batas_minimal, '$status')";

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
    <title>Tambah Pengguna - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data Pengguna</a>
    <h1>Tambah Pengguna</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Lengkap (<code>nama</code>)</label>
            <input type="text" name="nama" required>
        </div>
        <div class="form-group">
            <label>Email (<code>email</code>)</label>
            <input type="email" name="email" required>
        </div>
        <div class="form-group">
            <label>Password (<code>password</code>)</label>
            <input type="password" name="password" required>
        </div>
        <div class="form-group">
            <label>No. WhatsApp (<code>no_wa</code>)</label>
            <input type="text" name="no_wa" placeholder="Contoh: 081234567890" required>
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota">
        </div>
        <div class="form-group">
            <label>Role Turunan Class <code>Pengguna</code></label>
            <select name="role">
                <option value="user">PelangganUmum (batas_maksimal = 19 Kg)</option>
                <option value="mitra">MitraGrosir (batas_minimal = 20 Kg)</option>
                <option value="admin">Admin</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status</label>
            <select name="status">
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
