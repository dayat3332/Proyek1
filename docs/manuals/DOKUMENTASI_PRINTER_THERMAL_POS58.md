# Dokumentasi Printer Thermal POS58 (`YICHIP 0fe6:811e`) — Panduan Windows & Perbandingan Kode

## Identitas Hardware Printer Thermal
- **Nama Perangkat:** `POS58 Printer` (Manufaktur Chip: `YICHIP` / `ICS Advent Parallel Adapter`)
- **USB Vendor ID & Product ID:** `VID_0FE6` & `PID_811E` (`0fe6:811e`)
- **Lebar Kertas & Protokol:** Thermal 58mm (32 karakter/baris) • Protokol `ESC/POS`

---

## 1. Kenapa Printer Ini Tidak Terbaca di Laptop Teman (OS Windows) & Hanya Muncul `Save as PDF`?

Ketika printer thermal 58mm (chip `YICHIP 0fe6:811e`) dicolokkan ke port USB laptop **Windows 10 / Windows 11**:
1. Windows mendeteksinya di *Device Manager* hanya sebagai **`USB Printing Support`** (di bawah kategori *Universal Serial Bus controllers*), **BUKAN** otomatis sebagai antrean printer di *Printers & Scanners*.
2. Karena belum didaftarkan ke **Windows Print Spooler** pada port `USB001`, browser Chrome tidak menemukan antrean printer dan hanya menampilkan **`Destination: Save as PDF`**.

---

## 2. Panduan Cepat Agar Printer Terbaca di Laptop Windows Teman (Tanpa Perlu CD Driver)

Di Windows, teman kamu bisa langsung memakai driver bawaan Windows **`Generic / Text Only`** pada port `USB001`:

1. Colokkan kabel USB printer thermal POS58 ke laptop Windows dan nyalakan printer.
2. Tekan **`Win + R`** di keyboard, ketik `control printers`, lalu tekan **Enter**.
3. Klik **`Add a printer`** (atau di Windows 11: *Printers & scanners* -> *Add device* -> klik **`Add manually`** / *The printer that I want isn't listed*).
4. Pilih **`Add a local printer or network printer with manual settings`** -> klik **Next**.
5. Pilih **`Use an existing port`**, lalu pada dropdown pilih **`USB001 (Virtual printer port for USB)`** -> klik **Next**.
6. Pada daftar driver:
   - Kolom kiri (**Manufacturer**): pilih **`Generic`**
   - Kolom kanan (**Printers**): pilih **`Generic / Text Only`** -> klik **Next**.
7. Beri nama printer: **`POS58 Printer`** -> klik **Next** sampai **Finish**.

---

## 3. Perbandingan Kodingan: Punya Teman (Seperti di Gambar) vs Kodingan Punya Kamu Sekarang

| Fitur / Bagian Kode | Kodingan Teman (Lama / Seperti di Gambar) | Kodingan Punya Kamu Sekarang |
| :--- | :--- | :--- |
| **1. Pilihan Printer di Modal Struk** | **Tidak ada.** Hanya memanggil `window.print()` sehingga hanya muncul `Destination: Save as PDF` dan kertas `A5`. | **Ada Dropdown `#receiptPrinterSelect`** di `fe/halaman-utama/katalog/js/ecommerce.js` yang otomatis mendeteksi **`POS58 Printer (YICHIP) — USB 58mm [Terhubung]`**, opsi **WebUSB Browser**, dan opsi **Save as PDF**. |
| **2. Tombol `Chat CS` di Kertas Struk** | **Masih muncul** tombol hijau `Chat CS` di pojok kanan bawah preview kertas saat mau print. | **Sudah dihilangkan** di `fe/halaman-utama/css/wa-cs.css`, `fe/halaman-utama/js/wa-cs.js`, dan `@media print` `fe/halaman-utama/katalog/css/ecommerce.css`. |
| **3. Komunikasi ke Printer USB (`0fe6:811e`)** | Hanya mengandalkan dialog print browser (`window.print()`). | Menggunakan driver backend `be-php/usb_thermal_printer.py` + endpoint `GET /api/printers` & `POST /api/printers/print-thermal` di `be-php/api.php` dengan protokol **RAW ESC/POS 58mm**. |
| **4. Dukungan Lintas OS (Linux vs Windows)** | Bergantung penuh pada dialog browser. | **Cross-Platform otomatis:** di Linux memakai `ioctl USBDEVFS_BULK` langsung ke `/dev/bus/usb/003/009`; di Windows memakai `winspool.drv` (`OpenPrinterW` / `WritePrinter` RAW) + PowerShell `Get-Printer`. |
