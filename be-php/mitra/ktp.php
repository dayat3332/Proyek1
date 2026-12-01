<?php
include "../koneksi.php";

if (empty($_SESSION['user']['id_pengguna'])) {
    header('Location: ../login.php');
    exit;
}

$u       = $_SESSION['user'];
$role    = $u['role'] ?? '';
$user_id = (int) $u['id_pengguna'];

if ($role !== 'mitra' && $role !== 'admin') {
    http_response_code(403);
    exit('Akses ditolak');
}

$mitraObj = new MitraGrosir($koneksi);

// Jika role mitra, paksa hanya bisa mengakses data mitra miliknya sendiri
if ($role === 'mitra') {
    $stmt_m = $koneksi->prepare("SELECT * FROM mitra WHERE user_id = ? LIMIT 1");
    $stmt_m->bind_param('i', $user_id);
    $stmt_m->execute();
    $data_mitra = $stmt_m->get_result()->fetch_assoc();
    $id_mitra   = $data_mitra ? (int) $data_mitra['id'] : 0;
} else {
    $id_mitra = isset($_GET['id']) ? (int) $_GET['id'] : 0;
    if ($id_mitra === 0) {
        $q_first  = mysqli_query($koneksi, "SELECT id FROM mitra ORDER BY id DESC LIMIT 1");
        $row_f    = $q_first ? mysqli_fetch_assoc($q_first) : null;
        $id_mitra = $row_f ? (int) $row_f['id'] : 0;
    }
    $stmt_m = $koneksi->prepare("SELECT * FROM mitra WHERE id = ? LIMIT 1");
    $stmt_m->bind_param('i', $id_mitra);
    $stmt_m->execute();
    $data_mitra = $stmt_m->get_result()->fetch_assoc();
}

if (isset($_POST['upload_ktp'])) {
    if (!$data_mitra) {
        http_response_code(403);
        exit('Data mitra tidak ditemukan');
    }
    $f   = $_FILES['foto_ktp'] ?? $_FILES['file_ktp'] ?? null;
    $res = $mitraObj->uploadKTP((int) $data_mitra['id'], $f ?? [], __DIR__ . "/../../storage/ktp");
    if ($res['sukses']) {
        header("Location: ktp.php?id=" . (int) $data_mitra['id'] . "&pesan=ktp");
        exit;
    } else {
        $error = $res['pesan'];
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Upload KTP Mitra Grosir</title>
    <link rel="stylesheet" href="../style.css">
</head>
<body>
<div class="container">
    <a href="index.php">&larr; Kembali ke Dashboard Mitra Grosir</a>
    <h1>Upload KTP &amp; Status Verifikasi (<code>MitraGrosir::uploadKTP</code>)</h1>

    <?php include "../pesan.php"; ?>

    <?php if (isset($error)) { ?>
        <div class="pesan gagal"><?php echo htmlspecialchars($error); ?></div>
    <?php } ?>

    <?php if ($data_mitra) { ?>
        <table>
            <tr>
                <th>Atribut Class <code>MitraGrosir</code></th>
                <th>Nilai Saat Ini</th>
            </tr>
            <tr>
                <td>Nama Usaha &amp; PIC</td>
                <td><b><?php echo htmlspecialchars($data_mitra['nama_usaha']); ?></b> (<?php echo htmlspecialchars($data_mitra['pic']); ?>)</td>
            </tr>
            <tr>
                <td><code>status_verifikasi</code></td>
                <td><b><?php echo htmlspecialchars($data_mitra['status_verifikasi'] ?: $data_mitra['status']); ?></b></td>
            </tr>
            <tr>
                <td><code>batas_minimal</code></td>
                <td><b><?php echo (int) ($data_mitra['batas_minimal'] ?: 20); ?> Kg</b></td>
            </tr>
            <tr>
                <td><code>foto_ktp</code></td>
                <td>
                    <?php if (!empty($data_mitra['foto_ktp'])) { ?>
                        <code><?php echo htmlspecialchars($data_mitra['foto_ktp']); ?></code>
                        — <a href="../lihat-ktp.php?id=<?php echo (int) $data_mitra['id']; ?>" target="_blank">Lihat File KTP (Terproteksi)</a>
                    <?php } else { ?>
                        Belum ada file KTP
                    <?php } ?>
                </td>
            </tr>
        </table>

        <form action="" method="post" enctype="multipart/form-data" style="margin-top: 20px;">
        <?php echo csrf_field(); ?>
            <input type="hidden" name="id_mitra" value="<?php echo (int) $data_mitra['id']; ?>">
            <div class="form-group">
                <label>Pilih File Foto KTP Baru (JPG / PNG, maks. 2 MB)</label>
                <input type="file" name="foto_ktp" accept="image/jpeg,image/png" required>
            </div>
            <button type="submit" name="upload_ktp">Upload KTP Sekarang (<code>uploadKTP()</code>)</button>
        </form>
    <?php } else { ?>
        <div class="pesan gagal">Data profil Mitra Grosir untuk akun Anda belum tersedia.</div>
    <?php } ?>
</div>
</body>
</html>
