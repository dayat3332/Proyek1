<?php
include "../../koneksi.php";

$id         = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$uid        = (int) $_SESSION['user']['id_pengguna'];
$pesananObj = new Pesanan($koneksi);

$stmt = $koneksi->prepare("SELECT * FROM pesanan WHERE id = ? AND user_id = ? LIMIT 1");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$data = $stmt->get_result()->fetch_assoc();
if (!$data) { http_response_code(404); exit('Data tidak ditemukan'); }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $alamat_tujuan  = trim($_POST['alamat_tujuan'] ?? '');
    $no_wa          = trim($_POST['no_wa'] ?? '');
    $metode_bayar   = trim($_POST['metode_bayar'] ?? '');
    $status_pesanan = $_POST['status_pesanan'] ?? ($data['status_pesanan'] ?: $data['status']);
    $produk_id      = (int) ($_POST['produk_id'] ?? 0);
    $jumlah_kg      = (int) ($_POST['jumlah_kg'] ?? 0);
    $tipe_pesanan   = $data['tipe_pesanan'] ?: 'eceran';

    if (!in_array($status_pesanan, ['Menunggu Pembayaran', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan'], true)) {
        http_response_code(400);
        exit('Status tidak valid');
    }

    $validasi = $pesananObj->validasiBatasOrder($tipe_pesanan, $jumlah_kg);
    if (!$validasi['valid']) {
        http_response_code(400);
        $error = $validasi['pesan'];
    } else {
        $stmt_p = $koneksi->prepare("SELECT * FROM produk WHERE id = ? LIMIT 1");
        $stmt_p->bind_param('i', $produk_id);
        $stmt_p->execute();
        $produk = $stmt_p->get_result()->fetch_assoc();

        if (!$produk) {
            $error = "Produk tidak ditemukan.";
        } else {
            $varietas     = $produk['nama_varietas'];
            $harga_satuan = ($tipe_pesanan === 'grosir') ? (float) $produk['harga_grosir'] : (float) $produk['harga_eceran'];
            $total_harga  = $pesananObj->hitungTotal($harga_satuan, $jumlah_kg);
            $total_bayar  = (int) round($total_harga);
            $jumlah_peti  = max(1, (int) ceil($jumlah_kg / 10));

            $stmt_up = $koneksi->prepare(
                "UPDATE pesanan SET
                    produk_id      = ?,
                    varietas       = ?,
                    jumlah_kg      = ?,
                    jumlah_peti    = ?,
                    total_harga    = ?,
                    total_bayar    = ?,
                    alamat_tujuan  = ?,
                    no_wa          = ?,
                    metode_bayar   = ?,
                    status_pesanan = ?,
                    status         = ?
                 WHERE id = ? AND user_id = ?"
            );
            $stmt_up->bind_param(
                'isiidisssssii',
                $produk_id,
                $varietas,
                $jumlah_kg,
                $jumlah_peti,
                $total_harga,
                $total_bayar,
                $alamat_tujuan,
                $no_wa,
                $metode_bayar,
                $status_pesanan,
                $status_pesanan,
                $id,
                $uid
            );

            if ($stmt_up->execute()) {
                $stmt_b = $koneksi->prepare("UPDATE pembayaran SET nominal = ?, metode_bayar = ? WHERE pesanan_id = ?");
                $stmt_b->bind_param('dsi', $total_harga, $metode_bayar, $id);
                $stmt_b->execute();
                header("Location: index.php?pesan=edit");
                exit;
            } else {
                $error = "Gagal mengubah data: " . mysqli_error($koneksi);
            }
        }
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
$st_pesanan    = $data['status_pesanan'] ?: $data['status'];
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit Pesanan - User</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Pesanan Saya</a>
    <h1>Edit Pesanan <?php echo htmlspecialchars($data['no_invoice']); ?></h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Varietas Mangga</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>" <?php if ($p['nama_varietas'] == $data['varietas']) echo "selected"; ?>>
                        <?php echo htmlspecialchars($p['nama_varietas']); ?>
                        (Eceran: Rp <?php echo number_format($p['harga_eceran'], 0, ',', '.'); ?>/Kg | Grosir: Rp <?php echo number_format($p['harga_grosir'], 0, ',', '.'); ?>/Kg)
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Jumlah Kg (<code>jumlah_kg</code>)</label>
            <input type="number" name="jumlah_kg" min="1" value="<?php echo (int) ($data['jumlah_kg'] ?: ($data['jumlah_peti'] * 10)); ?>" required>
            <small>Divalidasi dengan <code>Pesanan::validasiBatasOrder()</code> dan dihitung ulang dengan <code>Pesanan::hitungTotal()</code>.</small>
        </div>
        <div class="form-group">
            <label>Nomor WhatsApp (<code>no_wa</code>)</label>
            <input type="text" name="no_wa" value="<?php echo htmlspecialchars($data['no_wa'] ?: '081333333333'); ?>" required>
        </div>
        <div class="form-group">
            <label>Alamat Tujuan</label>
            <input type="text" name="alamat_tujuan" value="<?php echo htmlspecialchars($data['alamat_tujuan']); ?>" required>
        </div>
        <div class="form-group">
            <label>Metode Pembayaran</label>
            <select name="metode_bayar">
                <option value="Midtrans Snap (QRIS)" <?php if ($data['metode_bayar'] == "Midtrans Snap (QRIS)") echo "selected"; ?>>Midtrans Snap (QRIS)</option>
                <option value="Midtrans Snap (VA BCA)" <?php if ($data['metode_bayar'] == "Midtrans Snap (VA BCA)") echo "selected"; ?>>Midtrans Snap (VA BCA)</option>
                <option value="Midtrans Snap (GoPay / ShopeePay)" <?php if ($data['metode_bayar'] == "Midtrans Snap (GoPay / ShopeePay)") echo "selected"; ?>>Midtrans Snap (GoPay / ShopeePay)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status Pesanan (<code>status_pesanan</code>)</label>
            <select name="status_pesanan">
                <option value="Menunggu Pembayaran" <?php if ($st_pesanan == "Menunggu Pembayaran") echo "selected"; ?>>Menunggu Pembayaran</option>
                <option value="Diproses" <?php if ($st_pesanan == "Diproses") echo "selected"; ?>>Diproses</option>
                <option value="Dikirim" <?php if ($st_pesanan == "Dikirim") echo "selected"; ?>>Dikirim</option>
                <option value="Selesai" <?php if ($st_pesanan == "Selesai") echo "selected"; ?>>Selesai</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
