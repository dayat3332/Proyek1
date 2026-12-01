<?php
include "../koneksi.php";

$total_user       = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM users"));
$total_produk     = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM produk"));
$total_mitra      = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM mitra"));
$total_pengiriman = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM pengiriman"));
$total_pembayaran = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM pembayaran"));
$total_wa         = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM notifikasi_wa"));
$total_ulasan     = mysqli_fetch_assoc(mysqli_query($koneksi, "SELECT COUNT(*) AS jumlah FROM ulasan"));
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Admin — UGM Gajah Madu</title>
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
        <a href="/halaman-utama/beranda/index.html" class="soft-brand" style="display:flex;align-items:center;">
            <img src="/fe/halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="height:48px;width:auto;object-fit:contain;" />
        </a>

        <a href="index.php" class="soft-nav-link active"><span class="soft-icon">🏠</span> Dashboard</a>

        <div class="soft-sec-label">Kelola Data</div>
        <a href="produk/index.php" class="soft-nav-link"><span class="soft-icon">🥭</span> Produk</a>
        <a href="mitra/index.php" class="soft-nav-link"><span class="soft-icon">🛡️</span> Mitra</a>
        <a href="pembayaran/index.php" class="soft-nav-link"><span class="soft-icon">💳</span> Pembayaran</a>
        <a href="pengiriman/index.php" class="soft-nav-link"><span class="soft-icon">🚚</span> Pengiriman</a>
        <a href="ulasan/index.php" class="soft-nav-link"><span class="soft-icon">⭐</span> Ulasan</a>

        <div class="soft-sec-label">Manajemen Sistem</div>
        <a href="users/index.php" class="soft-nav-link"><span class="soft-icon">👥</span> Admins / Users</a>
        <a href="notifikasi/index.php" class="soft-nav-link"><span class="soft-icon">💬</span> Bot WA CS</a>

        <a href="../logout.php" class="soft-logout-btn">↪ LOGOUT</a>
    </aside>

    <main class="soft-main">
        <header class="soft-topbar">
            <div>
                <div class="soft-bc">Pages / <span>Dashboard</span></div>
                <div class="soft-title">Dashboard</div>
            </div>
            <div class="soft-top-actions">
                <a href="rekap-penjualan-excel.php" style="background:#16a34a;color:#ffffff;text-decoration:none;padding:8px 16px;border-radius:9px;font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;gap:6px;box-shadow:0 4px 12px rgba(22,163,74,0.28);">
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 6-6"/><path d="m9 9 6 6"/></svg>
                    Rekap Penjualan (Excel)
                </a>
                <span class="soft-pill">ADMIN</span>
                <a href="../logout.php" class="soft-top-a">↪ Logout</a>
                <a href="/dashboard-admin/index.html" class="soft-top-a">⚙ Settings</a>
            </div>
        </header>

        <section class="soft-grid">
            <a href="pembayaran/index.php" class="soft-card">
                <div class="soft-card-label">Total Transaksi</div>
                <div class="soft-card-val"><?php echo (int) $total_pembayaran['jumlah']; ?></div>
            </a>
            <a href="produk/index.php" class="soft-card">
                <div class="soft-card-label">Total Produk</div>
                <div class="soft-card-val"><?php echo (int) $total_produk['jumlah']; ?></div>
            </a>
            <a href="users/index.php" class="soft-card">
                <div class="soft-card-label">Total Admin/Users</div>
                <div class="soft-card-val"><?php echo (int) $total_user['jumlah']; ?></div>
            </a>
            <a href="mitra/index.php" class="soft-card">
                <div class="soft-card-label">Total Mitra</div>
                <div class="soft-card-val"><?php echo (int) $total_mitra['jumlah']; ?></div>
            </a>
            <a href="pengiriman/index.php" class="soft-card">
                <div class="soft-card-label">Total Pengiriman</div>
                <div class="soft-card-val"><?php echo (int) $total_pengiriman['jumlah']; ?></div>
            </a>
            <a href="notifikasi/index.php" class="soft-card">
                <div class="soft-card-label">Total Log WA</div>
                <div class="soft-card-val"><?php echo (int) $total_wa['jumlah']; ?></div>
            </a>
            <a href="rekap-penjualan-excel.php" class="soft-card" style="border:1.5px solid #bbf7d0;background:linear-gradient(135deg,#ffffff 0%,#f0fdf4 100%);">
                <div class="soft-card-label" style="color:#15803d;font-weight:700;">Rekap Penjualan (Excel)</div>
                <div class="soft-card-val" style="color:#16a34a;font-size:18px;display:flex;align-items:center;gap:8px;">
                    <span>Buka &amp; Unduh Excel &rarr;</span>
                </div>
            </a>
        </section>

        <footer class="soft-footer">
            <div>&copy; 2026, PT UGM Gajah Madu Indonesia.</div>
            <div>
                <a href="/halaman-utama/beranda/index.html">Beranda</a>
                <a href="/halaman-utama/katalog/index.html">Katalog</a>
                <a href="/halaman-utama/tentang-kami/index.html">Tentang</a>
            </div>
        </footer>
    </main>
</body>
</html>
