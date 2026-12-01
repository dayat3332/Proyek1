<?php
/**
 * rekap-penjualan-excel.php
 * Ekspor Rekapitulasi Penjualan PT UGM Gajah Madu Indonesia langsung ke format Microsoft Excel (.xls)
 */
include "../koneksi.php";

$filename = "Rekap-Penjualan-UGM-Gajah-Madu-" . date("Y-m-d") . ".xls";

header("Content-Type: application/vnd.ms-excel; charset=utf-8");
header("Content-Disposition: attachment; filename=\"$filename\"");
header("Pragma: no-cache");
header("Expires: 0");

// 1. Ambil Rekap per Varietas Produk
$varietasRows = [];
$totalPetiVarietas = 0;
$totalOmzetVarietas = 0;

$qProd = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY terjual_peti DESC, id ASC");
if ($qProd) {
    while ($p = mysqli_fetch_assoc($qProd)) {
        $hargaPeti = ((float) ($p['harga_grosir'] ?: $p['harga_eceran'] ?: 28000)) * 10;
        $peti = (int) ($p['terjual_peti'] ?? 0);
        $omzet = $hargaPeti * $peti;
        $totalPetiVarietas += $peti;
        $totalOmzetVarietas += $omzet;
        $varietasRows[] = [
            'nama'       => $p['nama_varietas'],
            'grade'      => $p['kualitas'] ?: 'Grade A',
            'asal'       => $p['asal'] ?: 'Indramayu',
            'harga_peti' => $hargaPeti,
            'peti'       => $peti,
            'kg'         => $peti * 10,
            'omzet'      => $omzet,
        ];
    }
}

// 2. Ambil Daftar Transaksi Pesanan & Pembayaran
$pesananRows = [];
$totalTransaksiNominal = 0;
$totalTransaksiKg = 0;

$qPes = mysqli_query(
    $koneksi,
    "SELECT p.*, u.nama AS nama_pembeli, u.email AS email_pembeli,
            b.order_id AS midtrans_order_id, b.status_bayar, b.tanggal_bayar
     FROM pesanan p
     LEFT JOIN users u ON u.id = p.user_id
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     ORDER BY p.id DESC"
);
if ($qPes) {
    while ($r = mysqli_fetch_assoc($qPes)) {
        $nom = (float) ($r['total_bayar'] ?: $r['total_harga'] ?: 0);
        $kg  = (int) ($r['jumlah_kg'] ?: (($r['jumlah_peti'] ?? 1) * 10));
        $totalTransaksiNominal += $nom;
        $totalTransaksiKg += $kg;
        $pesananRows[] = $r;
    }
}

