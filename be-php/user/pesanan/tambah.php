<?php
include "../../koneksi.php";
require_once __DIR__ . '/../../biteship.php';

if (empty($_SESSION['user']['id_pengguna'])) {
    header('Location: ../../login.php'); exit;
}
if (($_SESSION['user']['role'] ?? '') !== 'user') {
    http_response_code(403); exit('Akses ditolak');
}
$user_id = (int)$_SESSION['user']['id_pengguna'];

$pelangganObj = new PelangganUmum($koneksi);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $produk_id = (int) ($_POST['produk_id'] ?? 0);
    $jumlah_kg = (int) ($_POST['jumlah_kg'] ?? 0);
    $alamat_id = (int) ($_POST['alamat_id'] ?? 0);
    $kurir_raw = trim($_POST['kurir_pilihan'] ?? ''); // format: company|type
    $no_wa     = trim($_POST['no_wa'] ?? '081333333333');
    $metode    = $_POST['metode_bayar'] ?? 'Midtrans Snap (QRIS)';

    // Pastikan alamat milik user ini (anti IDOR)
    $st_al = $koneksi->prepare("SELECT * FROM alamat WHERE id = ? AND user_id = ? LIMIT 1");
    $st_al->bind_param('ii', $alamat_id, $user_id);
    $st_al->execute();
    $al_row = $st_al->get_result()->fetch_assoc();

    if (!$al_row || empty($al_row['kode_pos'])) {
        http_response_code(400);
        $error = "Alamat tujuan atau kode pos belum dipilih / belum lengkap.";
    } elseif (strpos($kurir_raw, '|') === false) {
        http_response_code(400);
        $error = "Silakan pilih layanan kurir ekspedisi terlebih dahulu.";
    } else {
        [$kurir_company, $kurir_type] = explode('|', $kurir_raw, 2);

        // Aturan keamanan: panggil biteship_rates di server untuk mengambil harga asli
        $rates_res   = biteship_rates($al_row['kode_pos'], $jumlah_kg * 1000, 38000 * $jumlah_kg, $kurir_company);
        $ongkir_asli = null;
        if ($rates_res['ok']) {
            foreach (($rates_res['data']['pricing'] ?? []) as $pr) {
                if (($pr['company'] ?? '') === $kurir_company && ($pr['type'] ?? '') === $kurir_type) {
                    $ongkir_asli = (int) ($pr['price'] ?? 0);
                    break;
                }
            }
        }

        if ($ongkir_asli === null) {
            http_response_code(502);
            $error = "Gagal memverifikasi tarif kurir ke server Biteship. Silakan pilih ulang kurir.";
        } else {
            $teks_alamat = $al_row['alamat_lengkap'] . ", " . $al_row['kota'] . " (" . $al_row['kode_pos'] . ")";
            $hasil = $pelangganObj->pesanEceran(
                $produk_id,
                $jumlah_kg,
                $teks_alamat,
                $metode,
                $no_wa,
                $user_id,
                $ongkir_asli,
                $alamat_id,
                $kurir_company,
                $kurir_type
            );

            if ($hasil['sukses']) {
                header("Location: index.php?pesan=tambah");
                exit;
            } else {
                http_response_code(400);
                $error = $hasil['pesan'];
            }
        }
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
$daftar_alamat = mysqli_query($koneksi, "SELECT * FROM alamat WHERE user_id = $user_id ORDER BY utama DESC, id DESC");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pesan Mangga Eceran - PelangganUmum</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Pesanan Saya</a>
    <h1>Pesan Mangga Eceran (<code>PelangganUmum::pesanEceran</code> + Biteship)</h1>
    <p><small>Otomatis menghitung ongkir resmi Biteship berdasarkan Kode Pos Buku Alamat &amp; berat (Kg), memverifikasi ulang harga ongkir di server, dan menambahkannya ke tagihan Midtrans.</small></p>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Varietas Mangga (<code>ProdukMangga</code>)</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>">
                        <?php echo htmlspecialchars($p['varian_mangga'] ?: $p['nama_varietas']); ?>
                        — Harga Eceran: Rp <?php echo number_format($p['harga_eceran'], 0, ',', '.'); ?>/Kg
                        (Stok: <?php echo (int) $p['stok_kg']; ?> Kg)
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Jumlah Kg (<code>jumlah_kg</code> — Maksimal 19 Kg untuk Pelanggan Umum)</label>
            <input type="number" name="jumlah_kg" id="inputJumlahKg" value="5" min="1" max="19" required onchange="muatTarifOngkir()">
        </div>
        <div class="form-group">
            <label>Nomor WhatsApp Penerima Notifikasi (<code>no_wa</code> - <code>BotWhatsAppAPI</code>)</label>
            <input type="text" name="no_wa" value="081333333333" required>
        </div>
        <div class="form-group">
            <label>Alamat Tujuan (Wajib memiliki Kode Pos)</label>
            <select name="alamat_id" id="selectAlamatId" required onchange="muatTarifOngkir()">
                <?php while ($a = mysqli_fetch_assoc($daftar_alamat)) { ?>
                    <?php $teks_alamat = $a['alamat_lengkap'] . ", " . $a['kota'] . " — Kode Pos: " . ($a['kode_pos'] ?: 'Belum ada'); ?>
                    <option value="<?php echo (int)$a['id']; ?>">
                        <?php echo htmlspecialchars($a['label']); ?> - <?php echo htmlspecialchars($teks_alamat); ?>
                    </option>
                <?php } ?>
            </select>
            <small>Alamat diambil dari Buku Alamat. <a href="../alamat/tambah.php">Tambah / Edit Kode Pos Alamat</a>.</small>
        </div>
        <div class="form-group">
            <label>Pilih Kurir Ekspedisi (Live Tarif <code>biteship_rates</code>)</label>
            <select name="kurir_pilihan" id="selectKurirPilihan" required>
                <option value="">Memuat tarif kurir Biteship...</option>
            </select>
        </div>
        <div class="form-group">
            <label>Metode Pembayaran (<code>MidtransAPI</code>)</label>
            <select name="metode_bayar">
                <option value="Midtrans Snap (QRIS)">Midtrans Snap (QRIS)</option>
                <option value="Midtrans Snap (VA BCA)">Midtrans Snap (VA BCA)</option>
                <option value="Midtrans Snap (GoPay / ShopeePay)">Midtrans Snap (GoPay / ShopeePay)</option>
            </select>
        </div>

        <button type="submit" name="simpan">Pesan Eceran Sekarang</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>

<script>
async function muatTarifOngkir() {
    const selAlamat = document.getElementById('selectAlamatId');
    const inpKg = document.getElementById('inputJumlahKg');
    const selKurir = document.getElementById('selectKurirPilihan');
    if (!selAlamat || !inpKg || !selKurir || !selAlamat.value) return;

    selKurir.innerHTML = '<option value="">Sedang mengambil tarif dari Biteship...</option>';
    const body = new URLSearchParams({
        alamat_id: selAlamat.value,
        jumlah_kg: inpKg.value,
        csrf: '<?php echo csrf_token(); ?>'
    });
    try {
        const r = await fetch('ongkir.php', { method: 'POST', body, credentials: 'same-origin' });
        const j = await r.json();
        if (!j.tarif || !j.tarif.length) {
            selKurir.innerHTML = '<option value="">' + (j.error || 'Tarif tidak tersedia') + '</option>';
            return;
        }
        selKurir.innerHTML = j.tarif.map(t =>
            `<option value="${t.company}|${t.type}">${t.nama} — Rp ${Number(t.harga).toLocaleString('id-ID')} (${t.durasi})</option>`
        ).join('');
    } catch (e) {
        selKurir.innerHTML = '<option value="">Gagal memuat tarif ongkir</option>';
    }
}
document.addEventListener('DOMContentLoaded', muatTarifOngkir);
</script>
</body>
</html>
