<?php
include "koneksi.php";

if (empty($_SESSION['user']['id_pengguna'])) {
    http_response_code(401);
    exit('Harus login');
}

$id       = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$strukObj = new StrukPembayaran($koneksi);
$data     = $strukObj->ambilDataStruk($id);

if (!$data) {
    http_response_code(404);
    exit("Data struk pesanan tidak ditemukan.");
}

$u    = $_SESSION['user'];
$role = (string) ($u['role'] ?? '');
// Admin & Mitra berhak membuka dan mencetak struk pesanan ke printer thermal di perangkat Mitra
if (!in_array($role, ['admin', 'mitra'], true) && (int) ($data['user_id'] ?? 0) !== (int) $u['id_pengguna']) {
    http_response_code(403);
    exit('Akses ditolak');
}
$bisa_cetak_thermal_mitra = in_array($role, ['admin', 'mitra'], true);

if (isset($_POST['tandai_tercetak']) && $bisa_cetak_thermal_mitra) {
    header('Content-Type: application/json');
    $up = $koneksi->prepare("UPDATE pesanan SET status_cetak_mitra = 'tercetak' WHERE id = ?");
    $up->bind_param('i', $id);
    $up->execute();
    echo json_encode(['ok' => true]);
    exit;
}

$is_lunas   = ($data['status_bayar'] === 'lunas');
$is_grosir  = ($data['tipe_pesanan'] === 'grosir');
$kembali_ke = $_GET['from'] ?? ($is_grosir ? 'mitra/pesanan/index.php' : 'user/pesanan/index.php');
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Struk #<?php echo htmlspecialchars($data['no_invoice']); ?> - UGM Gajah Madu</title>
    <link rel="stylesheet" href="style.css">
    <style>
        body {
            background: #e2e8f0;
            font-family: Arial, sans-serif;
            padding: 20px 10px;
        }
        .struk-toolbar {
            max-width: 310px;
            margin: 0 auto 12px auto;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .struk-toolbar-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
        }
        .btn-cetak-thermal {
            width: 100%;
            padding: 10px 12px;
            background: #16a34a;
            color: #fff;
            border: none;
            border-radius: 6px;
            font-weight: bold;
            font-size: 13px;
            cursor: pointer;
        }
        .btn-cetak-thermal:hover {
            background: #15803d;
        }
        .printer-status-bar {
            font-size: 12px;
            text-align: center;
            padding: 6px 8px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
        }
        .struk-box {
            width: 58mm;
            min-width: 255px;
            max-width: 280px;
            margin: 0 auto;
            padding: 14px 12px;
            background: #fff;
            color: #000;
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            line-height: 1.35;
            border-top: 3px dashed #64748b;
            border-bottom: 3px dashed #64748b;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
            box-sizing: border-box;
        }
        .alfa-center {
            text-align: center;
        }
        .alfa-div {
            text-align: center;
            font-weight: bold;
            white-space: nowrap;
            overflow: hidden;
            margin: 4px 0;
        }
        .alfa-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            gap: 6px;
        }
        .alfa-bold {
            font-weight: bold;
        }
        @media print {
            @page {
                size: 58mm auto;
                margin: 0mm;
            }
            .no-print {
                display: none !important;
            }
            html, body {
                width: 58mm !important;
                max-width: 58mm !important;
                background: #fff !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            .struk-box {
                width: 58mm !important;
                min-width: 0 !important;
                max-width: 58mm !important;
                box-shadow: none !important;
                border: none !important;
                margin: 0 !important;
                padding: 2mm 2.5mm !important;
                font-size: 8.5pt !important;
            }
        }
    </style>
