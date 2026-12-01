<?php
include "../../koneksi.php";

$uid   = (int)$_SESSION['user']['id_pengguna'];
$stmt  = $koneksi->prepare("SELECT * FROM po WHERE user_id = ? ORDER BY id DESC");
$stmt->bind_param('i', $uid);
$stmt->execute();
$hasil = $stmt->get_result();
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kontrak PO - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Mitra</a>
    <h1>Kontrak PO Pengiriman</h1>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Buat Kontrak PO</a>

    <table>
        <tr>
            <th>No</th>
            <th>No. PO</th>
            <th>Tujuan</th>
            <th>Varietas &amp; Jumlah</th>
            <th>Jadwal &amp; Armada</th>
            <th>Total Nilai</th>
            <th>Status</th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="8">Belum ada data.</td>
            </tr>
        <?php } ?>

        <?php $no = 1; ?>
        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <tr>
                <td><?php echo $no++; ?></td>
                <td><?php echo htmlspecialchars($data['no_po']); ?></td>
                <td><?php echo htmlspecialchars($data['tujuan']); ?></td>
                <td>
                    <?php echo htmlspecialchars($data['varietas']); ?><br>
                    <?php echo $data['jumlah_peti']; ?> peti
                </td>
                <td>
                    <?php echo $data['jadwal_kirim']; ?><br>
                    <small><?php echo htmlspecialchars($data['armada']); ?></small>
                </td>
                <td>Rp <?php echo number_format($data['total_nilai'], 0, ',', '.'); ?></td>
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
