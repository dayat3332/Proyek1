<?php
include "../../koneksi.php";

$midtransObj = new MidtransAPI($koneksi);

if (isset($_POST['proses_midtrans'])) {
    $id_pembayaran = (int) $_POST['id_pembayaran'];
    $uid           = (int) ($_SESSION['user']['id_pengguna'] ?? 0);
    $role          = (string) ($_SESSION['user']['role'] ?? '');
    $res           = $midtransObj->prosesPembayaran($id_pembayaran, $uid, $role);
    if ($res['sukses']) {
        header("Location: index.php?pesan=bayar");
        exit;
    }
}

$sql = "SELECT b.*, p.no_invoice, p.varietas, p.jumlah_kg, p.tipe_pesanan
        FROM pembayaran b
        LEFT JOIN pesanan p ON p.id = b.pesanan_id
        ORDER BY b.id DESC";
$hasil = mysqli_query($koneksi, $sql);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pembayaran, MidtransAPI &amp; Struk - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
            <h1 style="margin-bottom:4px;">Data Pembayaran, MidtransAPI &amp; Cetak Struk</h1>
            <p style="margin:0;"><small>Implementasi Class <code>Pembayaran</code>, Class <code>MidtransAPI</code>, &amp; Class <code>StrukPembayaran</code></small></p>
        </div>
        <a href="../rekap-penjualan-excel.php" style="background:#16a34a;color:#ffffff;text-decoration:none;padding:9px 16px;border-radius:8px;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:6px;">
            Unduh Rekap Penjualan (Excel)
        </a>
    </div>

    <?php include "../../pesan.php"; ?>

    <table>
        <tr>
            <th>ID</th>
            <th>Invoice Pesanan</th>
            <th>Order ID Midtrans (<code>order_id</code>)</th>
            <th>Snap Token (<code>token_transaksi</code>)</th>
            <th>Nominal (<code>nominal</code>)</th>
            <th>Tanggal Bayar</th>
            <th>Status (<code>status_bayar</code>)</th>
            <th>Aksi &amp; Struk</th>
        </tr>

        <?php if (!$hasil || mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="8">Belum ada data pembayaran.</td>
            </tr>
        <?php } else { ?>
            <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
                <tr>
                    <td>#<?php echo $data['id']; ?></td>
                    <td>
                        <b><?php echo htmlspecialchars($data['no_invoice'] ?: ('Pesanan #' . $data['pesanan_id'])); ?></b><br>
                        <small><?php echo htmlspecialchars($data['varietas'] ?? ''); ?> (<?php echo (int) ($data['jumlah_kg'] ?? 0); ?> Kg - <?php echo htmlspecialchars($data['tipe_pesanan'] ?? ''); ?>)</small>
                    </td>
                    <td><code><?php echo htmlspecialchars($data['order_id']); ?></code></td>
                    <td><code><?php echo htmlspecialchars($data['token_transaksi']); ?></code></td>
                    <td>Rp <?php echo number_format($data['nominal'], 0, ',', '.'); ?></td>
                    <td><?php echo htmlspecialchars($data['tanggal_bayar'] ?: '-'); ?></td>
                    <td><b><?php echo htmlspecialchars($data['status_bayar']); ?></b></td>
                    <td>
                        <?php if ($data['status_bayar'] !== 'lunas') { ?>
                            <form action="" method="post" style="margin-bottom: 5px;">
        <?php echo csrf_field(); ?>
                                <input type="hidden" name="id_pembayaran" value="<?php echo $data['id']; ?>">
                                <button type="submit" name="proses_midtrans" class="tombol-kecil">Proses Lunas (Midtrans)</button>
                            </form>
                        <?php } ?>
                        <a href="../../struk.php?id=<?php echo $data['pesanan_id']; ?>&amp;from=admin/pembayaran/index.php" class="tombol tombol-kecil edit">Cetak Struk</a>
                    </td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>
</div>
</body>
</html>
