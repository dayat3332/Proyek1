<?php
include "../../koneksi.php";

$id  = (int)($_GET['id'] ?? 0);
$uid = (int)$_SESSION['user']['id_pengguna'];

$stmt = $koneksi->prepare("SELECT * FROM stok WHERE id = ? AND user_id = ? LIMIT 1");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
$data = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$data) {
    http_response_code(404);
    exit('Data tidak ditemukan');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $stok_kg = (int) ($_POST['stok_kg'] ?? -1);
    if ($stok_kg < 0 || $stok_kg > 100000) {
        http_response_code(400);
        exit('Jumlah tidak valid');
    }

    $varietas       = trim($_POST['varietas'] ?? $data['varietas']);
    $asal_kebun     = trim($_POST['asal_kebun'] ?? '');
    $grade          = $_POST['grade'] ?? $data['grade'];
    $brix           = trim($_POST['brix'] ?? '');
    $status         = $_POST['status'] ?? $data['status'];
    $harga_per_peti = (int) ($_POST['harga_per_peti'] ?? $data['harga_per_peti']);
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

    $selisih_stok = $stok_kg - (int) $data['stok_kg'];
    $produk_id    = (int) ($data['produk_id'] ?? 0);

    $stmt_up = $koneksi->prepare(
        "UPDATE stok SET
            varietas       = ?,
            asal_kebun     = ?,
            grade          = ?,
            brix           = ?,
            harga_per_peti = ?,
            jumlah_peti    = ?,
            stok_kg        = ?,
            status         = ?
         WHERE id = ? AND user_id = ?"
    );
    $stmt_up->bind_param('ssssiiisii', $varietas, $asal_kebun, $grade, $brix, $harga_per_peti, $jumlah_peti, $stok_kg, $status, $id, $uid);

    if ($stmt_up->execute()) {
        $stmt_up->close();
        if ($produk_id > 0 && $selisih_stok !== 0) {
            $stmt_p = $koneksi->prepare("UPDATE produk SET stok_kg = GREATEST(0, stok_kg + ?) WHERE id = ?");
            $stmt_p->bind_param('ii', $selisih_stok, $produk_id);
            $stmt_p->execute();
            $stmt_p->close();
        }
        header("Location: index.php?pesan=edit");
        exit;
    } else {
        $error = "Gagal mengubah data: " . mysqli_error($koneksi);
        $stmt_up->close();
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit Stok - Mitra</title>
    <link rel="stylesheet" href="../../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Stok Pasokan</a>
    <h1>Edit Stok <?php echo htmlspecialchars($data['kode_batch']); ?></h1>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <form action="" method="post">
        <?php echo csrf_field(); ?>
        <div class="form-group">
            <label>Nama Varietas Mangga</label>
            <input type="text" name="varietas" value="<?php echo htmlspecialchars($data['varietas']); ?>" required>
        </div>
        <div class="form-group">
            <label>Asal Kebun / Sentra</label>
            <input type="text" name="asal_kebun" value="<?php echo htmlspecialchars($data['asal_kebun']); ?>">
        </div>
        <div class="form-group">
            <label>Grade</label>
            <select name="grade">
                <option value="Grade AA" <?php if ($data['grade'] == "Grade AA") echo "selected"; ?>>Grade AA (Ekspor Premium)</option>
                <option value="Grade A" <?php if ($data['grade'] == "Grade A") echo "selected"; ?>>Grade A (Supermarket Modern)</option>
                <option value="Grade B" <?php if ($data['grade'] == "Grade B") echo "selected"; ?>>Grade B (Pasar &amp; Industri Puree)</option>
            </select>
        </div>
        <div class="form-group">
            <label>Tingkat Kemanisan (Brix)</label>
            <input type="text" name="brix" value="<?php echo htmlspecialchars($data['brix']); ?>">
        </div>
        <div class="form-group">
            <label>Harga Grosir per Peti (Rp)</label>
            <input type="number" name="harga_per_peti" min="0" value="<?php echo $data['harga_per_peti']; ?>" required>
        </div>
        <div class="form-group">
            <label>Sisa Stok Batch dalam Kg (<code>stok_kg</code>)</label>
            <input type="number" name="stok_kg" min="0" value="<?php echo (int) $data['stok_kg']; ?>" required>
        </div>
        <div class="form-group">
            <label>Status Ketersediaan</label>
            <select name="status">
                <option value="Siap Kirim" <?php if ($data['status'] == "Siap Kirim") echo "selected"; ?>>Siap Kirim</option>
                <option value="Panen Besok" <?php if ($data['status'] == "Panen Besok") echo "selected"; ?>>Panen Besok</option>
                <option value="Stok Menipis" <?php if ($data['status'] == "Stok Menipis") echo "selected"; ?>>Stok Menipis</option>
                <option value="Habis" <?php if ($data['status'] == "Habis") echo "selected"; ?>>Habis</option>
            </select>
        </div>

        <button type="submit" name="simpan">Simpan Perubahan</button>
        <a href="index.php" class="tombol abu">Batal</a>
    </form>
</div>
</body>
</html>