</head>
<body>
<?php
$ongkir_val = (int) ($data['ongkir'] ?? 0);
$total_akhir = (float) $data['total_harga_hitung'] + $ongkir_val;
$nama_pembeli = $data['nama_user'] ?: ($is_grosir ? 'Mitra Grosir' : 'Pelanggan Umum');
$no_wa_pembeli = $data['no_wa'] ?: '-';
$metode_str = $data['metode_midtrans'] ?: ($data['metode_bayar'] ?: 'Midtrans');
$kurir_str = trim(strtoupper(($data['kurir_company'] ?? '') . ' ' . ($data['kurir_type'] ?? ''))) ?: 'UGM Cold-Chain';
$tgl_str = $data['tanggal_pesanan'] ?: $data['dibuat_pada'];
?>
<div class="struk-toolbar no-print">
    <div class="struk-toolbar-top">
        <a href="<?php echo htmlspecialchars($kembali_ke); ?>">&larr; Kembali</a>
        <span style="font-size:12px; color:#475569; font-weight:bold;">Format Struk 58mm</span>
    </div>
    <?php if ($bisa_cetak_thermal_mitra) { ?>
        <div id="printerStatusPhp" class="printer-status-bar">
            🔄 Mengecek Printer Thermal di Perangkat Mitra...
        </div>
        <div style="display:flex; gap:4px; align-items:center;">
            <input type="text" id="printerHostInput" value="http://127.0.0.1:9100" placeholder="http://127.0.0.1:9100 atau IP Perangkat Mitra" style="flex:1; font-size:11px; padding:5px 7px; border:1px solid #cbd5e1; border-radius:4px;" title="Alamat Print Bridge di perangkat Mitra">
            <button type="button" id="btnCheckPrinterHost" style="padding:5px 8px; font-size:11px; border-radius:4px; background:#475569; color:#fff; border:none; cursor:pointer;">Cek IP</button>
        </div>
        <button type="button" id="btnPrintThermalPhp" class="btn-cetak-thermal">
            🖨️ Cetak Struk di Printer Mitra (TM-58V 58mm)
        </button>
    <?php } else { ?>
        <div class="printer-status-bar" style="background:#f0fdf4; border-color:#bbf7d0; color:#15803d;">
            🧾 <b>Struk Digital Pelanggan</b><br>
            <small>Cetak fisik struk thermal dilakukan di perangkat Mitra/Gudang.</small>
        </div>
        <button type="button" onclick="window.print()" class="btn-cetak-thermal" style="background:#2563eb;">
            📄 Simpan PDF / Cetak Nota Digital
        </button>
    <?php } ?>
</div>

<div class="struk-box">
    <div class="alfa-center">
        <img src="/fe/halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="display:block; max-width:170px; width:80%; height:auto; margin:0 auto 5px auto; object-fit:contain;">
        <div class="alfa-bold" style="font-size: 13.5px;">PT UGM GAJAH MADU</div>
        <div style="font-size: 10.5px;">PUSAT MANGGA SEGAR &amp; GROSIR</div>
        <div style="font-size: 10.5px;">WA: +62 812-3456-7890</div>
    </div>
    <div class="alfa-div">================================</div>
    <div>No  : <?php echo htmlspecialchars($data['no_invoice']); ?></div>
    <div>Tgl : <?php echo htmlspecialchars($tgl_str); ?></div>
    <div>Ksr : <?php echo $is_grosir ? 'GROSIR B2B' : 'ECERAN USER'; ?></div>
    <div>Plg : <?php echo htmlspecialchars($nama_pembeli . ' (' . $no_wa_pembeli . ')'); ?></div>
    <div>Sts : <b><?php echo $is_lunas ? 'LUNAS' : 'BELUM LUNAS'; ?></b></div>
    <div class="alfa-div">--------------------------------</div>

    <div>
        <div class="alfa-bold"><?php echo htmlspecialchars($data['varietas']); ?></div>
        <div class="alfa-row">
            <span>&nbsp;&nbsp;<?php echo (int) $data['jumlah_kg_hitung']; ?> Kg x <?php echo number_format($data['harga_satuan_dipakai'], 0, ',', '.'); ?></span>
            <span><?php echo number_format($data['total_harga_hitung'], 0, ',', '.'); ?></span>
        </div>
    </div>

    <div class="alfa-div">--------------------------------</div>
    <div class="alfa-row">
        <span>Subtotal (<?php echo (int) $data['jumlah_kg_hitung']; ?> Kg)</span>
        <span><?php echo number_format($data['total_harga_hitung'], 0, ',', '.'); ?></span>
    </div>
    <?php if ($is_grosir && $data['hemat_grosir'] > 0) { ?>
        <div class="alfa-row">
            <span>Hemat Grosir</span>
            <span>(<?php echo number_format($data['hemat_grosir'], 0, ',', '.'); ?>)</span>
        </div>
    <?php } ?>
    <?php if ($ongkir_val > 0) { ?>
        <div class="alfa-row">
            <span>Ongkir (<?php echo htmlspecialchars($kurir_str); ?>)</span>
            <span><?php echo number_format($ongkir_val, 0, ',', '.'); ?></span>
        </div>
    <?php } ?>
    <div class="alfa-div">--------------------------------</div>
    <div class="alfa-row alfa-bold" style="font-size: 12.5px;">
        <span>TOTAL HARGA</span>
        <span>Rp <?php echo number_format($total_akhir, 0, ',', '.'); ?></span>
    </div>
    <div class="alfa-row">
        <span>Bayar (<?php echo htmlspecialchars($metode_str); ?>)</span>
        <span>Rp <?php echo number_format($is_lunas ? $total_akhir : 0, 0, ',', '.'); ?></span>
    </div>
    <div class="alfa-row">
        <span>Kembali</span>
        <span>Rp 0</span>
    </div>
    <div class="alfa-div">================================</div>
    <div style="font-size: 11px;">
        <div>Kirim : <?php echo htmlspecialchars($data['alamat_tujuan']); ?></div>
        <div>FIFO  : <?php echo htmlspecialchars($data['batch_fifo'] ?: '-'); ?></div>
        <?php if (!empty($data['order_id'])) { ?>
            <div>MidID : <?php echo htmlspecialchars($data['order_id']); ?></div>
        <?php } ?>
    </div>
    <div class="alfa-div">--------------------------------</div>
    <div class="alfa-center alfa-bold" style="font-size: 10.5px;">
        <div>TERIMA KASIH ATAS KUNJUNGAN</div>
        <div>SELAMAT BELANJA KEMBALI</div>
        <div>GARANSI MUTU MANGGA 100%</div>
    </div>
