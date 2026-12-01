#!/usr/bin/env python3
"""
usb_thermal_printer.py
Deteksi & Cetak Langsung ESC/POS 58mm ke Printer Thermal USB (seperti YICHIP POS58 0fe6:811e)
Lintas Platform:
  - Linux   : Direct USB Bulk Transfer via /dev/bus/usb/BBB/DDD (ioctl USBDEVFS_BULK, tanpa perlu CUPS)
  - Windows : Direct Raw Spooler via winspool.Drv (ctypes OpenPrinterW / WritePrinter, tanpa perlu library pip tambahan)
"""
import sys
import os
import glob
import json
import ctypes
import platform
import subprocess

IS_WINDOWS = platform.system().lower().startswith("win")
IS_LINUX = platform.system().lower().startswith("linux")

# Konstanta ioctl usbfs Linux (include/uapi/linux/usbdevice_fs.h)
USBDEVFS_CLAIMINTERFACE   = 0x8004550F
USBDEVFS_RELEASEINTERFACE = 0x80045510
USBDEVFS_BULK_64          = 0xC0185502


class UsbdevfsBulkTransfer(ctypes.Structure):
    _fields_ = [
        ("ep", ctypes.c_uint),
        ("len", ctypes.c_uint),
        ("timeout", ctypes.c_uint),
        ("data", ctypes.c_void_p),
    ]


KNOWN_PRINTER_VIDS = {
    "0fe6",  # ICS Advent / YICHIP POS58
    "0416",  # Winbond / POS58
    "0483",  # STMicroelectronics POS Printer
    "04b8",  # Epson
    "0519",  # Star Micronics
    "0dd4",  # Custom Engineering
    "1504",  # Bixolon
    "1fc9",  # NXP / Xprinter
    "20d1",  # Simba / POS Printer
    "28e9",  # GigaDevice POS
    "6868",  # Zjiang / Eppos
}


def read_sys_file(path):
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read().strip()
    except Exception:
        return ""


def discover_linux_usb_printers():
    printers = []
    for dev_dir in sorted(glob.glob("/sys/bus/usb/devices/*")):
        vid = read_sys_file(os.path.join(dev_dir, "idVendor")).lower()
        pid = read_sys_file(os.path.join(dev_dir, "idProduct")).lower()
        if not vid or not pid:
            continue

        product = read_sys_file(os.path.join(dev_dir, "product"))
        manufacturer = read_sys_file(os.path.join(dev_dir, "manufacturer"))
        busnum = read_sys_file(os.path.join(dev_dir, "busnum"))
        devnum = read_sys_file(os.path.join(dev_dir, "devnum"))

        is_printer = vid in KNOWN_PRINTER_VIDS or ("printer" in product.lower()) or ("pos" in product.lower())
        ep_out = 0x01
        ifc_num = 0

        for ifc_dir in sorted(glob.glob(os.path.join(dev_dir, "*:*"))):
            icls = read_sys_file(os.path.join(ifc_dir, "bInterfaceClass"))
            if icls == "07":
                is_printer = True
            inum = read_sys_file(os.path.join(ifc_dir, "bInterfaceNumber"))
            if inum.isdigit():
                ifc_num = int(inum)
            for ep_dir in sorted(glob.glob(os.path.join(ifc_dir, "ep_*"))):
                ep_addr_hex = read_sys_file(os.path.join(ep_dir, "bEndpointAddress"))
                try:
                    ep_val = int(ep_addr_hex, 16)
                    if (ep_val & 0x80) == 0:
                        ep_out = ep_val
                except Exception:
                    pass

        if not is_printer or not busnum.isdigit() or not devnum.isdigit():
            continue

        dev_path = f"/dev/bus/usb/{int(busnum):03d}/{int(devnum):03d}"
        writable = os.access(dev_path, os.W_OK)
        label_name = product or f"USB Thermal Printer ({vid}:{pid})"
        if manufacturer and manufacturer.lower() not in label_name.lower():
            label_name = f"{label_name} ({manufacturer})"

        printers.append({
            "id": f"usb-{vid}-{pid}-{busnum}-{devnum}",
            "name": label_name,
            "product": product or "POS58 Thermal Printer",
            "manufacturer": manufacturer or "USB POS",
            "vendor_id": vid,
            "product_id": pid,
            "bus": int(busnum),
            "dev": int(devnum),
            "dev_path": dev_path,
            "interface": ifc_num,
            "ep_out": ep_out,
            "writable": writable,
            "os": "linux",
            "type": "usb_thermal_58mm",
        })
    return printers


