<?php
include "../../koneksi.php";
require_once __DIR__ . '/../../midtrans.php';
require_once __DIR__ . '/../../biteship.php';
$mc = midtrans_cfg();

$uid         = (int) $_SESSION['user']['id_pengguna'];
$midtransObj = new MidtransAPI($koneksi);

if (isset($_POST['simulasi_biteship'])) {
    $id_pesanan  = (int) ($_POST['id_pesanan'] ?? 0);
    $status_baru = trim((string) ($_POST['status_biteship'] ?? ''));
    $stmt_cek    = $koneksi->prepare("SELECT id FROM pesanan WHERE id = ? AND user_id = ? LIMIT 1");
    $stmt_cek->bind_param('ii', $id_pesanan, $uid);
    $stmt_cek->execute();
    if ($stmt_cek->get_result()->fetch_assoc()) {
        biteship_simulasi_status($koneksi, $id_pesanan, $status_baru);
    }
    header("Location: index.php?pesan=edit");
    exit;
}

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
            b.id AS id_pembayaran, b.order_id, b.token_transaksi, b.status_bayar, b.tanggal_bayar,
            u.id AS id_ulasan, u.rating, u.komentar
     FROM pesanan p
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     LEFT JOIN ulasan u ON u.pesanan_id = p.id
     WHERE p.user_id = ?
     ORDER BY p.id DESC"
);
$stmt_list->bind_param('i', $uid);
$stmt_list->execute();
$hasil = $stmt_list->get_result();
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pesanan Saya - PelangganUmum</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="../index.php">&larr; Kembali ke Dashboard Pelanggan Umum</a>
    <h1>Pesanan Saya, Struk Pembayaran &amp; Ulasan Produk</h1>
    <p><small>Alur: Buat Pesanan &rarr; Bayar via MidtransAPI &rarr; Cetak Struk Lunas &rarr; Pesanan Selesai &rarr; Beri Rating (1–5 ★) &amp; Ulasan Produk.</small></p>

    <?php include "../../pesan.php"; ?>

    <a href="tambah.php" class="tombol">+ Pesan Mangga Eceran (1 - 19 Kg)</a>

    <table>
        <tr>
            <th>Invoice &amp; Tanggal</th>
            <th>Varietas &amp; Skema Harga</th>
            <th>Total Harga</th>
            <th>Midtrans &amp; Struk</th>
            <th>Status Pesanan</th>
            <th>Rating &amp; Ulasan Produk</th>
            <th>Aksi</th>
        </tr>

        <?php if (mysqli_num_rows($hasil) == 0) { ?>
            <tr>
                <td colspan="7">Belum ada data pesanan.</td>
            </tr>
        <?php } ?>

        <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
            <?php
            $st_pesanan = $data['status_pesanan'] ?: $data['status'];
            $jml_kg     = (int) ($data['jumlah_kg'] ?: ($data['jumlah_peti'] * 10));
            $tot_harga  = (float) ($data['total_harga'] ?: $data['total_bayar']);
            ?>
            <tr>
                <td>
                    <b><?php echo htmlspecialchars($data['no_invoice']); ?></b><br>
                    <small><?php echo htmlspecialchars($data['tanggal_pesanan'] ?: $data['dibuat_pada']); ?></small><br>
                    <small>FIFO: <?php echo htmlspecialchars($data['batch_fifo'] ?: '-'); ?></small>
                </td>
                <td>
                    <b><?php echo htmlspecialchars($data['varietas']); ?></b><br>
                    <?php echo $jml_kg; ?> Kg
                    (<?php echo $data['tipe_pesanan'] === 'grosir' ? 'Harga Grosir Mitra' : 'Harga Eceran User'; ?>)
                </td>
                <td>
                    <b>Rp <?php echo number_format($tot_harga, 0, ',', '.'); ?></b>
                    <?php if (!empty($data['ongkir'])) { ?>
                        <br><small>+ Ongkir <?php echo htmlspecialchars(strtoupper(($data['kurir_company'] ?? '') . ' ' . ($data['kurir_type'] ?? ''))); ?>: Rp <?php echo number_format((int)$data['ongkir'], 0, ',', '.'); ?></small>
                        <br><small>Total Bayar: <b>Rp <?php echo number_format($tot_harga + (int)$data['ongkir'], 0, ',', '.'); ?></b></small>
                    <?php } ?>
                    <?php if (!empty($data['resi'])) { ?>
                        <br><small>Resi Biteship: <code><?php echo htmlspecialchars($data['resi']); ?></code> (<b><?php echo htmlspecialchars($data['status_biteship'] ?: '-'); ?></b>)</small>
                    <?php } ?>
                    <?php if ($data['status_bayar'] === 'lunas') { ?>
                        <form action="" method="post" style="margin-top:6px; display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
                            <?php echo csrf_field(); ?>
                            <input type="hidden" name="id_pesanan" value="<?php echo (int)$data['id']; ?>">
                            <select name="status_biteship" style="font-size:11px; padding:3px 5px;">
                                <?php
                                $cur_bs = $data['status_biteship'] ?: 'confirmed';
                                foreach ([
                                    'confirmed'    => '1. Confirmed (Dikonfirmasi)',
                                    'allocated'    => '2. Allocated (Kurir Ditugaskan)',
                                    'picking_up'   => '3. Picking Up (Jemput ke Gudang)',
                                    'picked'       => '4. Picked (Sudah Dijemput)',
                                    'dropping_off' => '5. Dropping Off (Dalam Perjalanan)',
                                    'delivered'    => '6. Delivered (Sampai / Selesai)'
                                ] as $k_bs => $lbl_bs) {
                                    $sel = ($cur_bs === $k_bs) ? 'selected' : '';
                                    echo "<option value=\"$k_bs\" $sel>$lbl_bs</option>";
                                }
                                ?>
                            </select>
                            <button type="submit" name="simulasi_biteship" class="tombol-kecil" style="font-size:11px;">🚚 Simulasi Biteship</button>
                        </form>
                    <?php } ?>
                </td>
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
                                <button type="submit" class="tombol-kecil" style="background:#0284c7; font-size:11px;" title="Simulasikan Settlement Midtrans Sandbox &amp; Buat Resi Biteship">⚡ Simulasi Lunas Sandbox</button>
                            </form>
                        <?php } ?>
                    <?php } ?>
                    <a href="../../struk.php?id=<?php echo $data['id']; ?>&amp;from=user/pesanan/index.php" class="tombol tombol-kecil edit" style="margin-top: 4px;">Lihat Nota Digital</a>
                    <br><small style="color:#64748b; font-size:10.5px;">🖨️ Cetak fisik di perangkat Mitra: <b><?php echo htmlspecialchars($data['status_cetak_mitra'] ?? 'antrean'); ?></b></small>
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
                        <small style="color: #777;">Menunggu pesanan Selesai</small>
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
<script src="<?php echo htmlspecialchars($mc['snap_js']); ?>"
        data-client-key="<?php echo htmlspecialchars($mc['client_key']); ?>"></script>
<script>
async function bayar(id) {
  const body = new URLSearchParams({ id_pembayaran: id, csrf: '<?php echo csrf_token(); ?>' });
  const r = await fetch('snap-token.php', { method: 'POST', body, credentials: 'same-origin' });
  const j = await r.json();
  if (!j.token) { alert(j.error || 'Gagal membuat Snap Token Midtrans'); return; }
  snap.pay(j.token, {
    onSuccess: () => {
      const f = document.getElementById('formLunas_' + id);
      if (f) f.submit(); else location.reload();
    },
    onPending: () => {
      alert('Metode pembayaran Sandbox dipilih! Anda bisa menyimulasikan lunas dengan klik tombol "⚡ Simulasi Lunas Sandbox" atau lewat https://simulator.sandbox.midtrans.com/');
      location.reload();
    },
    onError: () => alert('Pembayaran gagal'),
  });
}
</script>
</body>
</html>
