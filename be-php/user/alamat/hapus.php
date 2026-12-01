<?php
include "../../koneksi.php";

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('Metode tidak diizinkan'); }

$id  = (int)($_POST['id'] ?? 0);
$uid = (int)$_SESSION['user']['id_pengguna'];

$stmt = $koneksi->prepare("DELETE FROM alamat WHERE id = ? AND user_id = ?");
$stmt->bind_param('ii', $id, $uid);
$stmt->execute();
if ($stmt->affected_rows === 0) { http_response_code(404); exit('Data tidak ditemukan'); }

header("Location: index.php?pesan=hapus");
exit;