def discover_windows_printers():
    """Deteksi daftar printer di Windows via PowerShell Get-Printer"""
    printers = []
    try:
        cmd = [
            "powershell",
            "-NoProfile",
            "-Command",
            "Get-Printer | Select-Object Name,DriverName,PortName,PrinterStatus | ConvertTo-Json",
        ]
        out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, timeout=4).decode("utf-8", errors="ignore").strip()
        if not out:
            return printers
        data = json.loads(out)
        if isinstance(data, dict):
            data = [data]
        for idx, p in enumerate(data):
            pname = str(p.get("Name") or "")
            port = str(p.get("PortName") or "")
            if any(skip in pname.lower() for skip in ["onenote", "fax", "xps"]):
                continue
            printers.append({
                "id": f"win-{idx}-{pname}",
                "name": f"{pname} ({port})",
                "win_printer_name": pname,
                "port": port,
                "writable": True,
                "os": "windows",
                "type": "usb_thermal_58mm",
            })
    except Exception:
        pass
    return printers


def discover_usb_printers():
    if IS_WINDOWS:
        return discover_windows_printers()
    return discover_linux_usb_printers()


def build_escpos_58mm(payload):
    """Susun byte ESC/POS 58mm (32 karakter per baris)"""
    ESC = b"\x1b"
    GS = b"\x1d"
    INIT = ESC + b"@"
    ALIGN_LEFT = ESC + b"a\x00"
    ALIGN_CENTER = ESC + b"a\x01"
    BOLD_ON = ESC + b"E\x01"
    BOLD_OFF = ESC + b"E\x00"

    def line(text=""):
        clean = (
            str(text)
            .replace("—", "-")
            .replace("–", "-")
            .replace("•", "*")
        )
        return clean.encode("ascii", errors="replace") + b"\n"

    def lr(left, right, width=32):
        l_s = str(left)
        r_s = str(right)
        space = max(1, width - len(l_s) - len(r_s))
        if len(l_s) + len(r_s) >= width:
            l_s = l_s[: max(1, width - len(r_s) - 1)]
            space = max(1, width - len(l_s) - len(r_s))
        return line(l_s + (" " * space) + r_s)

    out = bytearray()
    out += INIT
    out += ALIGN_CENTER
    logo_bin_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "logo_escpos.bin")
    if os.path.isfile(logo_bin_path):
        try:
            with open(logo_bin_path, "rb") as lf:
                out += lf.read()
            out += b"\n"
        except Exception:
            pass
    out += BOLD_ON + line("PT UGM GAJAH MADU") + BOLD_OFF
    out += line("PUSAT MANGGA SEGAR & GROSIR")
    out += line("WA: +62 812-3456-7890")
    out += line("=" * 32)

    out += ALIGN_LEFT
    inv = payload.get("invoiceNo") or "-"
    tgl = payload.get("createdAt") or "-"
    mid = payload.get("orderId") or payload.get("midtransOrderId") or "-"
    plg = payload.get("buyerName") or "Pelanggan"
    sts = payload.get("statusText") or "LUNAS (SANDBOX)"

    out += line(f"No  : {inv}"[:32])
    out += line(f"Tgl : {tgl}"[:32])
    out += line(f"Mid : {mid}"[:32])
    out += line(f"Plg : {plg}"[:32])
    out += BOLD_ON + line(f"Sts : {sts}"[:32]) + BOLD_OFF
    out += line("-" * 32)

    items = payload.get("items") or []
    for it in items:
        name = str(it.get("name") or "Mangga Grade A")
        pack = str(it.get("packLabel") or "10 Kg")
        qty = int(it.get("qty") or 1)
        uprice = int(it.get("unitPrice") or 0)
        sub = qty * uprice
        title = f"{name} ({pack})"
        while len(title) > 32:
            out += BOLD_ON + line(title[:32]) + BOLD_OFF
            title = title[32:]
        if title:
            out += BOLD_ON + line(title) + BOLD_OFF
        out += lr(f"  {qty} x {uprice:,}".replace(",", "."), f"{sub:,}".replace(",", "."))

    out += line("-" * 32)
    total_kg = payload.get("totalKg") or 10
    sub_prod = int(payload.get("subtotalProducts") or 0)
    disc = int(payload.get("wholesaleDisc") or 0)
    ongkir = int(payload.get("shippingCost") or 0)
    fee = int(payload.get("serviceFee") or 5000)
    grand = int(payload.get("grandTotal") or (sub_prod - disc + ongkir + fee))
    resi = payload.get("resi") or "-"

    out += lr(f"Subtotal ({total_kg} Kg)", f"{sub_prod:,}".replace(",", "."))
    if disc > 0:
        out += lr("Potongan Grosir", "-" + f"{disc:,}".replace(",", "."))
    out += lr("Ongkir Ekspedisi", "GRATIS" if ongkir == 0 else f"{ongkir:,}".replace(",", "."))
    out += lr("Biaya Layanan & QC", f"{fee:,}".replace(",", "."))
    out += line("-" * 32)

    out += BOLD_ON + lr("TOTAL HARGA", "Rp " + f"{grand:,}".replace(",", ".")) + BOLD_OFF
    out += lr("Bayar (Midtrans)", "Rp " + f"{grand:,}".replace(",", "."))
    out += lr("Resi Biteship", str(resi)[:18])
    out += line("=" * 32)

    addr = str(payload.get("buyerAddress") or "")
    city = str(payload.get("buyerCity") or "")
    full_addr = f"Kirim: {addr}, {city}".strip(", ")
    while len(full_addr) > 32:
        out += line(full_addr[:32])
        full_addr = full_addr[32:]
    if full_addr:
        out += line(full_addr)

    out += line("-" * 32)
    out += ALIGN_CENTER
    out += BOLD_ON + line("TERIMA KASIH ATAS KUNJUNGAN") + BOLD_OFF
    out += line("SELAMAT BELANJA KEMBALI")
    out += line("GARANSI MUTU MANGGA 100%")
    out += b"\n\n\n"
    out += GS + b"V\x00"
    return bytes(out)


