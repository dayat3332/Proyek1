<?php
include "../../koneksi.php";

$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

if (isset($_POST['simpan'])) {
    $nama   = mysqli_real_escape_string($koneksi, $_POST['nama']);
    $email  = mysqli_real_escape_string($koneksi, $_POST['email']);
    $no_wa  = mysqli_real_escape_string($koneksi, $_POST['no_wa']);
    $kota   = mysqli_real_escape_string($koneksi, $_POST['kota']);
    $role   = mysqli_real_escape_string($koneksi, $_POST['role']);
    $status = mysqli_real_escape_string($koneksi, $_POST['status']);

    $batas_maksimal = ($role === 'user') ? 19 : 0;
    $batas_minimal  = ($role === 'mitra') ? 20 : 0;

    $sql = "UPDATE users SET
                nama           = '$nama',
                email          = '$email',
                no_hp          = '$no_wa',
                no_wa          = '$no_wa',
                kota           = '$kota',
                role           = '$role',
                batas_maksimal = $batas_maksimal,
                batas_minimal  = $batas_minimal,
                status         = '$status'
            WHERE id = $id";

    if ($_POST['password'] != "") {
        $password = password_hash($_POST['password'], PASSWORD_DEFAULT);
        $sql = "UPDATE users SET
                    nama           = '$nama',
                    email          = '$email',
                    password       = '$password',
                    no_hp          = '$no_wa',
                    no_wa          = '$no_wa',
                    kota           = '$kota',
                    role           = '$role',
                    batas_maksimal = $batas_maksimal,
                    batas_minimal  = $batas_minimal,
                    status         = '$status'
                WHERE id = $id";
    }

    if (mysqli_query($koneksi, $sql)) {
        header("Location: index.php?pesan=edit");
        exit;
    } else {
        $error = "Gagal mengubah data: " . mysqli_error($koneksi);
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM users WHERE id = $id");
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
    <title>Edit Pengguna - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Data Pengguna</a>
    <h1>Edit Pengguna</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Lengkap (<code>nama</code>)</label>
            <input type="text" name="nama" value="<?php echo htmlspecialchars($data['nama']); ?>" required>
        </div>
        <div class="form-group">
            <label>Email (<code>email</code>)</label>
            <input type="email" name="email" value="<?php echo htmlspecialchars($data['email']); ?>" required>
        </div>
        <div class="form-group">
            <label>Password Baru</label>
            <input type="password" name="password">
            <small>Kosongkan jika tidak ingin mengganti password.</small>
        </div>
        <div class="form-group">
            <label>No. WhatsApp (<code>no_wa</code>)</label>
            <input type="text" name="no_wa" value="<?php echo htmlspecialchars($data['no_wa'] ?: $data['no_hp']); ?>">
        </div>
        <div class="form-group">
            <label>Kota</label>
            <input type="text" name="kota" value="<?php echo htmlspecialchars($data['kota']); ?>">
        </div>
        <div class="form-group">
            <label>Role</label>
            <select name="role">
                <option value="user" <?php if ($data['role'] == "user") echo "selected"; ?>>PelangganUmum (batas_maksimal = 19 Kg)</option>
                <option value="mitra" <?php if ($data['role'] == "mitra") echo "selected"; ?>>MitraGrosir (batas_minimal = 20 Kg)</option>
                <option value="admin" <?php if ($data['role'] == "admin") echo "selected"; ?>>Admin</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status</label>
            <select name="status">
                <option value="aktif" <?php if ($data['status'] == "aktif") echo "selected"; ?>>Aktif</option>
                <option value="nonaktif" <?php if ($data['status'] == "nonaktif") echo "selected"; ?>>Nonaktif</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
