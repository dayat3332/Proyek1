#!/home/diding/venv/bin/python
"""
print_bridge.py — Layanan Cetak Struk Kasir Thermal 58mm (ESC/POS USB Direct)
Mendukung printer thermal USB POS58 / TM-58V (0x0fe6:0x811e) tanpa dialog PDF browser.
Berjalan di http://127.0.0.1:9100
"""

import json
import textwrap
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
import usb.core
from escpos.printer import Usb

VENDOR_ID = 0x0FE6
PRODUCT_ID = 0x811E
LINE_WIDTH = 32  # Lebar karakter standar kertas struk thermal 58mm (Font A)


def format_rupiah_num(val) -> str:
    try:
        n = int(round(float(val or 0)))
    except Exception:
        n = 0
    return f"{n:,}".replace(",", ".")


def lr_line(left: str, right: str, width: int = LINE_WIDTH) -> str:
    """Format satu baris kiri-kanan (32 kolom) ala struk Alfamart."""
    left = str(left or "").strip()
    right = str(right or "").strip()
    max_left = max(1, width - len(right) - 1)
    if len(left) > max_left:
        left = left[:max_left]
    spaces = max(1, width - len(left) - len(right))
    return left + (" " * spaces) + right


def center_line(text: str, width: int = LINE_WIDTH) -> str:
    text = str(text or "").strip()
    if len(text) >= width:
        return text[:width]
    pad = (width - len(text)) // 2
    return (" " * pad) + text


def build_receipt_text(data: dict) -> str:
    """Menyusun teks struk 58mm (32 karakter/baris) gaya minimarket Alfamart."""
    inv_no = str(data.get("invoiceNo") or "INV-UGM-001")
    created_at = str(data.get("createdAt") or datetime.now().strftime("%d/%m/%Y %H:%M"))
    buyer_name = str(data.get("buyerName") or "Pelanggan")
    buyer_phone = str(data.get("buyerPhone") or "-")
    buyer_address = str(data.get("buyerAddress") or "-")
    buyer_city = str(data.get("buyerCity") or "")
    category = str(data.get("category") or "Grade A")
    expedition = str(data.get("expedition") or "UGM Cold-Chain")
    payment_method = str(data.get("paymentMethod") or "Tunai / Transfer")
    buyer_notes = str(data.get("buyerNotes") or "")
    is_dropship = bool(data.get("isDropshipper"))
    dropship_name = str(data.get("dropshipName") or "")
    dropship_phone = str(data.get("dropshipPhone") or "")

    items = data.get("items") or []
    subtotal_prod = data.get("subtotalProducts", 0)
    wholesale_disc = data.get("wholesaleDisc", 0)
    shipping_cost = data.get("shippingCost", 0)
    service_fee = data.get("serviceFee", 5000)
    total_kg = data.get("totalKg", 0)
    grand_total = data.get("grandTotal", 0)

    lines = []
    lines.append(center_line("PT UGM GAJAH MADU"))
    lines.append(center_line("PUSAT MANGGA SEGAR & GROSIR"))
    lines.append(center_line("WA: +62 812-3456-7890"))
    lines.append("=" * LINE_WIDTH)
    lines.append(f"No : {inv_no}"[:LINE_WIDTH])
    lines.append(f"Tgl: {created_at}"[:LINE_WIDTH])
    lines.append(f"Ksr: ONLINE / KATALOG WEB"[:LINE_WIDTH])
    lines.append(f"Plg: {buyer_name} ({buyer_phone})"[:LINE_WIDTH])
    if is_dropship and dropship_name:
        lines.append(f"Drp: {dropship_name} ({dropship_phone})"[:LINE_WIDTH])
    lines.append("-" * LINE_WIDTH)

    calc_subtotal = 0
    for it in items:
        name = str(it.get("name") or "Mangga Segar")
        pack = str(it.get("packLabel") or "Peti")
        qty = int(it.get("qty") or 1)
        uprice = float(it.get("unitPrice") or 0)
        sub = uprice * qty
        calc_subtotal += sub

        for wline in textwrap.wrap(f"{name} ({pack})", width=LINE_WIDTH):
            lines.append(wline)
        left_qty = f"  {qty} x {format_rupiah_num(uprice)}"
        right_sub = format_rupiah_num(sub)
        lines.append(lr_line(left_qty, right_sub))

    if not subtotal_prod:
        subtotal_prod = calc_subtotal

    lines.append("-" * LINE_WIDTH)
    lines.append(lr_line(f"Subtotal ({total_kg} Kg)", format_rupiah_num(subtotal_prod)))
    if float(wholesale_disc or 0) > 0:
        lines.append(lr_line("Potongan Grosir", "-" + format_rupiah_num(wholesale_disc)))
    exp_short = expedition.split("(")[0].strip()[:14]
    lines.append(
        lr_line(
            f"Ongkir ({exp_short})",
            "GRATIS" if float(shipping_cost or 0) == 0 else format_rupiah_num(shipping_cost),
        )
    )
    if float(service_fee or 0) > 0:
        lines.append(lr_line("Biaya Layanan & QC", format_rupiah_num(service_fee)))

    lines.append("-" * LINE_WIDTH)
    lines.append(lr_line("TOTAL HARGA", "Rp " + format_rupiah_num(grand_total)))
    pay_short = payment_method.split("(")[0].strip()[:15]
    lines.append(lr_line(f"Bayar ({pay_short})", "Rp " + format_rupiah_num(grand_total)))
    lines.append(lr_line("Kembali", "Rp 0"))
    lines.append("=" * LINE_WIDTH)

    full_addr = buyer_address + (f", {buyer_city}" if buyer_city else "")
    for aline in textwrap.wrap(f"Kirim: {full_addr}", width=LINE_WIDTH):
        lines.append(aline)
    for cline in textwrap.wrap(f"Sortir: {category}", width=LINE_WIDTH):
        lines.append(cline)
    if buyer_notes:
        for nline in textwrap.wrap(f"Pesan: {buyer_notes}", width=LINE_WIDTH):
            lines.append(nline)

    lines.append("-" * LINE_WIDTH)
    lines.append(center_line("TERIMA KASIH ATAS KUNJUNGAN"))
    lines.append(center_line("SELAMAT BELANJA KEMBALI"))
    lines.append(center_line("GARANSI MUTU MANGGA 100%"))
    lines.append("")
    return "\n".join(lines)


