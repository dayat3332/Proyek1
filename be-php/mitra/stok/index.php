<?php
include "../../koneksi.php";

$uid   = (int)$_SESSION['user']['id_pengguna'];
$stmt  = $koneksi->prepare("SELECT * FROM stok WHERE user_id = ? ORDER BY dibuat_pada ASC, id ASC");
$stmt->bind_param('i', $uid);
$stmt->execute();
$hasil = $stmt->get_result();
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Batch Stok FIFO - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Mitra</a>
    <h1>Batch Stok Pasokan Mangga (Urutan Antrean FIFO)</h1>
    <p><small>Saat ada pesanan eceran/grosir, <code>ProdukMangga::kurangiStokFIFO()</code> akan memotong batch stok dari urutan paling atas (paling lama masuk) terlebih dahulu.</small></p>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah Batch Stok</a>

    <table>
        <tr>
            <th>Urutan FIFO</th>
            <th>Kode Batch &amp; Waktu Masuk</th>
            <th>Varietas &amp; Asal Kebun</th>
            <th>Grade &amp; Brix</th>
            <th>Harga Grosir / Peti</th>
            <th>Sisa Stok (<code>stok_kg</code>)</th>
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
                <td>#<?php echo $no++; ?></td>
                <td>
                    <b><?php echo htmlspecialchars($data['kode_batch']); ?></b><br>
                    <small><?php echo htmlspecialchars($data['dibuat_pada']); ?></small>
                </td>
                <td>
                    <b><?php echo htmlspecialchars($data['varietas']); ?></b><br>
                    <?php echo htmlspecialchars($data['asal_kebun']); ?>
                </td>
                <td>
                    <?php echo $data['grade']; ?><br>
                    <?php echo htmlspecialchars($data['brix']); ?>
                </td>
                <td>Rp <?php echo number_format($data['harga_per_peti'], 0, ',', '.'); ?></td>
                <td>
                    <b><?php echo (int) $data['stok_kg']; ?> Kg</b><br>
                    <small>(<?php echo (int) $data['jumlah_peti']; ?> peti)</small>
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