def send_linux_usb_bulk(printer, raw_bytes):
    import fcntl
    dev_path = printer["dev_path"]
    ifc = int(printer.get("interface", 0))
    ep_out = int(printer.get("ep_out", 1))

    fd = os.open(dev_path, os.O_RDWR)
    try:
        ifc_arg = ctypes.c_uint(ifc)
        try:
            fcntl.ioctl(fd, USBDEVFS_CLAIMINTERFACE, ifc_arg)
        except Exception:
            pass

        chunk_size = 64
        offset = 0
        total_sent = 0
        while offset < len(raw_bytes):
            chunk = raw_bytes[offset : offset + chunk_size]
            buf = ctypes.create_string_buffer(chunk, len(chunk))
            bulk = UsbdevfsBulkTransfer(
                ep=ep_out,
                len=len(chunk),
                timeout=3000,
                data=ctypes.addressof(buf),
            )
            res = fcntl.ioctl(fd, USBDEVFS_BULK_64, bulk)
            total_sent += res if res > 0 else len(chunk)
            offset += chunk_size

        try:
            fcntl.ioctl(fd, USBDEVFS_RELEASEINTERFACE, ifc_arg)
        except Exception:
            pass

        return {"ok": True, "bytes_sent": total_sent, "printer": printer["name"], "dev_path": dev_path}
    finally:
        os.close(fd)


def send_windows_raw_spooler(printer, raw_bytes):
    """Kirim raw byte ESC/POS langsung ke Windows Print Spooler menggunakan winspool.drv"""
    class DOC_INFO_1W(ctypes.Structure):
        _fields_ = [
            ("pDocName", ctypes.c_wchar_p),
            ("pOutputFile", ctypes.c_wchar_p),
            ("pDatatype", ctypes.c_wchar_p),
        ]

    winspool = ctypes.WinDLL("winspool.drv", use_last_error=True)
    printer_name = printer.get("win_printer_name") or printer.get("name")
    h_printer = ctypes.c_void_p()

    if not winspool.OpenPrinterW(ctypes.c_wchar_p(printer_name), ctypes.byref(h_printer), None):
        return {"ok": False, "error": f"Gagal membuka printer Windows: {printer_name}"}

    try:
        doc_info = DOC_INFO_1W("Struk UGM Gajah Madu", None, "RAW")
        job_id = winspool.StartDocPrinterW(h_printer, 1, ctypes.byref(doc_info))
        if not job_id:
            return {"ok": False, "error": "StartDocPrinterW gagal pada Windows Spooler"}
        try:
            winspool.StartPagePrinter(h_printer)
            written = ctypes.c_ulong(0)
            buf = ctypes.create_string_buffer(raw_bytes, len(raw_bytes))
            winspool.WritePrinter(h_printer, buf, len(raw_bytes), ctypes.byref(written))
            winspool.EndPagePrinter(h_printer)
            return {"ok": True, "bytes_sent": written.value, "printer": printer_name}
        finally:
            winspool.EndDocPrinter(h_printer)
    finally:
        winspool.ClosePrinter(h_printer)


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "--list"
    printers = discover_usb_printers()

    if cmd == "--list":
        print(json.dumps({"ok": True, "os": platform.system(), "printers": printers}))
        return

    if cmd == "--print":
        raw_in = sys.stdin.read()
        payload = json.loads(raw_in) if raw_in.strip() else {}
        if not printers:
            print(json.dumps({"ok": False, "error": "Printer Thermal USB tidak terdeteksi."}))
            return
        target_id = payload.get("printer_id")
        chosen = printers[0]
        if target_id:
            for p in printers:
                if p["id"] == target_id:
                    chosen = p
                    break
        escpos_data = build_escpos_58mm(payload)
        if IS_WINDOWS:
            result = send_windows_raw_spooler(chosen, escpos_data)
        else:
            result = send_linux_usb_bulk(chosen, escpos_data)
        print(json.dumps(result))
        return


if __name__ == "__main__":
    main()
