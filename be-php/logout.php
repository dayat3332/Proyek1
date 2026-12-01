<?php
include "koneksi.php";

$pengguna = new Pengguna($koneksi);
$pengguna->logout();

header("Location: index.php?pesan=logout");
exit;