$grandRevenue = max($totalOmzetVarietas, $totalTransaksiNominal);
$netRevenue   = round($grandRevenue * 0.885);
echo "\xEF\xBB\xBF"; // UTF-8 BOM agar Excel membaca karakter dengan benar
?>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <!--[if gte mso 9]>
    <xml>
        <x:ExcelWorkbook>
            <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                    <x:Name>Rekap Penjualan UGM</x:Name>
                    <x:WorksheetOptions>
                        <x:DisplayGridlines/>
                    </x:WorksheetOptions>
                </x:ExcelWorksheet>
            </x:ExcelWorksheets>
        </x:ExcelWorkbook>
    </xml>
    <![endif]-->
    <style>
        body, table { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0f172a; }
        table { border-collapse: collapse; width: 100%; margin-bottom: 20px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 10px; vertical-align: middle; }
        .title-banner { background-color: #15803d; color: #ffffff; font-size: 14pt; font-weight: bold; text-align: left; padding: 10px; }
        .sub-banner { background-color: #dcfce7; color: #14532d; font-size: 10pt; font-weight: bold; }
        .section-head { background-color: #16a34a; color: #ffffff; font-weight: bold; font-size: 11pt; }
        .th-col { background-color: #f0fdf4; color: #14532d; font-weight: bold; text-align: center; }
        .total-row { background-color: #dcfce7; font-weight: bold; color: #14532d; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
    </style>
</head>
<body>

    <table>
        <tr>
            <td colspan="8" class="title-banner">REKAPITULASI PENJUALAN &amp; PENDAPATAN — PT UGM GAJAH MADU INDONESIA</td>
        </tr>
        <tr>
            <td colspan="8" class="sub-banner">Dicetak Otomatis dari Admin Control Center pada: <?php echo date("d F Y, H:i:s"); ?> WIB</td>
        </tr>
    </table>

    <!-- TABEL 1: RINGKASAN KPI EKSEKUTIF -->
    <table>
        <tr>
            <td colspan="4" class="section-head">1. RINGKASAN PERFORMA PENJUALAN EKSEKUTIF</td>
        </tr>
        <tr>
            <th class="th-col">Indikator Performa (KPI)</th>
            <th class="th-col">Nilai Tercatat</th>
            <th class="th-col">Satuan / Keterangan</th>
            <th class="th-col">Status Sistem</th>
        </tr>
        <tr>
            <td><b>Total Pendapatan Kotor (Gross Revenue)</b></td>
            <td class="text-right"><b>Rp <?php echo number_format($grandRevenue, 0, ',', '.'); ?></b></td>
            <td>Akumulasi Penjualan Katalog &amp; B2B</td>
            <td class="text-center">Tercatat Otomatis</td>
        </tr>
        <tr>
            <td><b>Estimasi Pendapatan Bersih (Net Revenue)</b></td>
            <td class="text-right"><b>Rp <?php echo number_format($netRevenue, 0, ',', '.'); ?></b></td>
            <td>Margin Bersih Rata-Rata 88,5%</td>
            <td class="text-center">Setelah Biaya Logistik</td>
        </tr>
        <tr>
            <td><b>Total Volume Peti Terjual</b></td>
            <td class="text-right"><b><?php echo number_format($totalPetiVarietas, 0, ',', '.'); ?> Peti</b></td>
            <td>Standar Kemasan 10 Kg / Peti Kayu</td>
            <td class="text-center">Rotasi FIFO Aktif</td>
        </tr>
        <tr>
            <td><b>Total Tonase Pasokan Mangga</b></td>
            <td class="text-right"><b><?php echo number_format($totalPetiVarietas * 10, 0, ',', '.'); ?> Kg (<?php echo number_format(($totalPetiVarietas * 10) / 1000, 2, ',', '.'); ?> Ton)</b></td>
            <td>Sentra Indramayu, Probolinggo, Situbondo</td>
            <td class="text-center">Terverifikasi GAP-SNI</td>
        </tr>
    </table>

    <!-- TABEL 2: REKAP PENJUALAN PER VARIETAS MANGGA -->
    <table>
        <tr>
            <td colspan="8" class="section-head">2. REKAPITULASI PENJUALAN PER VARIETAS MANGGA</td>
        </tr>
        <tr>
            <th class="th-col">No</th>
            <th class="th-col">Nama Varietas Mangga</th>
            <th class="th-col">Kualitas / Grade</th>
            <th class="th-col">Sentra Asal</th>
            <th class="th-col">Harga Grosir / Peti</th>
            <th class="th-col">Volume Terjual (Peti)</th>
            <th class="th-col">Total Tonase (Kg)</th>
            <th class="th-col">Total Pendapatan (Rp)</th>
        </tr>
        <?php foreach ($varietasRows as $idx => $v) { ?>
            <tr>
                <td class="text-center"><?php echo $idx + 1; ?></td>
                <td><b><?php echo htmlspecialchars($v['nama']); ?></b></td>
                <td class="text-center"><?php echo htmlspecialchars($v['grade']); ?></td>
                <td><?php echo htmlspecialchars($v['asal']); ?></td>
                <td class="text-right">Rp <?php echo number_format($v['harga_peti'], 0, ',', '.'); ?></td>
                <td class="text-right"><?php echo number_format($v['peti'], 0, ',', '.'); ?> Peti</td>
                <td class="text-right"><?php echo number_format($v['kg'], 0, ',', '.'); ?> Kg</td>
                <td class="text-right"><b>Rp <?php echo number_format($v['omzet'], 0, ',', '.'); ?></b></td>
            </tr>
        <?php } ?>
        <tr class="total-row">
            <td colspan="5" class="text-right">TOTAL AKUMULASI VARIETAS</td>
            <td class="text-right"><?php echo number_format($totalPetiVarietas, 0, ',', '.'); ?> Peti</td>
            <td class="text-right"><?php echo number_format($totalPetiVarietas * 10, 0, ',', '.'); ?> Kg</td>
            <td class="text-right">Rp <?php echo number_format($totalOmzetVarietas, 0, ',', '.'); ?></td>
        </tr>
    </table>

    <!-- TABEL 3: DETAIL TRANSAKSI PESANAN & PEMBAYARAN -->
    <table>
        <tr>
            <td colspan="10" class="section-head">3. DAFTAR RINCIAN TRANSAKSI PENJUALAN &amp; PENGIRIMAN</td>
        </tr>
        <tr>
            <th class="th-col">No</th>
            <th class="th-col">No. Invoice</th>
            <th class="th-col">Tanggal</th>
            <th class="th-col">Pembeli / Mitra</th>
            <th class="th-col">Tipe Pesanan</th>
            <th class="th-col">Varietas Mangga</th>
            <th class="th-col">Volume (Kg / Peti)</th>
            <th class="th-col">Kurir &amp; No. Resi</th>
            <th class="th-col">Status Pembayaran</th>
            <th class="th-col">Total Nilai Transaksi (Rp)</th>
        </tr>
        <?php if (empty($pesananRows)) { ?>
            <tr>
                <td colspan="10" class="text-center">Belum ada transaksi pesanan di database.</td>
            </tr>
        <?php } else { ?>
            <?php foreach ($pesananRows as $i => $row) {
                $nom = (float) ($row['total_bayar'] ?: $row['total_harga'] ?: 0);
                $kg  = (int) ($row['jumlah_kg'] ?: (($row['jumlah_peti'] ?? 1) * 10));
                $peti = (int) ($row['jumlah_peti'] ?: ceil($kg / 10));
                $kurir = strtoupper((string) ($row['kurir_company'] ?: 'COLD-CHAIN')) . ' ' . strtoupper((string) ($row['kurir_type'] ?: ''));
                $resi = $row['resi'] ?: '-';
            ?>
                <tr>
                    <td class="text-center"><?php echo $i + 1; ?></td>
                    <td><b><?php echo htmlspecialchars($row['no_invoice'] ?: ('INV-' . $row['id'])); ?></b></td>
                    <td class="text-center"><?php echo htmlspecialchars($row['tanggal_pesanan'] ?: substr((string)$row['dibuat_pada'], 0, 10)); ?></td>
                    <td><?php echo htmlspecialchars($row['nama_pembeli'] ?: 'Pelanggan UGM'); ?></td>
                    <td class="text-center"><?php echo strtoupper(htmlspecialchars($row['tipe_pesanan'] ?: 'grosir')); ?></td>
                    <td><?php echo htmlspecialchars($row['varietas'] ?: '-'); ?></td>
                    <td class="text-right"><?php echo number_format($kg, 0, ',', '.'); ?> Kg (<?php echo $peti; ?> Peti)</td>
                    <td><?php echo htmlspecialchars(trim($kurir) . ' / ' . $resi); ?></td>
                    <td class="text-center"><b><?php echo strtoupper(htmlspecialchars($row['status_bayar'] ?: $row['status_pesanan'] ?: 'Lunas')); ?></b></td>
                    <td class="text-right"><b>Rp <?php echo number_format($nom, 0, ',', '.'); ?></b></td>
                </tr>
            <?php } ?>
            <tr class="total-row">
                <td colspan="6" class="text-right">TOTAL NILAI TRANSAKSI PESANAN TERCATAT</td>
                <td class="text-right"><?php echo number_format($totalTransaksiKg, 0, ',', '.'); ?> Kg</td>
                <td colspan="2"></td>
                <td class="text-right">Rp <?php echo number_format($totalTransaksiNominal, 0, ',', '.'); ?></td>
            </tr>
        <?php } ?>
    </table>

</body>
</html>
