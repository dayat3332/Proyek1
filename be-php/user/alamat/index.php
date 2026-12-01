<?php
include "../../koneksi.php";

$uid   = (int)$_SESSION['user']['id_pengguna'];
$stmt  = $koneksi->prepare("SELECT * FROM alamat WHERE user_id = ? ORDER BY utama DESC, id DESC");
$stmt->bind_param('i', $uid);
$stmt->execute();
$hasil = $stmt->get_result();
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Buku Alamat - User</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard User</a>
    <h1>Buku Alamat</h1>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah Alamat</a>

    <table>
        <tr>
            <th>No</th>
            <th>Label</th>
            <th>Penerima &amp; Kontak</th>
            <th>Alamat Lengkap &amp; Kota</th>
            <th>Prioritas</th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="6">Belum ada data.</td>
            </tr>
        <?php } ?>

        <?php $no = 1; ?>
        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <tr>
                <td><?php echo $no++; ?></td>
                <td><?php echo htmlspecialchars($data['label']); ?></td>
                <td>
                    <b><?php echo htmlspecialchars($data['nama_penerima']); ?></b><br>
                    <?php echo htmlspecialchars($data['no_hp']); ?>
                </td>
                <td>
                    <?php echo htmlspecialchars($data['alamat_lengkap']); ?><br>
                    <?php echo htmlspecialchars($data['kota']); ?>
                    <?php if (!empty($data['kode_pos'])) { ?>
                        (Kode Pos: <b><?php echo htmlspecialchars($data['kode_pos']); ?></b>)
                    <?php } ?>
                </td>
                <td>
                    <?php if ($data['utama'] == 1) { ?>
                        Alamat Utama
                    <?php } else { ?>
                        Cadangan
                    <?php } ?>
                </td>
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
