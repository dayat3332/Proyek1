<?php
include "../../koneksi.php";

$uid = (int)$_SESSION['user']['id_pengguna'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $stok_kg = (int) ($_POST['stok_kg'] ?? 0);
    if ($stok_kg < 1 || $stok_kg > 100000) {
        http_response_code(400);
        exit('Jumlah tidak valid');
    }

    $produk_id      = (int) ($_POST['produk_id'] ?? 0);
    $asal_kebun     = trim($_POST['asal_kebun'] ?? '');
    $grade          = $_POST['grade'] ?? 'Grade A';
    $brix           = trim($_POST['brix'] ?? '');
    $status         = $_POST['status'] ?? 'Siap Kirim';
    $harga_per_peti = (int) ($_POST['harga_per_peti'] ?? 0);
    $jumlah_peti    = (int) ceil($stok_kg / 10);

    if (!in_array($grade, ['Grade AA', 'Grade A', 'Grade B'], true)) {
        http_response_code(400);
        exit('Grade tidak valid');
    }
    if (!in_array($status, ['Siap Kirim', 'Panen Besok', 'Stok Menipis', 'Habis'], true)) {
        http_response_code(400);
        exit('Status tidak valid');
    }
    if ($harga_per_peti < 0) {
        http_response_code(400);
        exit('Harga tidak valid');
    }

    $stmt_p = $koneksi->prepare("SELECT * FROM produk WHERE id = ? LIMIT 1");
    $stmt_p->bind_param('i', $produk_id);
    $stmt_p->execute();
    $prod = $stmt_p->get_result()->fetch_assoc();
    $stmt_p->close();
    if (!$prod) {
        http_response_code(400);
        exit('Produk tidak valid');
    }
    $varietas = $prod['nama_varietas'];

    $kode_batch = "BATCH-" . date("YmdHis");

    $stmt = $koneksi->prepare(
        "INSERT INTO stok (user_id, produk_id, kode_batch, varietas, asal_kebun, grade, brix, harga_per_peti, jumlah_peti, stok_kg, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param('iisssssiiis', $uid, $produk_id, $kode_batch, $varietas, $asal_kebun, $grade, $brix, $harga_per_peti, $jumlah_peti, $stok_kg, $status);

    if ($stmt->execute()) {
        $stmt->close();
        // Tambahkan juga ke stok_kg di tabel produk
        $stmt_up = $koneksi->prepare("UPDATE produk SET stok_kg = stok_kg + ? WHERE id = ?");
        $stmt_up->bind_param('ii', $stok_kg, $produk_id);
        $stmt_up->execute();
        $stmt_up->close();
        header("Location: index.php?pesan=tambah");
        exit;
    } else {
        $error = "Gagal menyimpan data: " . mysqli_error($koneksi);
        $stmt->close();
    }
}

$daftar_produk = mysqli_query($koneksi, "SELECT * FROM produk ORDER BY nama_varietas");
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tambah Batch Stok FIFO - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Stok Pasokan</a>
    <h1>Tambah Batch Stok Pasokan (FIFO)</h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Pilih ProdukMangga</label>
            <select name="produk_id" required>
                <?php while ($p = mysqli_fetch_assoc($daftar_produk)) { ?>
                    <option value="<?php echo $p['id']; ?>">
                        <?php echo htmlspecialchars($p['nama_varietas']); ?> (Stok saat ini: <?php echo (int) $p['stok_kg']; ?> Kg)
                    </option>
                <?php } ?>
            </select>
        </div>
        <div class="form-group">
            <label>Asal Kebun / Sentra</label>
            <input type="text" name="asal_kebun" placeholder="Contoh: Majalengka Blok A2" required>
        </div>
        <div class="form-group">
            <label>Grade</label>
            <select name="grade">
                <option value="Grade AA">Grade AA (Ekspor Premium)</option>
                <option value="Grade A" selected>Grade A (Supermarket Modern)</option>
                <option value="Grade B">Grade B (Pasar &amp; Industri Puree)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Tingkat Kemanisan (Brix)</label>
            <input type="text" name="brix" value="16 - 18° Brix">
        </div>
        <div class="form-group">
            <label>Harga Grosir per Peti (Rp)</label>
            <input type="number" name="harga_per_peti" min="0" value="320000" required>
        </div>
        <div class="form-group">
            <label>Jumlah Stok Masuk dalam Kg (<code>stok_kg</code>)</label>
            <input type="number" name="stok_kg" min="1" value="100" required>
            <small>Stok pada <code>ProdukMangga</code> juga akan otomatis bertambah sesuai jumlah Kg batch baru ini.</small>
        </div>
        <div class="form-group">
            <label>Status Ketersediaan</label>
            <select name="status">
                <option value="Siap Kirim">Siap Kirim</option>
                <option value="Panen Besok">Panen Besok</option>
                <option value="Stok Menipis">Stok Menipis</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Batch Stok</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
