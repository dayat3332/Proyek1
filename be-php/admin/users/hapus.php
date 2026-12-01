<?php
include "../../koneksi.php";

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('Metode tidak diizinkan'); }

// Ambil id yang dikirim dari tombol Hapus
$id = isset($_POST['id']) ? (int) $_POST['id'] : 0;

$sql = "DELETE FROM users WHERE id = $id";

if (mysqli_query($koneksi, $sql)) {
    header("Location: index.php?pesan=hapus");
} else {
    header("Location: index.php?pesan=gagal");
}
exit;
