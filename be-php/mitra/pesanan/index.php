<?php
include "../../koneksi.php";
require_once __DIR__ . '/../../midtrans.php';
$mc = midtrans_cfg();

$uid         = (int) $_SESSION['user']['id_pengguna'];
$midtransObj = new MidtransAPI($koneksi);

if (isset($_POST['bayar_midtrans'])) {
    $id_pembayaran = (int) $_POST['id_pembayaran'];
    $stmt_cek      = $koneksi->prepare("SELECT b.id FROM pembayaran b INNER JOIN pesanan p ON p.id = b.pesanan_id WHERE b.id = ? AND p.user_id = ? LIMIT 1");
    $stmt_cek->bind_param('ii', $id_pembayaran, $uid);
    $stmt_cek->execute();
    if (!$stmt_cek->get_result()->fetch_assoc()) {
        http_response_code(404);
        exit('Data tidak ditemukan');
    }
    $res = $midtransObj->prosesPembayaran($id_pembayaran, $uid, $_SESSION['user']['role'] ?? '');
    if ($res['sukses']) {
        header("Location: index.php?pesan=bayar");
        exit;
    } else {
        http_response_code(403);
        exit($res['pesan']);
    }
}

if (isset($_POST['selesaikan_pesanan'])) {
    $id_pesanan = (int) $_POST['id_pesanan'];
    $stmt_sel   = $koneksi->prepare(
        "UPDATE pesanan p
         INNER JOIN pembayaran b ON b.pesanan_id = p.id
         SET p.status_pesanan = 'Selesai', p.status = 'Selesai'
         WHERE p.id = ? AND p.user_id = ? AND b.status_bayar = 'lunas'"
    );
    $stmt_sel->bind_param('ii', $id_pesanan, $uid);
    $stmt_sel->execute();
    if ($stmt_sel->affected_rows === 0) {
        http_response_code(404);
        exit('Data tidak ditemukan atau pesanan belum lunas');
    }
    header("Location: index.php?pesan=selesai");
    exit;
}

$stmt_list = $koneksi->prepare(
    "SELECT p.*,
            b.id AS id_pembayaran, b.order_id, b.token_transaksi, b.status_bayar,
            u.id AS id_ulasan, u.rating, u.komentar
     FROM pesanan p
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     LEFT JOIN ulasan u ON u.pesanan_id = p.id
     WHERE p.tipe_pesanan = 'grosir' AND p.user_id = ?
     ORDER BY p.id DESC"
);
$stmt_list->bind_param('i', $uid);
$stmt_list->execute();
$hasil = $stmt_list->get_result();