def print_to_usb_thermal(data: dict):
    receipt_text = build_receipt_text(data)
    p = Usb(VENDOR_ID, PRODUCT_ID, in_ep=0x81, out_ep=0x01)
    try:
        p.hw("INIT")
        p.text(receipt_text + "\n\n")
        p.cut()
    finally:
        try:
            p.close()
        except Exception:
            pass
    return receipt_text


class PrintBridgeHandler(BaseHTTPRequestHandler):
    def _send_cors(self):
        origin = self.headers.get("Origin") or "*"
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors()
        self.end_headers()

    def do_GET(self):
        dev = usb.core.find(idVendor=VENDOR_ID, idProduct=PRODUCT_ID)
        connected = dev is not None
        printer_name = "YICHIP POS58 Printer (TM-58V)" if connected else None
        self.send_response(200)
        self._send_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(
            json.dumps(
                {
                    "ok": True,
                    "connected": connected,
                    "vendorId": hex(VENDOR_ID),
                    "productId": hex(PRODUCT_ID),
                    "printer": printer_name,
                }
            ).encode("utf-8")
        )

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            payload = {}

        try:
            receipt_text = print_to_usb_thermal(payload)
            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(
                json.dumps(
                    {
                        "ok": True,
                        "printer": "POS58 / TM-58V Thermal Printer",
                        "message": "Struk berhasil dicetak ke printer thermal 58mm!",
                        "receiptText": receipt_text,
                    }
                ).encode("utf-8")
            )
        except Exception as exc:
            self.send_response(500)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(
                json.dumps(
                    {
                        "ok": False,
                        "error": f"Gagal mencetak ke printer USB POS58: {exc}",
                    }
                ).encode("utf-8")
            )

    def log_message(self, format, *args):
        return


if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 9100), PrintBridgeHandler)
    print("ESC/POS Thermal Print Bridge (Perangkat Mitra/Kasir) berjalan di http://0.0.0.0:9100")
    server.serve_forever()