</div>

<?php if ($bisa_cetak_thermal_mitra) { ?>
<script>
(function () {
    var statusEl = document.getElementById('printerStatusPhp');
    var btn = document.getElementById('btnPrintThermalPhp');
    var hostInp = document.getElementById('printerHostInput');
    var checkBtn = document.getElementById('btnCheckPrinterHost');
    var savedHost = localStorage.getItem('ugm_mitra_printer_host') || 'http://127.0.0.1:9100';
    if (hostInp) hostInp.value = savedHost;

    function getBridgeBase() {
        var val = (hostInp && hostInp.value ? hostInp.value.trim() : 'http://127.0.0.1:9100').replace(/\/+$/, '');
        localStorage.setItem('ugm_mitra_printer_host', val);
        return val;
    }

    function cekPrinterMitra() {
        var base = getBridgeBase();
        statusEl.innerHTML = '🔄 Mengecek printer di <code>' + base + '</code>...';
        fetch(base + '/status')
            .then(function (r) { return r.json(); })
            .then(function (st) {
                if (st && st.connected) {
                    statusEl.innerHTML = '<span style="color:#15803d;font-weight:bold;">🟢 Printer Mitra Siap: ' + (st.printer || 'POS58 / TM-58V') + '</span>';
                } else {
                    statusEl.innerHTML = '<span style="color:#b45309;">⚠️ Print Bridge aktif, tapi USB Printer belum tertancap di perangkat Mitra</span>';
                }
            })
            .catch(function () {
                statusEl.innerHTML = '🖨️ Print Bridge belum aktif di <code>' + base + '</code> (klik Cetak untuk dialog browser)';
            });
    }

    cekPrinterMitra();
    if (checkBtn) checkBtn.addEventListener('click', cekPrinterMitra);

    var payload = <?php echo json_encode([
        'invoiceNo' => $data['no_invoice'],
        'createdAt' => $tgl_str,
        'buyerName' => $nama_pembeli,
        'buyerPhone' => $no_wa_pembeli,
        'buyerAddress' => $data['alamat_tujuan'],
        'buyerCity' => '',
        'category' => $is_grosir ? 'Grosir Mitra (>= 20 Kg)' : 'Eceran User (<= 19 Kg)',
        'buyerNotes' => 'Batch FIFO: ' . ($data['batch_fifo'] ?: '-'),
        'expedition' => $kurir_str,
        'paymentMethod' => $metode_str,
        'items' => [[
            'name' => $data['varietas'],
            'packLabel' => 'Kg',
            'qty' => (int) $data['jumlah_kg_hitung'],
            'unitPrice' => (float) $data['harga_satuan_dipakai']
        ]],
        'subtotalProducts' => (float) $data['total_harga_hitung'],
        'wholesaleDisc' => 0,
        'shippingCost' => $ongkir_val,
        'serviceFee' => 0,
        'totalKg' => (int) $data['jumlah_kg_hitung'],
        'grandTotal' => $total_akhir
    ]); ?>;

    function tandaiTercetakServer() {
        var fd = new URLSearchParams({ tandai_tercetak: '1', csrf: '<?php echo csrf_token(); ?>' });
        fetch(window.location.href, { method: 'POST', body: fd, credentials: 'same-origin' }).catch(function () {});
    }

    btn.addEventListener('click', function () {
        var base = getBridgeBase();
        btn.disabled = true;
        btn.textContent = '⏳ Mencetak ke Printer Mitra...';
        fetch(base + '/print', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                btn.disabled = false;
                if (res && res.ok) {
                    tandaiTercetakServer();
                    btn.textContent = '✓ Cetak Ulang di Printer Mitra (58mm)';
                    statusEl.innerHTML = '<span style="color:#15803d;font-weight:bold;">✅ Struk berhasil dicetak di perangkat Mitra (' + (res.printer || 'POS58 / TM-58V') + ')!</span>';
                } else {
                    btn.textContent = '🖨️ Cetak Struk di Printer Mitra (TM-58V 58mm)';
                    alert((res && res.error) || 'Gagal mencetak ke printer USB Mitra.');
                }
            })
            .catch(function () {
                btn.disabled = false;
                tandaiTercetakServer();
                btn.textContent = '🖨️ Cetak Struk di Printer Mitra (TM-58V 58mm)';
                window.print();
            });
    });
})();
</script>
<?php } ?>
</body>
</html>
