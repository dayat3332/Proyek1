# Panduan Menyalakan Database, Website PHP, Bot WA & Mode AI Hermes (Localhost & Hosting/Panel)

## 1. Kenapa Bot Sekarang Dijamin Tidak Akan Nge-Chat Kontak Pribadi Lagi?
1. **Jangan jalankan `hermes gateway` bawaan CLI Hermes untuk WhatsApp**, karena gateway bawaan Hermes tidak memfilter kontak pribadi.
2. Sistem Bot WA di proyek ini (`WA-AKG-business/backend/src/config.ts` & `chatbot.ts`) **otomatis membaca konfigurasi & API Key dari instalasi Hermes di laptop Anda (`/home/diding/.hermes/.env`)** dengan model **`nousresearch/hermes-3-llama-3.1-70b`**, sedangkan koneksi WhatsApp dijaga oleh **Proteksi Ketat Nomor Utama** di `orchestrator.ts`:
   - **Di ruang "Chat ke Diri Sendiri" (Message Yourself):** Bot Hermes AI merespons semua chat Anda (`/nota`, `/resi`, `/harga`, `/admin`, `/hermes`, maupun tanya-jawab bebas).
   - **Dari kontak lain / teman di HP Anda:** Bot **100% DIAM** (tidak akan membalas chat pribadi maupun Status WA), kecuali orang tersebut mengetik perintah slash eksplisit (`/nota`, `/resi`, `/harga`, `/stok`, `/admin`, `/bot`, `/hermes`, `/menu`) atau sapaan `"halo gajah madu"`.

---

## 2. Cara Menyalakan Semua di Localhost (1 Perintah)

Buka terminal di folder `/home/diding/Documents/PROYEK` lalu jalankan:

```bash
bash start-all.sh
```

Atau jika ingin melihat status & log:
```bash
npx pm2 list
npx pm2 logs wa-akg-business-backend
```

---

## 3. Daftar Perintah WhatsApp (Mode AI Hermes)
- `/hermes <pertanyaan>` (atau chat langsung di ruang *Chat ke Diri Sendiri*): Dijawab oleh **Hermes AI (`nousresearch/hermes-3-llama-3.1-70b`)** dengan konteks stok & harga resmi PT UGM Gajah Madu.
- `/nota` : Cetak & kirim Nota Pembelian otomatis dari MySQL.
- `/resi` : Cek & kirim Nomor Resi Biteship otomatis dari MySQL.
- `/harga` atau `/stok` : Cek perbandingan harga Eceran User vs Mitra Grosir.
- `/admin` : Ngobrol langsung dengan Admin CS manusia.
- `/bot` : Kembali ke mode Hermes AI otomatis.
