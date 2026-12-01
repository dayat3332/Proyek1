<?php
include "../../koneksi.php";

$adminObj = new Admin($koneksi);

// Aksi langsung Admin::verifikasiMitra(id_mitra)
if (isset($_POST['aksi_verifikasi'])) {
    $id_mitra          = (int) $_POST['id_mitra'];
    $status_verifikasi = $_POST['status_verifikasi'];
    if ($adminObj->verifikasiMitra($id_mitra, $status_verifikasi)) {
        header("Location: index.php?pesan=verifikasi");
        exit;
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM mitra ORDER BY id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verifikasi Mitra Grosir - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <h1>Verifikasi Mitra Grosir</h1>
    <p><small>Implementasi <code>Admin::verifikasiMitra(id_mitra)</code> &amp; Class <code>MitraGrosir</code> (<code>foto_ktp</code>, <code>status_verifikasi</code>, <code>batas_minimal = 20</code>)</small></p>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah Mitra Grosir</a>

    <table>
        <tr>
            <th>No</th>
            <th>Nama Usaha &amp; PIC</th>
            <th>Kontak &amp; Kota</th>
            <th>Foto KTP (<code>foto_ktp</code>)</th>
            <th>Batas Minimal</th>
            <th>Status Verifikasi</th>
            <th>Verifikasi Cepat</th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="8">Belum ada data.</td>
            </tr>
        <?php } ?>

        <?php $no = 1; ?>
        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <?php $st = $data['status_verifikasi'] ?: $data['status']; ?>
            <tr>
                <td><?php echo $no++; ?></td>
                <td>
                    <b><?php echo htmlspecialchars($data['nama_usaha']); ?></b><br>
                    PIC: <?php echo htmlspecialchars($data['pic']); ?>
                </td>
                <td>
                    <?php echo htmlspecialchars($data['email']); ?><br>
                    <?php echo htmlspecialchars($data['no_hp']); ?><br>
                    <small><?php echo htmlspecialchars($data['kota']); ?></small>
                </td>
                <td>
                    <?php if (!empty($data['foto_ktp'])) { ?>
                        <code><?php echo htmlspecialchars($data['foto_ktp']); ?></code>
                        <br><a href="../../lihat-ktp.php?id=<?php echo (int) $data['id']; ?>" target="_blank">Lihat File KTP</a>
                    <?php } else { ?>
                        <small>Belum upload KTP</small>
                    <?php } ?>
                    <br><small>Dok: <?php echo htmlspecialchars($data['dokumen']); ?></small>
                </td>
                <td>Min. <?php echo (int) ($data['batas_minimal'] ?: 20); ?> Kg</td>
                <td><b><?php echo htmlspecialchars($st); ?></b></td>
                <td>
                    <form action="" method="post" style="display: inline;">
        <?php echo csrf_field(); ?>
                        <input type="hidden" name="id_mitra" value="<?php echo $data['id']; ?>">
                        <input type="hidden" name="status_verifikasi" value="disetujui">
                        <button type="submit" name="aksi_verifikasi" class="tombol-kecil">Setujui</button>
                    </form>
                    <form action="" method="post" style="display: inline;">
        <?php echo csrf_field(); ?>
                        <input type="hidden" name="id_mitra" value="<?php echo $data['id']; ?>">
                        <input type="hidden" name="status_verifikasi" value="ditolak">
                        <button type="submit" name="aksi_verifikasi" class="tombol-kecil hapus">Tolak</button>
                    </form>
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
