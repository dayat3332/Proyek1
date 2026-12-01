<?php
include "../koneksi.php";

$total_stok   = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM stok"));
$total_po     = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM po"));
$total_grosir = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM pesanan WHERE tipe_pesanan = 'grosir'"));
$total_cetak  = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM pesanan WHERE status_cetak_mitra = 'antrean'"));
$profil_mitra = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT * FROM mitra ORDER BY id DESC LIMIT 1"));
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Mitra — UGM Gajah Madu</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #f8f9fa; color: #344767; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; min-height: 100vh; }
        .soft-sidebar { width: 250px; background: #fff; box-shadow: 0 20px 27px 0 rgba(0,0,0,0.05); padding: 20px 16px; display: flex; flex-direction: column; position: fixed; top: 0; bottom: 0; left: 0; }
        .soft-brand { font-size: 19px; font-weight: 700; color: #344767; padding: 8px 12px 18px; border-bottom: 1px solid #f1f5f9; margin-bottom: 12px; text-decoration: none; }
        .soft-sec-label { font-size: 11px; font-weight: 700; color: #8392ab; text-transform: uppercase; letter-spacing: 0.06em; padding: 12px 12px 6px; }
        .soft-nav-link { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 10px; color: #67748e; text-decoration: none; font-size: 13.5px; font-weight: 500; margin-bottom: 3px; transition: all 0.15s; }
        .soft-nav-link:hover { background: #f8f9fa; color: #344767; }
        .soft-nav-link.active { background: #fff; color: #344767; font-weight: 700; box-shadow: 0 20px 27px 0 rgba(0,0,0,0.06); }
        .soft-icon { width: 30px; height: 30px; border-radius: 8px; background: #e9ecef; color: #344767; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
        .soft-nav-link.active .soft-icon { background: linear-gradient(310deg, #16a34a, #22c55e); color: #fff; box-shadow: 0 4px 10px rgba(22,163,74,0.35); }
        .soft-logout-btn { margin-top: auto; display: flex; align-items: center; justify-content: center; gap: 8px; height: 42px; border-radius: 9px; background: linear-gradient(310deg, #16a34a, #22c55e); color: #fff; text-decoration: none; font-size: 12.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; box-shadow: 0 4px 12px rgba(22,163,74,0.3); }
        .soft-main { margin-left: 250px; flex: 1; padding: 22px 36px 40px; max-width: 1120px; }
        .soft-topbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 26px; }
        .soft-bc { font-size: 12.5px; color: #8392ab; margin-bottom: 3px; }
        .soft-bc span { color: #344767; font-weight: 500; }
        .soft-title { font-size: 17px; font-weight: 700; color: #344767; }
        .soft-top-actions { display: flex; align-items: center; gap: 18px; }
        .soft-pill { padding: 5px 18px; border: 1.5px solid #16a34a; border-radius: 8px; color: #16a34a; font-size: 11.5px; font-weight: 700; text-transform: uppercase; }
        .soft-top-a { color: #67748e; text-decoration: none; font-size: 13px; font-weight: 600; }
        .soft-top-a:hover { color: #344767; }
        .soft-grid { display: grid; grid-template-columns: repeat(3, minmax(210px, 1fr)); gap: 22px; margin-bottom: 34px; }
        .soft-card { background: #fff; border-radius: 16px; padding: 22px 24px; box-shadow: 0 20px 27px 0 rgba(0,0,0,0.05); text-decoration: none; color: inherit; transition: transform 0.18s; display: block; }
        .soft-card:hover { transform: translateY(-2px); }
        .soft-card-label { font-size: 13px; font-weight: 600; color: #67748e; margin-bottom: 6px; }
        .soft-card-val { font-size: 23px; font-weight: 700; color: #344767; }
        .soft-footer { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: #67748e; padding-top: 8px; }
        .soft-footer a { color: #67748e; text-decoration: none; margin-left: 16px; }
        @media (max-width: 820px) { .soft-sidebar { position: static; width: 100%; } body { flex-direction: column; } .soft-main { margin-left: 0; padding: 20px; } .soft-grid { grid-template-columns: 1fr; } }
    </style>
</head>
<body>
    <aside class="soft-sidebar">
        <a href="/halaman-utama/beranda/index.html" class="soft-brand">UGM Gajah Madu</a>

        <a href="index.php" class="soft-nav-link active"><span class="soft-icon">🏠</span> Dashboard</a>

        <div class="soft-sec-label">Transaksi Mitra</div>
        <a href="pesanan/index.php" class="soft-nav-link"><span class="soft-icon">📦</span> Pesanan &amp; Printer</a>
        <a href="stok/index.php" class="soft-nav-link"><span class="soft-icon">🥭</span> Batch Stok</a>
        <a href="po/index.php" class="soft-nav-link"><span class="soft-icon">🚚</span> Kontrak PO</a>

        <div class="soft-sec-label">Akun Mitra</div>
        <a href="ktp.php" class="soft-nav-link"><span class="soft-icon">🪪</span> Verifikasi KTP</a>

        <a href="../logout.php" class="soft-logout-btn">↪ LOGOUT</a>
    </aside>

    <main class="soft-main">
        <header class="soft-topbar">
            <div>
                <div class="soft-bc">Pages / <span>Dashboard</span></div>
                <div class="soft-title">Dashboard</div>
            </div>
            <div class="soft-top-actions">
                <span class="soft-pill">MITRA</span>
                <a href="../logout.php" class="soft-top-a">↪ Logout</a>
                <a href="/dashboard-mitra/index.html" class="soft-top-a">⚙ Settings</a>
            </div>
        </header>

        <section class="soft-grid">
            <a href="pesanan/index.php" class="soft-card">
                <div class="soft-card-label">Total Pesanan Grosir</div>
                <div class="soft-card-val"><?php echo (int) $total_grosir['jumlah']; ?></div>
            </a>
            <a href="stok/index.php" class="soft-card">
                <div class="soft-card-label">Total Batch Stok</div>
                <div class="soft-card-val"><?php echo (int) $total_stok['jumlah']; ?></div>
            </a>
            <a href="po/index.php" class="soft-card">
                <div class="soft-card-label">Total Kontrak PO</div>
                <div class="soft-card-val"><?php echo (int) $total_po['jumlah']; ?></div>
            </a>
            <a href="pesanan/index.php" class="soft-card">
                <div class="soft-card-label">Antrean Cetak Struk</div>
                <div class="soft-card-val"><?php echo (int) ($total_cetak['jumlah'] ?? 0); ?></div>
            </a>
            <a href="ktp.php" class="soft-card">
                <div class="soft-card-label">Status Verifikasi</div>
                <div class="soft-card-val"><?php echo htmlspecialchars(ucfirst($profil_mitra['status_verifikasi'] ?? 'pending')); ?></div>
            </a>
        </section>

        <footer class="soft-footer">
            <div>&copy; 2026, PT UGM Gajah Madu Indonesia.</div>
            <div>
                <a href="/halaman-utama/beranda/index.html">Beranda</a>
                <a href="/halaman-utama/katalog/index.html">Katalog</a>
            </div>
        </footer>
    </main>
</body>
</html>
