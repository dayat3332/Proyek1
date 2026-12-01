<?php
include "../../koneksi.php";

function e($s): string { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }

function samarkanNoWa(string $wa): string {
    $digits = preg_replace('/\D+/', '', $wa ?: '081234567890');
    if (strlen($digits) < 8) return $digits ?: '0812-****-7890';
    return substr($digits, 0, 4) . '-****-' . substr($digits, -4);
}

function formatTanggalIndoWa(?string $raw, bool $withTime = true): string {
    $ts = $raw ? strtotime($raw) : time();
    if (!$ts) $ts = time();
    $hariMap  = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    $bulanMap = [1=>'Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    $hari  = $hariMap[(int) date('w', $ts)];
    $tgl   = (int) date('j', $ts);
    $bulan = $bulanMap[(int) date('n', $ts)];
    $tahun = date('Y', $ts);
    if (!$withTime) return "{$hari}, {$tgl} {$bulan} {$tahun}";
    return "{$hari}, {$tgl} {$bulan} {$tahun}, " . date('H.i', $ts) . " WIB";
}

function susunNotaOtomatisAI(array $ord): string {
    $namaPembeli  = !empty($ord['nama_user']) ? $ord['nama_user'] : 'Pelanggan Setia';
    if ($namaPembeli === 'Pelanggan Setia' && !empty($ord['payload_struk'])) {
        $pl = json_decode((string) $ord['payload_struk'], true);
        if (!empty($pl['buyerName'])) $namaPembeli = $pl['buyerName'];
    }
    $noInv        = $ord['no_invoice'] ?: ('INV-UGM-' . $ord['id']);
    $orderId      = $ord['order_id'] ?: ('MID-ECOM-' . $ord['id']);
    $tglOrder     = formatTanggalIndoWa($ord['dibuat_pada'] ?? $ord['tanggal_pesanan'] ?? null, true);
    $waktuBayar   = formatTanggalIndoWa($ord['tanggal_bayar'] ?? $ord['dibuat_pada'] ?? null, true);
    $metodeBayar  = $ord['metode_bayar'] ?: 'Midtrans Snap (QRIS / Virtual Account)';
    $isLunas      = strtolower((string)($ord['status_bayar'] ?? 'lunas')) === 'lunas';
    $statusBayar  = $isLunas ? '*LUNAS*' : '*MENUNGGU PEMBAYARAN*';
    $noWaMasked   = samarkanNoWa((string)($ord['no_wa'] ?? '081234567890'));
    $alamatTujuan = $ord['alamat_tujuan'] ?: 'Jl. Pasar Minggu Raya No. 45, Jakarta Selatan (12710)';
    $varietas     = $ord['varietas'] ?: 'Mangga Gedong Gincu Super Grade A';
    $kg           = max(1, (int)($ord['jumlah_kg'] ?: 10));
    $peti         = max(1, (int)($ord['jumlah_peti'] ?: ceil($kg / 10)));
    $totalProdukV = (float)($ord['total_harga'] ?? 380000);
    $hargaPerKg   = number_format(round($totalProdukV / $kg), 0, ',', '.');
    $totalProduk  = number_format($totalProdukV, 0, ',', '.');
    $ongkirV      = (float)($ord['ongkir'] ?? 50000);
    $ongkir       = number_format($ongkirV, 0, ',', '.');
    $totalBayar   = number_format((float)($ord['total_bayar'] ?? ($totalProdukV + $ongkirV + 5000)), 0, ',', '.');
    $kurirComp    = strtoupper((string)($ord['kurir_company'] ?: 'JNE'));
    $resiText     = !empty($ord['resi']) ? "*{$ord['resi']}*" : '_Sedang diproses kurir (menyusul otomatis)_';
    $tokenAcak    = substr(md5($noInv . '-' . $ord['id']), 0, 16);

    return "🧾 *NOTA PEMBELIAN* 🧾\n"
         . "*UGM UMKM Gajah Madu* 🍯\n\n"
         . "Terima kasih Kak *{$namaPembeli}*, pembayaran Kakak sudah kami terima! 🎉😊\n\n"
         . "━━━━━━━━━━━━━━\n"
         . "🔖 *No. Invoice*\n{$noInv}\n\n"
         . "🆔 *Order ID*\n{$orderId}\n\n"
         . "📅 *Tanggal Order*\n{$tglOrder}\n\n"
         . "⏰ *Waktu Pembayaran*\n{$waktuBayar}\n\n"
         . "💳 *Metode Pembayaran*\n{$metodeBayar}\n\n"
         . "✅ *Status Bayar*\n{$statusBayar}\n"
         . "━━━━━━━━━━━━━━\n"
         . "👤 *Data Pembeli*\nNama: *{$namaPembeli}*\nNo. WA: _{$noWaMasked}_\n\n"
         . "📍 *Alamat Tujuan*\n{$alamatTujuan}\n"
         . "━━━━━━━━━━━━━━\n"
         . "🥭 *Rincian Pesanan*\n"
         . "*{$varietas}*\n"
         . "{$kg} Kg ({$peti} Peti) × Rp {$hargaPerKg}/Kg\n"
         . "Harga Barang: Rp {$totalProduk}\n"
         . "Biaya Layanan & QC: Rp 5.000\n"
         . "Diskon: _Rp 0_\n"
         . "Ongkir Kurir ({$kurirComp}): Rp {$ongkir}\n"
         . "━━━━━━━━━━━━━━\n"
         . "💵 *TOTAL BAYAR*\n*Rp {$totalBayar}*\n"
         . "━━━━━━━━━━━━━━\n\n"
         . "📦 *Nomor Resi*\n{$resiText}\n\n"
         . "📄 *Struk Digital:*\nhttp://localhost:5000/be-php/struk.php?id={$ord['id']}&token={$tokenAcak}\n"
         . "_(Link bersifat pribadi, mohon tidak dibagikan ke orang lain)_\n\n"
         . "🛡️ *Ketentuan Komplain*\n"
         . "Mangga adalah produk segar. Jika ada kerusakan, mohon lapor maksimal 1×24 jam setelah paket diterima, dengan menyertakan *video unboxing* ya Kak 🙏\n\n"
         . "Mangga segar pilihan Kakak segera kami siapkan dengan penuh cinta 🥭💛\n"
         . "Ada pertanyaan? Ketik */admin* 💬 atau hubungi *+62 812-3456-7890*.\n\n"
         . "Terima kasih sudah belanja di *UGM UMKM Gajah Madu*! 🥰🍯";
}

function susunResiOtomatisAI(array $ord): string {
    $namaPembeli    = !empty($ord['nama_user']) ? $ord['nama_user'] : 'Pelanggan Setia';
    if ($namaPembeli === 'Pelanggan Setia' && !empty($ord['payload_struk'])) {
        $pl = json_decode((string) $ord['payload_struk'], true);
        if (!empty($pl['buyerName'])) $namaPembeli = $pl['buyerName'];
    }
    $noInv          = $ord['no_invoice'] ?: ('INV-UGM-' . $ord['id']);
    $tglPesanan     = formatTanggalIndoWa($ord['dibuat_pada'] ?? $ord['tanggal_pesanan'] ?? null, false);
    $varietas       = $ord['varietas'] ?: 'Mangga Gedong Gincu Super Grade A';
    $kg             = max(1, (int)($ord['jumlah_kg'] ?: 10));
    $kurirComp      = strtoupper((string)($ord['kurir_company'] ?: 'JNE'));
    $kurirType      = strtoupper((string)($ord['kurir_type'] ?: 'REG / Trucking'));
    $resiCode       = !empty($ord['resi']) ? $ord['resi'] : ('WYB-AUTO-' . $ord['id'] . date('His'));
    $statusBiteship = strtoupper((string)($ord['status_biteship'] ?: $ord['status_pesanan'] ?: 'CONFIRMED'));
    $ketStatus      = ($statusBiteship === 'DELIVERED' || $statusBiteship === 'SELESAI')
        ? 'Paket telah tiba dan diterima di alamat tujuan.'
        : 'Paket mangga segar sedang dalam proses pengiriman menuju alamat tujuan.';
    $alamatTujuan   = $ord['alamat_tujuan'] ?: 'Pancoran, Jakarta Selatan, DKI Jakarta';
    $tokenAcak      = substr(md5($noInv . '-' . $ord['id']), 0, 16);

    return "📦 *INFO PENGIRIMAN PESANAN* 📦\n"
         . "*UGM UMKM Gajah Madu* 🍯\n\n"
         . "Halo Kak *{$namaPembeli}*! 😊 Pesanan Kakak sedang kami proses ya 🥭\n\n"
         . "━━━━━━━━━━━━━━\n"
         . "🧾 *No. Invoice*\n{$noInv}\n\n"
         . "📅 *Tanggal Pesanan*\n{$tglPesanan}\n\n"
         . "🥭 *Produk*\n*{$varietas}* ({$kg} Kg)\n\n"
         . "🚚 *Ekspedisi*\n{$kurirComp} _({$kurirType})_\n\n"
         . "🔖 *Nomor Resi*\n*{$resiCode}*\n\n"
         . "⏳ *Status Paket*\n*{$statusBiteship}*\n_{$ketStatus}_\n\n"
         . "🕒 *Estimasi Tiba*\n_1 – 2 Hari Kerja (Prioritas Cold-Chain Segar)_\n\n"
         . "📍 *Tujuan Pengiriman*\n{$alamatTujuan}\n"
         . "━━━━━━━━━━━━━━\n\n"
         . "🔍 *Cara Lacak Paket*\n"
         . "Cek langsung di: http://localhost:5000/fe/dashboard-user/index.html?lacak={$tokenAcak}\n"
         . "Atau ketik */resi* 📦 kapan saja untuk cek status terbaru.\n"
         . "_(Link bersifat pribadi, mohon tidak dibagikan ke orang lain)_\n\n"
         . "🙏 *Mohon Diperhatikan*\n"
         . "Mangga adalah buah segar. Pastikan ada yang menerima paket saat kurir datang ya Kak. Jika ada kerusakan, lapor maksimal 1×24 jam setelah paket diterima dengan *video unboxing*.\n\n"
         . "Ada pertanyaan? Ketik */admin* 💬 atau hubungi *+62 812-3456-7890*.\n"
         . "Terima kasih sudah belanja di *UGM UMKM Gajah Madu*! 🥰🍯";
}

// 1. Kirim Nota Otomatis via AI untuk Pesanan Tertentu
if (isset($_POST['aksi_ai_order'])) {
    $pesanan_id = (int) ($_POST['pesanan_id'] ?? 0);
    $tipe_kirim = (string) ($_POST['aksi_ai_order'] ?? 'nota');
    $no_wa_override = trim((string) ($_POST['no_wa_tujuan'] ?? ''));

    $q_ord = mysqli_query(
        $koneksi,
        "SELECT p.*, b.order_id, b.status_bayar, b.nominal, b.tanggal_bayar, u.nama AS nama_user
         FROM pesanan p
         LEFT JOIN pembayaran b ON b.pesanan_id = p.id
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.id = $pesanan_id LIMIT 1"
    );
    $ord = $q_ord ? mysqli_fetch_assoc($q_ord) : null;
    if ($ord) {
        $target_wa = $no_wa_override !== '' ? $no_wa_override : ($ord['no_wa'] ?: '081333333333');
        if ($tipe_kirim === 'resi') {
            if (empty($ord['resi'])) {
                $gen_resi = 'WYB-AI-' . $ord['id'] . rand(1000, 9999);
                mysqli_query($koneksi, "UPDATE pesanan SET resi = '$gen_resi', status_biteship = 'confirmed', status_pesanan = 'Dikirim', status = 'Dikirim' WHERE id = $pesanan_id");
                $ord['resi'] = $gen_resi;
                $ord['status_biteship'] = 'confirmed';
                $ord['status_pesanan'] = 'Dikirim';
            }
            $pesan = susunResiOtomatisAI($ord);
            $fmt   = 'AI_KIRIM_RESI_OTOMATIS';
        } elseif ($tipe_kirim === 'nota_dan_resi') {
            if (empty($ord['resi'])) {
                $gen_resi = 'WYB-AI-' . $ord['id'] . rand(1000, 9999);
                mysqli_query($koneksi, "UPDATE pesanan SET resi = '$gen_resi', status_biteship = 'confirmed' WHERE id = $pesanan_id");
                $ord['resi'] = $gen_resi;
            }
            $pesan = susunNotaOtomatisAI($ord) . "\n\n" . susunResiOtomatisAI($ord);
            $fmt   = 'AI_NOTA_DAN_RESI_OTOMATIS';
        } else {
            $pesan = susunNotaOtomatisAI($ord);
            $fmt   = 'AI_KIRIM_NOTA_OTOMATIS';
        }
        $waBot = new BotWhatsAppAPI($koneksi, $fmt);
        $waBot->kirimPesan($target_wa, $pesan, $pesanan_id);
        header("Location: index.php?wa=" . urlencode($waBot->status_terakhir) . "&ket=" . urlencode("AI berhasil mengirim " . strtoupper($tipe_kirim) . " ke " . $target_wa));
        exit;
    }
}

// 2. Kirim Balasan Admin / Uji Kirim Manual
if (isset($_POST['kirim_manual'])) {
    $no_wa        = $_POST['no_wa'] ?? '';
    $format_pesan = $_POST['format_pesan'] ?? 'BALASAN_ADMIN_CS';
    $pesan        = $_POST['pesan'] ?? '';

    $waBot = new BotWhatsAppAPI($koneksi, $format_pesan);
    $waBot->kirimPesan($no_wa, $pesan);
    header("Location: index.php?wa=" . urlencode($waBot->status_terakhir) . "&ket=" . urlencode($waBot->keterangan_terakhir));
    exit;
}

// 3. Fitur Clear / Bersihkan Daftar Kirim Nota & Riwayat Pengiriman AI Bot
$clear_file = '/home/diding/.gemini/antigravity/brain/55271926-0d04-48e0-90d4-b2faac62d4f9/scratch/wa_console_cleared.json';
$cleared_ids = [];
if (is_file($clear_file)) {
    $parsed_clear = json_decode((string) @file_get_contents($clear_file), true);
    if (is_array($parsed_clear)) {
        $cleared_ids = array_map('intval', $parsed_clear);
    }
}

if (isset($_POST['aksi_clear'])) {
    $mode_clear = (string) $_POST['aksi_clear'];

    if ($mode_clear === 'clear_pesanan' || $mode_clear === 'clear_semua') {
        $q_all_p = mysqli_query($koneksi, "SELECT id FROM pesanan");
        if ($q_all_p) {
            while ($rp = mysqli_fetch_assoc($q_all_p)) {
                $cleared_ids[] = (int) $rp['id'];
            }
        }
        $cleared_ids = array_values(array_unique($cleared_ids));
        @file_put_contents($clear_file, json_encode($cleared_ids));
    }

    if ($mode_clear === 'restore_pesanan') {
        $cleared_ids = [];
        @file_put_contents($clear_file, json_encode([]));
    }

    if ($mode_clear === 'clear_satu_pesanan' && !empty($_POST['pesanan_id'])) {
        $cleared_ids[] = (int) $_POST['pesanan_id'];
        $cleared_ids   = array_values(array_unique($cleared_ids));
        @file_put_contents($clear_file, json_encode($cleared_ids));
    }

    if ($mode_clear === 'clear_log' || $mode_clear === 'clear_semua') {
        mysqli_query($koneksi, "DELETE FROM notifikasi_wa");
    }

    if ($mode_clear === 'clear_satu_log' && !empty($_POST['log_id'])) {
        $lid = (int) $_POST['log_id'];
        mysqli_query($koneksi, "DELETE FROM notifikasi_wa WHERE id = $lid");
    }

    $pesan_clear = $mode_clear === 'restore_pesanan'
        ? 'Daftar pesanan pada konsol berhasil ditampilkan kembali.'
        : 'Tampilan konsol berhasil dibersihkan (Clear).';
    header("Location: index.php?wa=CLEARED&ket=" . urlencode($pesan_clear));
    exit;
}

$cfg       = wa_cfg();
$gateway   = wa_aktif() ? wa_status_gateway() : null;
$status_gw = $gateway && $gateway['ok'] ? (string) ($gateway['data']['status'] ?? 'unknown') : null;

$where_not_cleared = '';
if (!empty($cleared_ids)) {
    $ids_csv = implode(',', array_map('intval', $cleared_ids));
    $where_not_cleared = "WHERE p.id NOT IN ($ids_csv)";
}

$q_pesanan = mysqli_query(
    $koneksi,
    "SELECT p.*, b.order_id, b.status_bayar
     FROM pesanan p
     LEFT JOIN pembayaran b ON b.pesanan_id = p.id
     $where_not_cleared
     ORDER BY p.id DESC LIMIT 15"
);
$hasil       = mysqli_query($koneksi, "SELECT * FROM notifikasi_wa ORDER BY id DESC LIMIT 40");
$pesan_masuk = mysqli_query($koneksi, "SELECT * FROM wa_pesan_masuk ORDER BY id DESC LIMIT 30");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Bot WhatsApp Console — PT UGM Gajah Madu</title>
    <style>
        /* Tema Simpel Minimalis Background Putih */
        :root {
            --bg-console: #ffffff;
            --bg-panel: #ffffff;
            --bg-card: #f8fafc;
            --border-wa: #e2e8f0;
            --accent-wa: #16a34a;
            --accent-wa-hover: #15803d;
            --text-main: #1e293b;
            --text-sub: #64748b;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            background: var(--bg-console);
            color: var(--text-main);
            line-height: 1.5;
        }
        .wa-topbar {
            background: #ffffff;
            border-bottom: 1px solid var(--border-wa);
            padding: 14px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 12px;
        }
        .wa-brand {
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .wa-brand-badge {
            width: 36px;
            height: 36px;
            border-radius: 9px;
            background: #dcfce7;
            color: #15803d;
            font-weight: 800;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 13px;
        }
        .wa-wrap {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }
        .wa-grid-2 {
            display: grid;
            grid-template-columns: 1.15fr 0.85fr;
            gap: 16px;
            margin-bottom: 18px;
        }
        @media (max-width: 960px) {
            .wa-grid-2 { grid-template-columns: 1fr; }
        }
        .wa-box {
            background: #ffffff;
            border: 1px solid var(--border-wa);
            border-radius: 10px;
            padding: 16px;
            margin-bottom: 16px;
        }
        .wa-box h2, .wa-box h3 {
            margin: 0 0 8px 0;
            font-size: 15px;
            color: #0f172a;
        }
        .cmd-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
            gap: 10px;
            margin-top: 10px;
        }
        .cmd-card {
            background: var(--bg-card);
            border: 1px solid var(--border-wa);
            border-radius: 8px;
            padding: 10px 12px;
        }
        .cmd-card code {
            color: #15803d;
            font-size: 13.5px;
            font-weight: 800;
        }
        .cmd-card p {
            margin: 3px 0 0;
            font-size: 12px;
            color: var(--text-sub);
        }
        .pill {
            display: inline-block;
            padding: 3px 10px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 700;
        }
        .pill-ok { background: #dcfce7; color: #15803d; }
        .pill-warn { background: #fef3c7; color: #b45309; }
        .pill-err { background: #fee2e2; color: #b91c1c; }
        .btn-wa {
            background: var(--accent-wa);
            color: #ffffff;
            border: none;
            padding: 7px 12px;
            border-radius: 6px;
            font-weight: 700;
            font-size: 12px;
            cursor: pointer;
            text-decoration: none;
            display: inline-block;
        }
        .btn-wa:hover { background: var(--accent-wa-hover); }
        .btn-wa-outline {
            background: #ffffff;
            color: var(--text-main);
            border: 1px solid #cbd5e1;
            padding: 6px 11px;
            border-radius: 6px;
            font-weight: 600;
            font-size: 12px;
            cursor: pointer;
            text-decoration: none;
            display: inline-block;
        }
        .btn-wa-outline:hover { background: #f8fafc; }
        table.wa-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12.5px;
        }
        table.wa-table th, table.wa-table td {
            padding: 9px 10px;
            border-bottom: 1px solid var(--border-wa);
            text-align: left;
            vertical-align: top;
        }
        table.wa-table th {
            background: #f8fafc;
            color: #475569;
            font-weight: 700;
            font-size: 11.5px;
        }
        input.wa-inp, textarea.wa-inp, select.wa-inp {
            width: 100%;
            background: #ffffff;
            border: 1px solid #cbd5e1;
            color: var(--text-main);
            padding: 8px 10px;
            border-radius: 6px;
            font-size: 13px;
            margin-bottom: 10px;
        }
        .alert-bar {
            background: #f0fdf4;
            border: 1px solid #bbf7d0;
            color: #166534;
            padding: 10px 14px;
            border-radius: 8px;
            margin-bottom: 14px;
            font-size: 13px;
            font-weight: 600;
        }
    </style>
</head>
<body>

<header class="wa-topbar">
    <div class="wa-brand">
        <div class="wa-brand-badge">AI</div>
        <div>
            <div style="font-weight:800; font-size:15px;">WhatsApp AI Bot &amp; Auto-Sender Console</div>
            <div style="font-size:12px; color:var(--text-sub);">Alur: AI Otomatis di Awal &rarr; Ketik <code>/admin</code> untuk CS &bull; Auto-Nota (<code>/nota</code>) &amp; Auto-Resi (<code>/resi</code>)</div>
        </div>
    </div>
    <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <?php if ($status_gw === 'connected') { ?>
            <span class="pill pill-ok">WA Terhubung (Mode 1 Nomor Aktif)</span>
        <?php } else { ?>
            <span class="pill pill-warn">Status Gateway: <?php echo e($status_gw ?: 'Menunggu Koneksi'); ?></span>
        <?php } ?>
        <form action="" method="post" style="margin:0; display:inline;">
            <?php echo csrf_field(); ?>
            <button type="submit" name="aksi_clear" value="clear_semua" class="btn-wa-outline" style="border-color:#ef4444; color:#dc2626; font-weight:700;" onclick="return confirm('Bersihkan semua daftar kirim pesanan & riwayat pengiriman AI Bot agar tampilan rapi?');">
                Clear Semua Tampilan
            </button>
        </form>
        <a href="index.php" class="btn-wa-outline">Refresh Status</a>
        <a href="../index.php" class="btn-wa-outline">&larr; Panel Admin Utama</a>
    </div>
</header>

<div class="wa-wrap">

    <?php if (isset($_GET['wa'])) { ?>
        <div class="alert-bar">
            Status Pengiriman: <b><?php echo e(strtoupper($_GET['wa'])); ?></b> — <?php echo e($_GET['ket'] ?? ''); ?>
        </div>
    <?php } ?>

    <!-- Alur Slash Command AI Bot -->
    <div class="wa-box">
        <h2>Alur Sistem AI Bot WhatsApp (Otomatis di Awal + Perintah Slash)</h2>
        <div style="font-size:13px; color:var(--text-sub);">
            Saat pelanggan mengirim chat ke nomor WhatsApp kita (termasuk lewat ruang chat <b>"Anda / Diri Sendiri"</b> untuk test 1 nomor), <b>AI Bot otomatis membalas di awal</b> dan mengarahkan perintah berikut:
        </div>
        <div class="cmd-grid">
            <div class="cmd-card">
                <code>/admin</code>
                <p>Mengalihkan chat dari AI Bot agar pelanggan langsung ngobrol dengan Admin.</p>
            </div>
            <div class="cmd-card">
                <code>/nota</code>
                <p>AI otomatis mengambil data pesanan dari MySQL &amp; mengirimkan Nota / Struk Digital.</p>
            </div>
            <div class="cmd-card">
                <code>/resi</code>
                <p>AI otomatis mengecek &amp; mengirimkan Nomor Resi serta status kurir Biteship.</p>
            </div>
            <div class="cmd-card">
                <code>/harga</code>
                <p>AI mengirimkan daftar harga User Eceran vs Reseller Mitra Grosir &amp; stok terbaru.</p>
            </div>
            <div class="cmd-card">
                <code>/bot</code>
                <p>Mengembalikan mode percakapan dari Admin kembali ke AI Otomatis.</p>
            </div>
        </div>
    </div>

    <?php
    $qr_img = (string) ($gateway['data']['qr'] ?? '');
    if ($status_gw !== 'connected' && str_starts_with($qr_img, 'data:image/')) {
    ?>
    <div class="wa-box" style="display:flex; gap:20px; align-items:center; flex-wrap:wrap; border-color:#00a884;">
        <img src="<?php echo e($qr_img); ?>" alt="QR Code WhatsApp" style="width:190px; height:190px; border-radius:10px; background:#fff; padding:8px;">
        <div>
            <h3>Scan QR Code WhatsApp (Cukup 1 Nomor Saja)</h3>
            <p style="font-size:13px; color:var(--text-sub); max-width:560px;">
                Buka WhatsApp di HP Anda &rarr; <b>Perangkat Tertaut</b> &rarr; <b>Tautkan Perangkat</b>. Setelah terhubung, Anda bisa langsung mengetes dengan mengirim chat <code>Halo</code>, <code>/nota</code>, <code>/resi</code>, atau <code>/admin</code> ke kontak <b>"Anda (Diri Sendiri)"</b> di WhatsApp HP Anda.
            </p>
        </div>
    </div>
    <?php } ?>

    <div class="wa-grid-2">
        <!-- Panel Kiri: Kirim Nota & Resi Otomatis pakai AI dari Daftar Pesanan -->
        <div class="wa-box" style="margin-bottom:0;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                <h3 style="margin:0;">Kirim Nota &amp; Resi Otomatis via AI (1-Klik per Pesanan)</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                    <?php if (!empty($cleared_ids)) { ?>
                        <form action="" method="post" style="margin:0;">
                            <?php echo csrf_field(); ?>
                            <button type="submit" name="aksi_clear" value="restore_pesanan" class="btn-wa-outline" style="font-size:11.5px; padding:4px 9px;">
                                Tampilkan Kembali (<?php echo count($cleared_ids); ?>)
                            </button>
                        </form>
                    <?php } ?>
                    <form action="" method="post" style="margin:0;">
                        <?php echo csrf_field(); ?>
                        <button type="submit" name="aksi_clear" value="clear_pesanan" class="btn-wa-outline" style="border-color:#fca5a5; color:#dc2626; font-size:11.5px; padding:4px 10px;">
                            Clear Daftar Pesanan
                        </button>
                    </form>
                </div>
            </div>
            <p style="font-size:12px; color:var(--text-sub); margin-top:0;">
                Pilih pesanan di bawah untuk meminta AI menyusun dan mengirimkan <b>Nota Pembelian</b> atau <b>Nomor Resi Biteship</b> ke nomor WhatsApp pembeli:
            </p>
            <div style="overflow-x:auto;">
                <table class="wa-table">
                    <tr>
                        <th>Invoice &amp; Produk</th>
                        <th>No. WA Tujuan &amp; Aksi Kirim AI</th>
                    </tr>
                    <?php if ($q_pesanan && mysqli_num_rows($q_pesanan) > 0) { ?>
                        <?php while ($p = mysqli_fetch_assoc($q_pesanan)) { ?>
                            <tr>
                                <td>
                                    <b style="color:#0f172a;"><?php echo e($p['no_invoice']); ?></b><br>
                                    <span style="color:var(--text-sub);"><?php echo e($p['varietas']); ?> (<?php echo e($p['jumlah_kg']); ?> Kg)</span><br>
                                    <span style="color:#15803d; font-weight:700;">Rp <?php echo number_format((float)($p['total_bayar'] ?: $p['total_harga']), 0, ',', '.'); ?></span>
                                </td>
                                <td>
                                    <form action="" method="post" style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="pesanan_id" value="<?php echo (int)$p['id']; ?>">
                                        <input type="text" name="no_wa_tujuan" value="<?php echo e($p['no_wa'] ?: '081333333333'); ?>" class="wa-inp" style="width:130px; margin:0; padding:6px 8px; font-size:12px;" title="Ubah ke nomor WA Anda untuk test">
                                        <button type="submit" name="aksi_ai_order" value="nota" class="btn-wa">Kirim Nota (AI)</button>
                                        <button type="submit" name="aksi_ai_order" value="resi" class="btn-wa-outline" style="border-color:#16a34a; color:#15803d;">Kirim Resi (AI)</button>
                                        <button type="submit" name="aksi_ai_order" value="nota_dan_resi" class="btn-wa-outline">Kirim Nota + Resi</button>
                                        <button type="submit" name="aksi_clear" value="clear_satu_pesanan" class="btn-wa-outline" style="border-color:#fca5a5; color:#dc2626; padding:6px 8px;" title="Sembunyikan/Clear baris ini">✕</button>
                                    </form>
                                    <div style="font-size:11px; color:var(--text-sub); margin-top:4px;">
                                        Resi: <code><?php echo e($p['resi'] ?: 'Otomatis dibuat saat klik Kirim Resi'); ?></code> &bull;
                                        Status: <b><?php echo e($p['status_pesanan']); ?></b>
                                    </div>
                                </td>
                            </tr>
                        <?php } ?>
                    <?php } else { ?>
                        <tr><td colspan="2" style="text-align:center; padding:18px; color:var(--text-sub);">Daftar pesanan sudah bersih (Cleared). Pesanan baru akan otomatis muncul di sini.</td></tr>
                    <?php } ?>
                </table>
            </div>
        </div>

        <!-- Panel Kanan: Balas Chat Pelanggan (Mode /admin) -->
        <div class="wa-box" style="margin-bottom:0;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                <h3 style="margin:0;">Balas Chat Pelanggan (Saat User Ketik <code>/admin</code>)</h3>
                <button type="button" class="btn-wa-outline" style="font-size:11.5px; padding:4px 10px;" onclick="document.getElementById('formBalasAdmin').reset(); document.getElementById('inpPesanAdmin').value='';">
                    Clear Form
                </button>
            </div>
            <p style="font-size:12px; color:var(--text-sub); margin-top:0;">
                Ketika pelanggan mengetik <code>/admin</code> di WhatsApp, Anda bisa langsung membalas pesan mereka ke nomor WhatsApp-nya dari form ini:
            </p>
            <form action="" method="post" id="formBalasAdmin">
                <?php echo csrf_field(); ?>
                <label style="font-size:12px; color:var(--text-sub);">Nomor WhatsApp Pelanggan</label>
                <input type="text" name="no_wa" class="wa-inp" placeholder="Contoh: 081234567890" value="<?php echo e($cfg['cs_number']); ?>" required>

                <label style="font-size:12px; color:var(--text-sub);">Label Pengirim</label>
                <input type="text" name="format_pesan" class="wa-inp" value="BALASAN_ADMIN_LANGSUNG" required>

                <label style="font-size:12px; color:var(--text-sub);">Isi Pesan Balasan Admin</label>
                <textarea name="pesan" id="inpPesanAdmin" rows="4" class="wa-inp" placeholder="Halo Kak, saya Admin PT UGM Gajah Madu. Ada yang bisa saya bantu terkait pesanan mangganya?" required></textarea>

                <button type="submit" name="kirim_manual" class="btn-wa" style="width:100%; padding:10px;">Kirim Balasan Admin ke WhatsApp</button>
            </form>
        </div>
    </div>

    <!-- Riwayat Log Pesan Keluar & Masuk -->
    <div class="wa-box">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
            <h3 style="margin:0;">Riwayat Pengiriman AI Bot &amp; Balasan Admin (40 Terakhir)</h3>
            <form action="" method="post" style="margin:0;">
                <?php echo csrf_field(); ?>
                <button type="submit" name="aksi_clear" value="clear_log" class="btn-wa-outline" style="border-color:#fca5a5; color:#dc2626; font-size:12px; font-weight:700;" onclick="return confirm('Bersihkan seluruh riwayat pengiriman AI Bot & Balasan Admin?');">
                    Clear Riwayat Pengiriman
                </button>
            </form>
        </div>
        <div style="overflow-x:auto;">
            <table class="wa-table">
                <tr>
                    <th>ID</th>
                    <th>Waktu</th>
                    <th>No. WA</th>
                    <th>Tipe / Format</th>
                    <th>Isi Pesan (Nota / Resi / Balasan)</th>
                    <th>Status</th>
                    <th>Clear</th>
                </tr>
                <?php if (!$hasil || mysqli_num_rows($hasil) == 0) { ?>
                    <tr><td colspan="7" style="text-align:center; padding:18px; color:var(--text-sub);">Riwayat pengiriman sudah bersih (Cleared).</td></tr>
                <?php } else { ?>
                    <?php while ($data = mysqli_fetch_assoc($hasil)) { ?>
                        <tr>
                            <td>#<?php echo (int)$data['id']; ?></td>
                            <td style="white-space:nowrap; color:var(--text-sub);"><?php echo e($data['dibuat_pada']); ?></td>
                            <td><b><?php echo e($data['no_wa']); ?></b></td>
                            <td><code style="color:#15803d;"><?php echo e($data['format_pesan']); ?></code></td>
                            <td style="white-space:pre-line; max-width:520px; font-size:12px;"><?php echo e($data['isi_pesan']); ?></td>
                            <td>
                                <span class="pill <?php echo $data['status_kirim'] === 'terkirim' ? 'pill-ok' : 'pill-warn'; ?>">
                                    <?php echo e($data['status_kirim']); ?>
                                </span>
                            </td>
                            <td>
                                <form action="" method="post" style="margin:0;">
                                    <?php echo csrf_field(); ?>
                                    <input type="hidden" name="log_id" value="<?php echo (int)$data['id']; ?>">
                                    <button type="submit" name="aksi_clear" value="clear_satu_log" class="btn-wa-outline" style="border-color:#fca5a5; color:#dc2626; padding:3px 7px; font-size:11px;" title="Hapus log ini">✕</button>
                                </form>
                            </td>
                        </tr>
                    <?php } ?>
                <?php } ?>
            </table>
        </div>
    </div>

</div>
</body>
</html>
