<?php
include "../../koneksi.php";
require_once __DIR__ . '/../../biteship.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['retry_biteship_id'])) {
    $pid = (int) $_POST['retry_biteship_id'];
    if (biteship_buat_order($koneksi, $pid)) {
        header("Location: index.php?pesan=tambah");
        exit;
    } else {
        header("Location: index.php?pesan=gagal");
        exit;
    }
}

$hasil = mysqli_query($koneksi, "SELECT * FROM pengiriman ORDER BY id DESC");
$hasil_biteship = mysqli_query(
    $koneksi,
    "SELECT p.*, b.status_bayar
     FROM pesanan p
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     WHERE p.kurir_company IS NOT NULL AND p.kurir_company != ''
     ORDER BY p.id DESC"
);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Data Pengiriman - Admin</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Admin</a>
    <h1>Data Pengiriman</h1>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Tambah Pengiriman</a>

    <table>
        <tr>
            <th>No</th>
            <th>No. Surat Jalan</th>
            <th>Mitra &amp; Tujuan</th>
            <th>Barang &amp; Jumlah</th>
            <th>Armada</th>
            <th>Nilai Barang</th>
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
                <td><?php echo htmlspecialchars($data['no_surat_jalan']); ?></td>
                <td>
                    <b><?php echo htmlspecialchars($data['nama_mitra']); ?></b><br>
                    <?php echo htmlspecialchars($data['kota_tujuan']); ?>
                </td>
                <td>
                    <?php echo htmlspecialchars($data['varietas']); ?><br>
                    <?php echo $data['jumlah_peti']; ?> peti
                </td>
                <td><?php echo htmlspecialchars($data['armada']); ?></td>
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

    <h2 style="margin-top: 32px;">Pengiriman Kurir Eceran (Integrasi Biteship API)</h2>
    <table>
        <tr>
            <th>Invoice</th>
            <th>Tujuan &amp; Barang</th>
            <th>Kurir &amp; Ongkir</th>
            <th>Biteship Order ID &amp; Resi</th>
            <th>Status Biteship</th>
            <th>Aksi</th>
        </tr>
        <?php if (!$hasil_biteship || mysqli_num_rows($hasil_biteship) == 0) { ?>
            <tr>
                <td colspan="6">Belum ada pesanan dengan kurir Biteship.</td>
            </tr>
        <?php } else { ?>
            <?php while ($bs = mysqli_fetch_assoc($hasil_biteship)) { ?>
                <tr>
                    <td>
                        <b><?php echo htmlspecialchars($bs['no_invoice']); ?></b><br>
                        <small>Bayar: <?php echo htmlspecialchars($bs['status_bayar'] ?? '-'); ?></small>
                    </td>
                    <td>
                        <?php echo htmlspecialchars($bs['varietas']); ?> (<?php echo (int)$bs['jumlah_kg']; ?> Kg)<br>
                        <small><?php echo htmlspecialchars($bs['alamat_tujuan']); ?></small>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars(strtoupper(($bs['kurir_company'] ?? '') . ' ' . ($bs['kurir_type'] ?? ''))); ?></b><br>
                        Rp <?php echo number_format((int)($bs['ongkir'] ?? 0), 0, ',', '.'); ?>
                    </td>
                    <td>
                        Order ID: <code><?php echo htmlspecialchars($bs['biteship_order_id'] ?: '-'); ?></code><br>
                        Resi: <b><?php echo htmlspecialchars($bs['resi'] ?: '-'); ?></b>
                    </td>
                    <td><b><?php echo htmlspecialchars($bs['status_biteship'] ?: 'belum_dibuat'); ?></b></td>
                    <td>
                        <?php if (empty($bs['biteship_order_id']) && ($bs['status_bayar'] ?? '') === 'lunas') { ?>
                            <form action="" method="post">
                                <?php echo csrf_field(); ?>
                                <input type="hidden" name="retry_biteship_id" value="<?php echo (int)$bs['id']; ?>">
                                <button type="submit" class="tombol-kecil">Coba buat order lagi</button>
                            </form>
                        <?php } else { ?>
                            <small style="color:#666;">Terproses</small>
                        <?php } ?>
                    </td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>
</div>
</body>
</html>
