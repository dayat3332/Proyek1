<?php
// File ini menampilkan pesan sukses setelah tambah / edit / hapus data.
// Dipanggil dengan: include "../../pesan.php";

if (isset($_GET['pesan'])) {
    if ($_GET['pesan'] == "tambah") {
        echo '<div class="pesan sukses">Data berhasil ditambahkan.</div>';
    }
    if ($_GET['pesan'] == "edit") {
        echo '<div class="pesan sukses">Data berhasil diubah.</div>';
    }
    if ($_GET['pesan'] == "hapus") {
        echo '<div class="pesan sukses">Data berhasil dihapus.</div>';
    }
    if ($_GET['pesan'] == "gagal") {
        echo '<div class="pesan gagal">Proses gagal, silakan coba lagi.</div>';
    }
    if ($_GET['pesan'] == "verifikasi") {
        echo '<div class="pesan sukses">Status verifikasi Mitra Grosir berhasil diperbarui (verifikasiMitra).</div>';
    }
    if ($_GET['pesan'] == "stok") {
        echo '<div class="pesan sukses">Stok produk berhasil diperbarui (updateStok).</div>';
    }
    if ($_GET['pesan'] == "bayar") {
        echo '<div class="pesan sukses">Pembayaran Midtrans berhasil diproses (prosesPembayaran) &amp; Notifikasi WhatsApp telah dikirim (BotWhatsAppAPI).</div>';
    }
    if ($_GET['pesan'] == "ktp") {
        echo '<div class="pesan sukses">Foto KTP berhasil diunggah (uploadKTP).</div>';
    }
    if ($_GET['pesan'] == "selesai") {
        echo '<div class="pesan sukses">Pesanan telah dikonfirmasi SELESAI. Sekarang Anda dapat memberikan Rating &amp; Ulasan Produk!</div>';
    }
    if ($_GET['pesan'] == "ulasan") {
        echo '<div class="pesan sukses">Terima kasih! Rating bintang &amp; ulasan produk berhasil disimpan.</div>';
    }
}
