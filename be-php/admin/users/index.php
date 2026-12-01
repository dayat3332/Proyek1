<?php
include "../../koneksi.php";

// Ambil semua data user, yang terbaru di atas
$hasil = mysqli_query($koneksi, "SELECT * FROM users ORDER BY id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Data Pengguna - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <h1>Data Pengguna (Class <code>Pengguna</code>)</h1>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah Pengguna</a>

    <table>
        <tr>
            <th>ID</th>
            <th>Nama</th>
            <th>Email</th>
            <th>No. WA / HP</th>
            <th>Kota</th>
            <th>Role &amp; Batas Order</th>
            <th>Status</th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="8">Belum ada data.</td>
            </tr>
        <?php } ?>

        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <tr>
                <td>#<?php echo $data['id']; ?></td>
                <td><?php echo htmlspecialchars($data['nama']); ?></td>
                <td><?php echo htmlspecialchars($data['email']); ?></td>
                <td><?php echo htmlspecialchars($data['no_wa'] ?: $data['no_hp']); ?></td>
                <td><?php echo htmlspecialchars($data['kota']); ?></td>
                <td>
                    <b><?php echo $data['role']; ?></b><br>
                    <?php if ($data['role'] === 'user') { ?>
                        <small>PelangganUmum (maks: <?php echo (int) ($data['batas_maksimal'] ?: 19); ?> Kg)</small>
                    <?php } elseif ($data['role'] === 'mitra') { ?>
                        <small>MitraGrosir (min: <?php echo (int) ($data['batas_minimal'] ?: 20); ?> Kg)</small>
                    <?php } else { ?>
                        <small>Admin Sistem</small>
                    <?php } ?>
                </td>
                <td><?php echo $data['status']; ?></td>
                <td>
                    <a href="edit.php?id=<?php echo $data['id']; ?>" class="tombol tombol-kecil edit">Edit</a>

                    <form action="hapus.php" method="post" class="form-hapus" onsubmit="return confirm('Yakin mau hapus data ini?')">
        <?php echo csrf_field(); ?>
                        <input type="hidden" name="id" value="<?php echo $data['id']; ?>">
                        <button type="submit" class="tombol-kecil hapus">Hapus</button>
                    </form>
                </td>
            </tr>
        <?php } ?>
    </table>
</div>
</body>
</html>
