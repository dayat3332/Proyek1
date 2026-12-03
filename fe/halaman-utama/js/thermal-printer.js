/**
 * thermal-printer.js — Universal Browser Thermal Printer (USB + Bluetooth BLE + Serial)
 * Berjalan langsung di browser (Windows / Linux / macOS / Android Chrome, Edge, Brave)
 * tanpa bergantung pada server lokal — cocok untuk hosting Pterodactyl (HTTPS) & localhost.
 */
(function (global) {
  'use strict';

  var activeTransport = null; // 'usb' | 'bluetooth' | 'serial' | null
  var activeName = '';
  var usbDevice = null;
  var usbEndpointOut = null;
  var usbInterfaceNum = 0;
  var btDevice = null;
  var btCharacteristic = null;
  var serialPort = null;
  var statusListeners = [];

  var BLE_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ae30-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb'
  ];

  function notifyStatus() {
    var st = getStatus();
    statusListeners.forEach(function (fn) {
      try { fn(st); } catch (e) {}
    });
  }

  function getStatus() {
    return {
      connected: !!activeTransport,
      type: activeTransport,
      name: activeName || '',
      supported: {
        usb: !!(navigator && navigator.usb),
        bluetooth: !!(navigator && navigator.bluetooth),
        serial: !!(navigator && navigator.serial)
      }
    };
  }

  function onStatusChange(fn) {
    if (typeof fn === 'function') {
      statusListeners.push(fn);
      fn(getStatus());
    }
  }

  // =========================================================
  // ESC/POS 58mm BYTE BUILDER (32 Karakter per Baris)
  // =========================================================
  function sanitizeAscii(str) {
    return String(str == null ? '' : str)
      .replace(/[—–]/g, '-')
      .replace(/[•·]/g, '*')
      .replace(/[^\x20-\x7E]/g, ' ')
      .trim();
  }

  function fmtRp(num) {
    var n = Math.round(Number(num) || 0);
    return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function padRow(left, right, width) {
    var w = width || 32;
    var l = sanitizeAscii(left);
    var r = sanitizeAscii(right);
    if (l.length + r.length + 1 <= w) {
      return l + ' '.repeat(w - l.length - r.length) + r;
    }
    var maxL = Math.max(4, w - r.length - 1);
    return l.slice(0, maxL) + ' ' + r;
  }

  function wrapLines(text, width) {
    var w = width || 32;
    var clean = sanitizeAscii(text);
    if (!clean) return [];
    var out = [];
    while (clean.length > w) {
      var cut = clean.lastIndexOf(' ', w);
      if (cut <= 0) cut = w;
      out.push(clean.slice(0, cut).trim());
      clean = clean.slice(cut).trim();
    }
    if (clean) out.push(clean);
    return out;
  }

  function buildEscPosReceipt(p) {
    var bytes = [];
    function pushBytes(arr) {
      for (var i = 0; i < arr.length; i++) bytes.push(arr[i]);
    }
    function pushText(str) {
      var s = String(str || '');
      for (var i = 0; i < s.length; i++) {
        var code = s.charCodeAt(i);
        bytes.push(code < 128 ? code : 32);
      }
    }
    function pushLine(str) {
      pushText(str + '\n');
    }

    var INIT = [0x1b, 0x40];
    var ALIGN_LEFT = [0x1b, 0x61, 0x00];
    var ALIGN_CENTER = [0x1b, 0x61, 0x01];
    var BOLD_ON = [0x1b, 0x45, 0x01];
    var BOLD_OFF = [0x1b, 0x45, 0x00];
    var CUT = [0x1d, 0x56, 0x42, 0x00];

    pushBytes(INIT);
    pushBytes(ALIGN_CENTER);
    pushBytes(BOLD_ON);
    pushLine('UGM GAJAH MADU');
    pushBytes(BOLD_OFF);
    pushLine('PUSAT MANGGA SEGAR & GROSIR');
    pushBytes(ALIGN_LEFT);
    pushLine('================================');
    pushLine('No  : ' + sanitizeAscii(p.invoiceNo || '-'));
    pushLine('Tgl : ' + sanitizeAscii(p.createdAt || '-'));
    pushLine('Plg : ' + sanitizeAscii(p.buyerName || '-'));
    pushBytes(BOLD_ON);
    pushLine('Sts : ' + sanitizeAscii(p.statusText || 'LUNAS'));
    pushBytes(BOLD_OFF);
    pushLine('--------------------------------');

    var items = Array.isArray(p.items) ? p.items : [];
    items.forEach(function (it) {
      var qty = Number(it.qty || 1);
      var up = Number(it.unitPrice || 0);
      var sub = qty * up;
      var nameLines = wrapLines((it.name || 'Mangga') + (it.packLabel ? (' (' + it.packLabel + ')') : ''), 32);
      pushBytes(BOLD_ON);
      nameLines.forEach(pushLine);
      pushBytes(BOLD_OFF);
      pushLine(padRow('  ' + qty + ' x ' + fmtRp(up).replace('Rp ', ''), fmtRp(sub).replace('Rp ', '')));
    });

    pushLine('--------------------------------');
    pushLine(padRow('Subtotal (' + (p.totalKg || 0) + ' Kg)', fmtRp(p.subtotalProducts || p.grandTotal || 0).replace('Rp ', '')));
    if (Number(p.wholesaleDisc || 0) > 0) {
      pushLine(padRow('Potongan Grosir', '-' + fmtRp(p.wholesaleDisc).replace('Rp ', '')));
    }
    var shipCost = Number(p.shippingCost || 0);
    var expShort = sanitizeAscii(p.courierShort || (p.isPickupOrCash ? 'Ambil di Mitra' : 'Kurir'));
    pushLine(padRow('Ongkir (' + expShort + ')', shipCost === 0 ? 'GRATIS' : fmtRp(shipCost).replace('Rp ', '')));
    if (Number(p.serviceFee || 0) > 0) {
      pushLine(padRow('Layanan & QC', fmtRp(p.serviceFee).replace('Rp ', '')));
    }
    pushLine('--------------------------------');
    pushBytes(BOLD_ON);
    pushLine(padRow('TOTAL HARGA', fmtRp(p.grandTotal || 0)));
    pushBytes(BOLD_OFF);

    if (p.isPickupOrCash) {
      if (Number(p.cashPaid || 0) > 0) {
        pushLine(padRow('Tunai', fmtRp(p.cashPaid)));
        pushBytes(BOLD_ON);
        pushLine(padRow('Kembalian', fmtRp(p.cashChange || 0)));
        pushBytes(BOLD_OFF);
      } else {
        pushLine(padRow('Metode', 'Tunai (COD Mitra)'));
      }
    } else {
      if (p.paymentChannel) {
        pushLine(padRow('Via', p.paymentChannel));
      }
      if (p.paymentAccountMasked) {
        pushLine(padRow('No. Rek/VA', p.paymentAccountMasked));
      }
    }

    if (!p.isPickupOrCash && p.resi && p.resi !== '-') {
      pushLine(padRow('No. Resi', p.resi));
    }

    pushLine('================================');
    var addrPrefix = p.isPickupOrCash ? 'Ambil : ' : 'Kirim : ';
    var addrText = p.isPickupOrCash
      ? 'Lokasi Mitra - Desa Krasak, Kec. Jatibarang, Indramayu 45273'
      : [p.buyerAddress || '', p.buyerCity || ''].filter(Boolean).join(', ');
    wrapLines(addrPrefix + addrText, 32).forEach(pushLine);
    pushLine('--------------------------------');
    pushBytes(ALIGN_CENTER);
    pushBytes(BOLD_ON);
    pushLine('TERIMA KASIH ATAS KUNJUNGAN');
    pushLine('SELAMAT BELANJA KEMBALI');
    pushLine('GARANSI MUTU MANGGA 100%');
    pushBytes(BOLD_OFF);
    pushLine('\n\n\n');
    pushBytes(CUT);

    return new Uint8Array(bytes);
  }

  // =========================================================
  // 1. WEBUSB TRANSPORT (USB THERMAL PRINTER WIN & LINUX)
  // =========================================================
  async function openUsbDevice(device) {
    await device.open();
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }
    var foundIface = null;
    var foundEp = null;
    var ifaces = device.configuration.interfaces || [];
    for (var i = 0; i < ifaces.length; i++) {
      var iface = ifaces[i];
      var alts = iface.alternates || [];
      for (var j = 0; j < alts.length; j++) {
        var alt = alts[j];
        var eps = alt.endpoints || [];
        for (var k = 0; k < eps.length; k++) {
          if (eps[k].direction === 'out') {
            foundIface = iface.interfaceNumber;
            foundEp = eps[k].endpointNumber;
            break;
          }
        }
        if (foundEp !== null) break;
      }
      if (foundEp !== null) break;
    }
    if (foundEp === null) {
      throw new Error('Endpoint cetak USB tidak ditemukan pada perangkat ini.');
    }
    await device.claimInterface(foundIface);
    usbDevice = device;
    usbInterfaceNum = foundIface;
    usbEndpointOut = foundEp;
    activeTransport = 'usb';
    activeName = (device.productName || device.manufacturerName || 'Printer Thermal USB') + ' (USB)';
    notifyStatus();
    return getStatus();
  }

  async function connectUsb() {
    if (!navigator.usb) {
      throw new Error('Browser ini tidak mendukung WebUSB. Gunakan Chrome, Edge, atau Brave (HTTPS/localhost).');
    }
    var device = await navigator.usb.requestDevice({ filters: [] });
    return openUsbDevice(device);
  }

  // =========================================================
  // 2. WEB BLUETOOTH TRANSPORT (BLE THERMAL PRINTER)
  // =========================================================
  async function connectBluetooth() {
    if (!navigator.bluetooth) {
      throw new Error('Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome, Edge, atau Brave (HTTPS/localhost).');
    }
    var device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_SERVICES
    });
    var server = await device.gatt.connect();
    var writableChar = null;
    for (var i = 0; i < BLE_SERVICES.length; i++) {
      try {
        var service = await server.getPrimaryService(BLE_SERVICES[i]);
        var chars = await service.getCharacteristics();
        for (var j = 0; j < chars.length; j++) {
          if (chars[j].properties && (chars[j].properties.write || chars[j].properties.writeWithoutResponse)) {
            writableChar = chars[j];
            break;
          }
        }
        if (writableChar) break;
      } catch (e) {}
    }
    if (!writableChar) {
      throw new Error('Printer Bluetooth terhubung, tetapi layanan cetak BLE tidak cocok. Coba mode Serial (COM/rfcomm) untuk Bluetooth Classic.');
    }
    btDevice = device;
    btCharacteristic = writableChar;
    activeTransport = 'bluetooth';
    activeName = (device.name || 'Printer Bluetooth') + ' (Bluetooth BLE)';
    device.addEventListener('gattserverdisconnected', function () {
      if (activeTransport === 'bluetooth') {
        activeTransport = null;
        activeName = '';
        btCharacteristic = null;
        notifyStatus();
      }
    });
    notifyStatus();
    return getStatus();
  }

  // =========================================================
  // 3. WEB SERIAL TRANSPORT (BLUETOOTH CLASSIC COM / RFCOMM)
  // =========================================================
  async function openSerialPort(port) {
    if (!port.readable && !port.writable) {
      try {
        await port.open({ baudRate: 9600 });
      } catch (e) {
        await port.open({ baudRate: 115200 });
      }
    }
    serialPort = port;
    activeTransport = 'serial';
    activeName = 'Printer Serial / Bluetooth COM';
    notifyStatus();
    return getStatus();
  }

  async function connectSerial() {
    if (!navigator.serial) {
      throw new Error('Browser ini tidak mendukung Web Serial. Gunakan Chrome, Edge, atau Brave di desktop (Windows/Linux).');
    }
    var port = await navigator.serial.requestPort();
    return openSerialPort(port);
  }

  // =========================================================
  // SEND RAW ESC/POS BYTES TO ACTIVE PRINTER
  // =========================================================
  async function sendBytes(data) {
    if (activeTransport === 'usb' && usbDevice && usbEndpointOut !== null) {
      await usbDevice.transferOut(usbEndpointOut, data);
      return true;
    }
    if (activeTransport === 'bluetooth' && btCharacteristic) {
      var chunkSize = 100;
      for (var i = 0; i < data.length; i += chunkSize) {
        var chunk = data.slice(i, i + chunkSize);
        if (btCharacteristic.properties.writeWithoutResponse) {
          await btCharacteristic.writeValueWithoutResponse(chunk);
        } else {
          await btCharacteristic.writeValue(chunk);
        }
      }
      return true;
    }
    if (activeTransport === 'serial' && serialPort && serialPort.writable) {
      var writer = serialPort.writable.getWriter();
      try {
        await writer.write(data);
      } finally {
        writer.releaseLock();
      }
      return true;
    }
    throw new Error('Belum ada printer USB / Bluetooth / Serial yang terhubung.');
  }

  async function printReceipt(payload) {
    if (!activeTransport) {
      throw new Error('Belum ada printer terhubung.');
    }
    var escpos = buildEscPosReceipt(payload || {});
    await sendBytes(escpos);
    return { ok: true, printer: activeName };
  }

  async function disconnect() {
    try {
      if (usbDevice && usbDevice.opened) {
        await usbDevice.releaseInterface(usbInterfaceNum);
        await usbDevice.close();
      }
    } catch (e) {}
    try {
      if (btDevice && btDevice.gatt && btDevice.gatt.connected) {
        btDevice.gatt.disconnect();
      }
    } catch (e) {}
    try {
      if (serialPort && (serialPort.readable || serialPort.writable)) {
        await serialPort.close();
      }
    } catch (e) {}
    usbDevice = null;
    usbEndpointOut = null;
    btDevice = null;
    btCharacteristic = null;
    serialPort = null;
    activeTransport = null;
    activeName = '';
    notifyStatus();
  }

  // =========================================================
  // AUTO-DETECT SAAT COLOK / CABUT (USB & SERIAL)
  // =========================================================
  async function autoDetectPairedDevices() {
    if (navigator.usb) {
      try {
        var devices = await navigator.usb.getDevices();
        if (devices && devices.length > 0 && !activeTransport) {
          await openUsbDevice(devices[0]);
        }
      } catch (e) {}
      navigator.usb.addEventListener('connect', function (ev) {
        if (ev && ev.device && !activeTransport) {
          openUsbDevice(ev.device).catch(function () {});
        }
      });
      navigator.usb.addEventListener('disconnect', function (ev) {
        if (usbDevice && ev && ev.device === usbDevice) {
          usbDevice = null;
          usbEndpointOut = null;
          activeTransport = null;
          activeName = '';
          notifyStatus();
        }
      });
    }
    if (navigator.serial) {
      try {
        var ports = await navigator.serial.getPorts();
        if (ports && ports.length > 0 && !activeTransport) {
          await openSerialPort(ports[0]);
        }
      } catch (e) {}
      navigator.serial.addEventListener('disconnect', function (ev) {
        if (serialPort && ev && ev.target === serialPort) {
          serialPort = null;
          activeTransport = null;
          activeName = '';
          notifyStatus();
        }
      });
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      autoDetectPairedDevices();
    });
  }

  global.UGMThermalPrinter = {
    getStatus: getStatus,
    onStatusChange: onStatusChange,
    connectUsb: connectUsb,
    connectBluetooth: connectBluetooth,
    connectSerial: connectSerial,
    disconnect: disconnect,
    printReceipt: printReceipt,
    buildEscPosReceipt: buildEscPosReceipt
  };
})(window);