// Antrean cetak struk pesanan dari semua device pembeli untuk dicetak di printer thermal perangkat Mitra
$antrean_cetak = mysqli_query(
    $koneksi,
    "SELECT p.*, b.status_bayar, u.nama AS nama_pembeli
     FROM pesanan p
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     LEFT JOIN users u ON u.id = p.user_id
     ORDER BY (p.status_cetak_mitra = 'antrean') DESC, p.id DESC
     LIMIT 30"
);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pesanan Grosir - MitraGrosir</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Mitra Grosir</a>
    <h1>Pesanan Grosir, Cetak Struk &amp; Ulasan (<code>MitraGrosir::pesanGrosir</code>)</h1>
    <p><small>Batas minimal order grosir: <code>batas_minimal = 20</code> Kg dengan harga khusus <code>harga_grosir</code>, stok FIFO, Struk Lunas, &amp; Rating Ulasan.</small></p>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Buat Pesanan Grosir (&ge; 20 Kg)</a>

    <table>
        <tr>
            <th>No</th>
            <th>Invoice &amp; Tanggal</th>
            <th>Varian Mangga &amp; Jumlah Kg</th>
            <th>Batch FIFO</th>
            <th>Total Harga Grosir</th>
            <th>Midtrans &amp; Struk</th>
            <th>Status Pesanan</th>
            <th>Rating &amp; Ulasan</th>
        </tr>

        <?php if (!$hasil || mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="8">Belum ada pesanan grosir.</td>
            </tr>
        <?php } else { ?>
            <?php $no = 1; ?>
            <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
                <?php $st_pesanan = $data['status_pesanan'] ?: $data['status']; ?>
                <tr>
                    <td><?php echo $no++; ?></td>
                    <td>
                        <b><?php echo htmlspecialchars($data['no_invoice']); ?></b><br>
                        <small><?php echo htmlspecialchars($data['tanggal_pesanan'] ?: $data['dibuat_pada']); ?></small>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars($data['varietas']); ?></b><br>
                        <?php echo (int) $data['jumlah_kg']; ?> Kg (<?php echo (int) $data['jumlah_peti']; ?> peti)
                    </td>
                    <td><small><?php echo htmlspecialchars($data['batch_fifo'] ?: '-'); ?></small></td>
                    <td><b>Rp <?php echo number_format($data['total_harga'] ?: $data['total_bayar'], 0, ',', '.'); ?></b></td>
                    <td>
                        <?php if (!empty($data['token_transaksi']) || !empty($data['id_pembayaran'])) { ?>
                            <small>Status: <b><?php echo htmlspecialchars($data['status_bayar']); ?></b></small><br>
                            <?php if ($data['status_bayar'] !== 'lunas') { ?>
                                <button type="button" class="tombol tombol-kecil"
                                        onclick="bayar(<?php echo (int)$data['id_pembayaran']; ?>)">💳 Bayar (Midtrans Snap)</button>
                                <form id="formLunas_<?php echo (int)$data['id_pembayaran']; ?>" action="" method="post" style="margin-top:4px;">
                                    <?php echo csrf_field(); ?>
                                    <input type="hidden" name="id_pembayaran" value="<?php echo (int)$data['id_pembayaran']; ?>">
                                    <input type="hidden" name="bayar_midtrans" value="1">
                                    <button type="submit" class="tombol-kecil" style="background:#0284c7; font-size:11px;">⚡ Simulasi Lunas Sandbox</button>
                                </form>
                            <?php } ?>
                        <?php } ?>
                        <a href="../../struk.php?id=<?php echo $data['id']; ?>&amp;from=mitra/pesanan/index.php" class="tombol tombol-kecil edit" style="margin-top: 4px;">🖨️ Cetak Struk (Printer Mitra)</a>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars($st_pesanan); ?></b>
                        <?php if ($st_pesanan !== 'Selesai') { ?>
                            <form action="" method="post" style="margin-top: 5px;">
        <?php echo csrf_field(); ?>
                                <input type="hidden" name="id_pesanan" value="<?php echo $data['id']; ?>">
                                <button type="submit" name="selesaikan_pesanan" class="tombol-kecil">Tandai Selesai</button>
                            </form>
                        <?php } ?>
                    </td>
                    <td>
                        <?php if (!empty($data['id_ulasan'])) { ?>
                            <span style="color: #e67e22; font-weight: bold;">
                                <?php echo UlasanProduk::formatBintang((float) $data['rating']); ?> (<?php echo (int) $data['rating']; ?>/5)
                            </span><br>
                            <small><i>"<?php echo htmlspecialchars($data['komentar']); ?>"</i></small>
                        <?php } elseif ($st_pesanan === 'Selesai') { ?>
                            <a href="../../ulasan.php?pesanan_id=<?php echo $data['id']; ?>" class="tombol tombol-kecil">+ Beri Rating &amp; Ulasan</a>
                        <?php } else { ?>
                            <small style="color: #777;">Menunggu Selesai</small>
                        <?php } ?>
                    </td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>

    <h2 style="margin-top:32px;">🖨️ Antrean Cetak Struk Pesanan Masuk (Printer Thermal di Perangkat Mitra)</h2>
    <p><small>Pesanan yang dibuat oleh Pelanggan dari HP/perangkat lain otomatis masuk ke daftar antrean cetak di bawah ini untuk dicetak di printer thermal (POS58 / TM-58V) yang terpasang di perangkat Mitra.</small></p>
    <table>
        <tr>
            <th>Invoice &amp; Waktu</th>
            <th>Pembeli (Device Pelanggan)</th>
            <th>Produk &amp; Berat</th>
            <th>Total &amp; Pembayaran</th>
            <th>Status Cetak Mitra</th>
            <th>Aksi Cetak di Perangkat Mitra</th>
        </tr>
        <?php if (!$antrean_cetak || mysqli_num_rows($antrean_cetak) == 0) { ?>
            <tr><td colspan="6">Belum ada antrean struk pesanan.</td></tr>
        <?php } else { ?>
            <?php while ($ac = mysqli_fetch_assoc($antrean_cetak)) { ?>
                <tr>
                    <td>
                        <b><?php echo htmlspecialchars($ac['no_invoice']); ?></b><br>
                        <small><?php echo htmlspecialchars($ac['dibuat_pada']); ?></small>
                    </td>
                    <td>
                        <b><?php echo htmlspecialchars($ac['nama_pembeli'] ?: 'Pelanggan'); ?></b><br>
                        <small>WA: <?php echo htmlspecialchars($ac['no_wa'] ?: '-'); ?></small>
                    </td>
                    <td>
                        <?php echo htmlspecialchars($ac['varietas']); ?><br>
                        <small><?php echo (int) $ac['jumlah_kg']; ?> Kg (<?php echo htmlspecialchars($ac['tipe_pesanan']); ?>)</small>
                    </td>
                    <td>
                        <b>Rp <?php echo number_format((float)$ac['total_harga'] + (int)($ac['ongkir'] ?? 0), 0, ',', '.'); ?></b><br>
                        <small>Bayar: <b><?php echo htmlspecialchars($ac['status_bayar'] ?: 'belum_bayar'); ?></b></small>
                    </td>
                    <td>
                        <?php if (($ac['status_cetak_mitra'] ?? 'antrean') === 'tercetak') { ?>
                            <span style="background:#dcfce7;color:#15803d;padding:3px 8px;border-radius:99px;font-size:11px;font-weight:bold;">✓ Sudah Dicetak</span>
                        <?php } else { ?>
                            <span style="background:#fef9c3;color:#a16207;padding:3px 8px;border-radius:99px;font-size:11px;font-weight:bold;">⏳ Menunggu Cetak Mitra</span>
                        <?php } ?>
                    </td>
                    <td>
                        <a href="../../struk.php?id=<?php echo (int)$ac['id']; ?>&amp;from=mitra/pesanan/index.php" class="tombol tombol-kecil">🖨️ Buka &amp; Cetak di Printer Mitra</a>
                    </td>
                </tr>
            <?php } ?>
        <?php } ?>
    </table>
</div>
<script src="<?php echo htmlspecialchars($mc['snap_js']); ?>"
        data-client-key="<?php echo htmlspecialchars($mc['client_key']); ?>"></script>
<script>
async function bayar(id) {
  const body = new URLSearchParams({ id_pembayaran: id, csrf: '<?php echo csrf_token(); ?>' });
  const r = await fetch('snap-token.php', { method: 'POST', body, credentials: 'same-origin' });
  const j = await r.json();
  if (!j.token) { alert(j.error || 'Gagal'); return; }
  snap.pay(j.token, {
    onSuccess: () => {
      const f = document.getElementById('formLunas_' + id);
      if (f) f.submit(); else location.reload();
    },
    onPending: () => {
      alert('Metode pembayaran Sandbox dipilih! Klik tombol "⚡ Simulasi Lunas Sandbox" untuk menyimulasikan settlement.');
      location.reload();
    },
    onError: () => alert('Pembayaran gagal'),
  });
}
</script>
</body>
</html>
