/**
 * user.js — Dashboard CRUD User / Pelanggan UGM Gajah Madu
 *
 * Fitur CRUD Lengkap:
 * 1. CRUD Pesanan Mangga Saya (Create, Read, Update, Delete)
 * 2. CRUD Buku Alamat Pengiriman (Create, Read, Update, Delete)
 * 3. Update Profil Pelanggan
 */

(function () {
  'use strict';

  var API_BASE = (window.UGM_CONFIG && window.UGM_CONFIG.API_BASE) ? String(window.UGM_CONFIG.API_BASE).replace(/\/+$/, '') : (window.location.port === '5500')
    ? ('http://' + (window.location.hostname || 'localhost') + ':5000/api')
    : '/api';

  function getInitialUserState() {
    return {
      profile: {
        name: '',
        email: '',
        phone: '',
        city: ''
      },
      orders: [],
      addresses: []
    };
  }

  var state = getInitialUserState();
  var currentOrderStatusFilter = 'all';

  function loadState() {
    return state;
  }

  function saveState() {
    // Disimpan langsung ke Database MySQL melalui REST API
  }

  function formatRupiah(num) {
    return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
  }

  function showToast(msg) {
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2.5" style="flex-shrink:0;margin-top:1px;"><polyline points="20 6 9 17 4 12"/></svg>' +
      '<div>' + msg + '</div>';
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3800);
  }

  function renderKPIs() {
    var totalSpent = 0;
    var totalCrates = 0;
    state.orders.forEach(function (o) {
      totalCrates += Number(o.crates || 0);
      totalSpent += Number(o.crates || 0) * Number(o.unitPrice || 275000);
    });

    document.getElementById('kpiUserTotalOrders').textContent = state.orders.length + ' Pesanan';
    document.getElementById('kpiUserTotalCrates').textContent = totalCrates + ' Peti (' + (totalCrates * 10) + ' Kg)';
    document.getElementById('kpiUserTotalSpent').textContent = formatRupiah(totalSpent);
    document.getElementById('kpiUserAddresses').textContent = state.addresses.length + ' Lokasi';
    document.getElementById('kpiUserPoints').textContent = (totalCrates * 65).toLocaleString('id-ID') + ' Poin';

    document.getElementById('navCountOrders').textContent = state.orders.length;
    var navInv = document.getElementById('navCountInvoices');
    if (navInv) navInv.textContent = state.orders.length;
    document.getElementById('navCountAddress').textContent = state.addresses.length;
    document.getElementById('sidebarUserName').textContent = state.profile.name;
    document.getElementById('topUserName').textContent = state.profile.name;
  }

  // ==========================================
  // CRUD 1: PESANAN MANGGA SAYA
  // ==========================================
  function renderOrdersTable() {
    var tbody = document.getElementById('userOrdersTableBody');
    if (!tbody) return;

    var q1 = (document.getElementById('orderSearchInput').value || '').toLowerCase().trim();
    var q2 = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var q = q1 || q2;

    var filtered = state.orders.filter(function (o) {
      var matchStatus = currentOrderStatusFilter === 'all' || o.status === currentOrderStatusFilter;
      var matchQuery = !q ||
        o.id.toLowerCase().indexOf(q) !== -1 ||
        o.variety.toLowerCase().indexOf(q) !== -1 ||
        o.address.toLowerCase().indexOf(q) !== -1;
      return matchStatus && matchQuery;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Belum ada pesanan pada filter ini.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (o) {
      var total = Number(o.totalPrice || (Number(o.crates || 0) * Number(o.unitPrice || 275000)));
      var statusBadge = o.status === 'Selesai'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>Selesai</span>'
        : (o.status === 'Dikirim' ? '<span class="badge badge-blue"><span class="badge-dot"></span>Dikirim</span>' : '<span class="badge badge-yellow">Diproses Gudang</span>');

      var ratingInfo = o.rating
        ? '<div style="margin-top:0.25rem; font-size:0.74rem; color:#d97706; font-weight:800;">' +
            'Rating: ' + o.rating + '/5 Bintang' +
            (o.reviewComment ? '<div style="color:#475569; font-weight:500; font-style:italic;">"' + o.reviewComment + '"</div>' : '') +
          '</div>'
        : '';

      return (
        '<tr>' +
          '<td><span class="ledger-code">' + o.id + '</span></td>' +
          '<td><div class="user-info-main">' + o.variety + '</div><div class="user-info-sub">' + formatRupiah(o.unitPrice) + ' / peti</div>' + ratingInfo + '</td>' +
          '<td><div class="user-info-main">' + o.crates + ' Peti</div><div class="user-info-sub">' + (o.crates * 10) + ' Kg</div></td>' +
          '<td><div class="user-info-main">' + o.address + '</div><div class="user-info-sub">' + o.payment + '</div></td>' +
          '<td><span class="amount-positive">' + formatRupiah(total) + '</span></td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div class="row-actions" style="flex-wrap:wrap;gap:4px;">' +
              '<button class="btn btn-outline btn-xs" data-action="invoice-order" data-id="' + o.id + '" style="border-color:#16a34a;color:#15803d;font-weight:700;">Invoice</button>' +
              '<button class="btn btn-outline btn-xs" data-action="track-order" data-id="' + o.id + '" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;">Lacak Paket</button>' +
              '<button class="btn btn-primary btn-xs" data-action="rate-order" data-id="' + o.id + '" title="Beri Rating 1-5 Bintang & Ulasan">Rating</button>' +
              '<button class="btn btn-outline btn-xs" data-action="edit-order" data-id="' + o.id + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-order" data-id="' + o.id + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function updateOrderCalcPreview() {
    var sel = document.getElementById('uOrderVariety');
    var cratesEl = document.getElementById('uOrderCrates');
    if (!sel || !cratesEl) return;
    var opt = sel.options[sel.selectedIndex];
    var price = Number(opt ? opt.getAttribute('data-price') : 320000);
    var crates = Math.max(1, Number(cratesEl.value || 1));

    document.getElementById('uOrderWeightPreview').textContent = crates + ' Peti (' + (crates * 10) + ' Kg)';
    document.getElementById('uOrderTotalPreview').textContent = formatRupiah(crates * price);
  }

  function openUserOrderModal(editId) {
    var modal = document.getElementById('userOrderModal');
    var form = document.getElementById('userOrderForm');
    form.reset();

    if (editId) {
      var o = state.orders.find(function (item) { return item.id === editId; });
      if (!o) return;
      document.getElementById('userOrderModalTitle').textContent = 'Edit Pesanan (' + o.id + ')';
      document.getElementById('uOrderIdInput').value = o.id;
      document.getElementById('uOrderVariety').value = o.variety;
      document.getElementById('uOrderCrates').value = o.crates;
      document.getElementById('uOrderPayment').value = o.payment;
      document.getElementById('uOrderAddress').value = o.address;
      document.getElementById('uOrderStatus').value = o.status;
    } else {
      document.getElementById('userOrderModalTitle').textContent = 'Buat Pesanan Mangga Baru (Create)';
      document.getElementById('uOrderIdInput').value = '';
      var primaryAddr = state.addresses.find(function (a) { return a.isPrimary; }) || state.addresses[0];
      if (primaryAddr) {
        document.getElementById('uOrderAddress').value = primaryAddr.fullAddress;
      }
    }

    updateOrderCalcPreview();
    modal.classList.add('is-open');
  }

  function deleteUserOrder(id) {
    var ord = state.orders.find(function (o) { return String(o.id) === String(id); });
    if (!ord) return;
    if (!confirm('Batalkan / hapus pesanan ' + ord.id + ' dari database?')) return;
    fetch(API_BASE + '/orders/' + encodeURIComponent(ord.dbId || ord.id), {
      method: 'DELETE',
      credentials: 'include'
    })
      .then(function (r) { return r.json(); })
      .then(function () {
        syncOrdersFromDatabase();
        showToast('Pesanan <strong>' + ord.id + '</strong> berhasil dihapus dari database.');
      })
      .catch(function () { showToast('Gagal menghapus pesanan.'); });
  }

  // ==========================================
  // CRUD 2: BUKU ALAMAT PENGIRIMAN
  // ==========================================
  function renderAddressTable() {
    var tbody = document.getElementById('userAddressTableBody');
    if (!tbody) return;

    if (!state.addresses.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Belum ada alamat tersimpan.</td></tr>';
      return;
    }

    tbody.innerHTML = state.addresses.map(function (a) {
      var prioBadge = a.isPrimary
        ? '<span class="badge badge-green">Alamat Utama</span>'
        : '<span class="badge badge-gray">Cadangan</span>';

      return (
        '<tr>' +
          '<td><strong>' + a.label + '</strong></td>' +
          '<td><div class="user-info-main">' + a.receiver + '</div><div class="user-info-sub">' + a.phone + '</div></td>' +
          '<td>' + a.fullAddress + '</td>' +
          '<td>' + prioBadge + '</td>' +
          '<td>' +
            '<div class="row-actions">' +
              '<button class="btn btn-outline btn-xs" data-action="edit-addr" data-id="' + a.id + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-addr" data-id="' + a.id + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function openAddressModal(editId) {
    var modal = document.getElementById('userAddressModal');
    var form = document.getElementById('userAddressForm');
    form.reset();

    if (editId) {
      var addr = state.addresses.find(function (a) { return a.id === editId; });
      if (!addr) return;
      document.getElementById('userAddressModalTitle').textContent = 'Edit Alamat (' + addr.label + ')';
      document.getElementById('uAddrIdInput').value = addr.id;
      document.getElementById('uAddrLabel').value = addr.label;
      document.getElementById('uAddrReceiver').value = addr.receiver;
      document.getElementById('uAddrPhone').value = addr.phone;
      document.getElementById('uAddrPrimary').value = addr.isPrimary ? 'true' : 'false';
      document.getElementById('uAddrFull').value = addr.fullAddress;
    } else {
      document.getElementById('userAddressModalTitle').textContent = 'Tambah Alamat Pengiriman Baru (Create)';
      document.getElementById('uAddrIdInput').value = '';
    }

    modal.classList.add('is-open');
  }

  function deleteAddress(id) {
    var addr = state.addresses.find(function (a) { return String(a.id) === String(id); });
    if (!addr) return;
    if (!confirm('Hapus alamat "' + addr.label + '" dari database?')) return;
    fetch(API_BASE + '/alamat/' + addr.dbId, { method: 'DELETE', credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function () {
        loadUserAddressesFromDatabase();
        showToast('Alamat <strong>' + addr.label + '</strong> berhasil dihapus.');
      })
      .catch(function () { showToast('Gagal menghapus alamat.'); });
  }

  // ==========================================
  // CRUD 3: PROFIL PELANGGAN
  // ==========================================
  var currentTrackedOrderId = '';
  var switchUserViewRef = null;

  function escapeHtmlUser(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getOrderExpeditionMeta(o) {
    var payText = String(o.payment || '');
    var resi = o.resi || '';
    if (!resi && payText.indexOf('Resi:') !== -1) {
      resi = payText.split('Resi:')[1].trim();
    }
    if (!resi) {
      resi = 'WYB-UGM-' + String(o.id || '9012').replace(/[^A-Z0-9]/gi, '').slice(-6);
    }
    var courier = o.courier || 'JNE Express Cold-Chain (REG)';
    var dateStr = o.createdAt || '28 Nov 2026, 09:15 WIB';
    var shipCost = Number(o.shippingCost != null ? o.shippingCost : 25000);
    var totalProd = Number(o.totalPrice || (Number(o.crates || 1) * Number(o.unitPrice || 275000)));
    var grandTotal = Number(o.grandTotal || (totalProd + shipCost));
    return {
      resi: resi,
      courier: courier,
      dateStr: dateStr,
      shipCost: shipCost,
      totalProd: totalProd,
      grandTotal: grandTotal
    };
  }

  // ==========================================
  // FITUR BARU 1: RIWAYAT TRANSAKSI & INVOICE USER
  // ==========================================
  function renderInvoiceHistoryTable() {
    var tbody = document.getElementById('userInvoiceHistoryBody');
    if (!tbody) return;

    if (!state.orders.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Belum ada riwayat transaksi &amp; invoice.</td></tr>';
      return;
    }

    tbody.innerHTML = state.orders.map(function (o) {
      var meta = getOrderExpeditionMeta(o);
      var statusBadge = o.status === 'Selesai'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>LUNAS • SELESAI</span>'
        : (o.status === 'Dikirim'
          ? '<span class="badge badge-blue"><span class="badge-dot"></span>LUNAS • DIKIRIM</span>'
          : '<span class="badge badge-green"><span class="badge-dot"></span>LUNAS • DIPROSES</span>');

      return (
        '<tr>' +
          '<td>' +
            '<span class="ledger-code">' + escapeHtmlUser(o.id) + '</span>' +
            '<div class="user-info-sub" style="margin-top:3px;">' + escapeHtmlUser(meta.dateStr) + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + escapeHtmlUser(o.variety) + '</div>' +
            '<div class="user-info-sub"><strong>' + o.crates + ' Peti</strong> (' + (o.crates * 10) + ' Kg) × ' + formatRupiah(o.unitPrice) + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + escapeHtmlUser(String(o.payment || 'Midtrans Snap').split('•')[0].trim()) + '</div>' +
            '<div class="user-info-sub" style="color:#16a34a;font-weight:700;">Verifikasi Otomatis</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + escapeHtmlUser(meta.courier) + '</div>' +
            '<div class="user-info-sub">Resi: <strong>' + escapeHtmlUser(meta.resi) + '</strong></div>' +
          '</td>' +
          '<td><span class="amount-positive" style="font-size:0.92rem;">' + formatRupiah(meta.totalProd) + '</span></td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div class="row-actions" style="flex-wrap:wrap;gap:5px;">' +
              '<button type="button" class="btn btn-primary btn-xs" data-action="invoice-order" data-id="' + escapeHtmlUser(o.id) + '">Lihat Invoice</button>' +
              '<button type="button" class="btn btn-outline btn-xs" data-action="thermal-order" data-id="' + escapeHtmlUser(o.id) + '">Cetak Struk</button>' +
              '<button type="button" class="btn btn-outline btn-xs" data-action="track-order" data-id="' + escapeHtmlUser(o.id) + '" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;">Perjalanan Paket</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function openUserInvoiceModal(orderId) {
    var o = state.orders.find(function (item) { return item.id === orderId; }) || state.orders[0];
    if (!o) return;
    var meta = getOrderExpeditionMeta(o);

    var modal = document.getElementById('userInvoiceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'userInvoiceModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
    }

    modal.innerHTML =
      '<div class="modal-card" style="max-width:620px;width:100%;border-radius:20px;background:#ffffff;border:1px solid #e2e8f0;box-shadow:0 24px 48px rgba(15,23,42,0.16);overflow:hidden;padding:0;">' +
        '<div style="padding:18px 24px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
            '<img src="../halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="height:44px;width:auto;object-fit:contain;" />' +
            '<div>' +
              '<h3 style="margin:0;font-size:1.05rem;font-weight:800;color:#0f172a;">INVOICE PEMBELIAN RESMI</h3>' +
              '<p style="margin:2px 0 0;font-size:0.78rem;color:#64748b;">UGM Gajah Madu Indonesia • #' + escapeHtmlUser(o.id) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" id="closeUserInvoiceModalBtn" style="background:transparent;border:none;color:#64748b;cursor:pointer;padding:6px;font-size:1.1rem;">✕</button>' +
        '</div>' +

        '<div style="padding:22px 24px;" id="userInvoicePrintableArea">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;font-size:0.83rem;">' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Detail Transaksi</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">No. Invoice: ' + escapeHtmlUser(o.id) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">Tanggal: ' + escapeHtmlUser(meta.dateStr) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">Metode: ' + escapeHtmlUser(String(o.payment || 'Midtrans Snap').split('•')[0].trim()) + '</div>' +
              '<div style="color:#15803d;font-weight:800;margin-top:3px;">Status Bayar: LUNAS</div>' +
            '</div>' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Pembeli &amp; Pengiriman Online</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">' + escapeHtmlUser(state.profile.name) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">' + escapeHtmlUser(state.profile.phone) + ' • ' + escapeHtmlUser(state.profile.email) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">Tujuan: ' + escapeHtmlUser(o.address) + '</div>' +
              '<div style="color:#1d4ed8;font-weight:700;margin-top:2px;">Resi (' + escapeHtmlUser(meta.courier) + '): ' + escapeHtmlUser(meta.resi) + '</div>' +
            '</div>' +
          '</div>' +

          '<table style="width:100%;border-collapse:collapse;font-size:0.84rem;margin-bottom:18px;">' +
            '<thead>' +
              '<tr style="background:#f0fdf4;color:#14532d;border-bottom:2px solid #bbf7d0;">' +
                '<th style="text-align:left;padding:10px;">Varietas Mangga</th>' +
                '<th style="text-align:center;padding:10px;">Jumlah Peti &amp; Berat</th>' +
                '<th style="text-align:right;padding:10px;">Harga / Peti</th>' +
                '<th style="text-align:right;padding:10px;">Subtotal</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              '<tr style="border-bottom:1px solid #e2e8f0;">' +
                '<td style="padding:12px 10px;font-weight:700;color:#0f172a;">' + escapeHtmlUser(o.variety) + '</td>' +
                '<td style="padding:12px 10px;text-align:center;">' + o.crates + ' Peti (' + (o.crates * 10) + ' Kg)</td>' +
                '<td style="padding:12px 10px;text-align:right;">' + formatRupiah(o.unitPrice) + '</td>' +
                '<td style="padding:12px 10px;text-align:right;font-weight:700;">' + formatRupiah(meta.totalProd) + '</td>' +
              '</tr>' +
            '</tbody>' +
          '</table>' +

          '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">' +
            '<div style="display:flex;justify-content:space-between;color:#334155;">' +
              '<span>Subtotal Produk Mangga Segar</span>' +
              '<strong>' + formatRupiah(meta.totalProd) + '</strong>' +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;color:#334155;">' +
              '<span>Estimasi Ongkos Kirim (' + escapeHtmlUser(meta.courier) + ')</span>' +
              '<strong>' + formatRupiah(meta.shipCost) + '</strong>' +
            '</div>' +
            '<div style="border-top:1.5px dashed #cbd5e1;padding-top:10px;margin-top:2px;display:flex;justify-content:space-between;font-size:1.02rem;color:#15803d;font-weight:800;">' +
              '<span>TOTAL PEMBAYARAN (LUNAS)</span>' +
              '<span>' + formatRupiah(meta.totalProd) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="padding:14px 24px;border-top:1px solid #f1f5f9;display:flex;justify-content:flex-end;gap:10px;background:#ffffff;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnCloseUserInv">Tutup</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnTrackFromUserInv" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;">Lacak Perjalanan Paket</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnPrintUserInvPdf">Cetak Invoice (PDF)</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnPrintUserInvThermal">Cetak Struk Thermal (POS58)</button>' +
        '</div>' +
      '</div>';

    var closeFn = function () { modal.classList.remove('is-open'); };
    document.getElementById('closeUserInvoiceModalBtn').onclick = closeFn;
    document.getElementById('btnCloseUserInv').onclick = closeFn;
    modal.onclick = function (ev) { if (ev.target === modal) closeFn(); };
    document.getElementById('btnPrintUserInvPdf').onclick = function () { window.print(); };
    document.getElementById('btnPrintUserInvThermal').onclick = function () { printUserOrderThermal(o.id); };
    document.getElementById('btnTrackFromUserInv').onclick = function () {
      closeFn();
      jumpToUserPackageJourney(o.id);
    };

    modal.classList.add('is-open');
  }

  function printUserOrderThermal(orderId) {
    var o = state.orders.find(function (item) { return item.id === orderId; }) || state.orders[0];
    if (!o) return;
    var meta = getOrderExpeditionMeta(o);

    var payload = {
      invoiceNo: o.id,
      createdAt: meta.dateStr,
      orderId: o.id,
      buyerName: state.profile.name,
      buyerAddress: o.address,
      buyerCity: state.profile.city,
      statusText: 'LUNAS',
      resi: meta.resi,
      items: [{
        name: o.variety,
        packLabel: '10 Kg/Peti',
        qty: o.crates,
        unitPrice: o.unitPrice
      }],
      totalKg: o.crates * 10,
      subtotalProducts: meta.totalProd,
      wholesaleDisc: 0,
      shippingCost: 0,
      serviceFee: 0,
      grandTotal: meta.totalProd
    };

    showToast('Mengirim struk <strong>' + escapeHtmlUser(o.id) + '</strong> ke Printer Thermal POS58...');
    fetch(API_BASE + '/printers/print-thermal', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) {
          showToast('Struk <strong>' + escapeHtmlUser(o.id) + '</strong> berhasil dicetak ke ' + (res.printer || 'POS58 Printer') + '!');
        } else {
          openUserInvoiceModal(o.id);
        }
      })
      .catch(function () {
        openUserInvoiceModal(o.id);
      });
  }

  // ==========================================
  // FITUR BARU 2: HALAMAN PERJALANAN PAKET ONLINE
  // ==========================================
  function renderPackageJourney(selectedId) {
    var selectEl = document.getElementById('userTrackOrderSelect');
    var container = document.getElementById('userPackageJourneyContainer');
    if (!container) return;

    if (!state.orders.length) {
      if (selectEl) selectEl.innerHTML = '<option value="">Belum ada pesanan online</option>';
      container.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--text-muted);">Belum ada paket pengiriman online yang aktif.</div>';
      return;
    }

    if (selectedId) {
      currentTrackedOrderId = selectedId;
    }
    var ord = state.orders.find(function (o) { return o.id === currentTrackedOrderId; }) || state.orders[0];
    currentTrackedOrderId = ord.id;

    if (selectEl) {
      selectEl.innerHTML = state.orders.map(function (o) {
        var m = getOrderExpeditionMeta(o);
        return '<option value="' + escapeHtmlUser(o.id) + '"' + (o.id === ord.id ? ' selected' : '') + '>' +
          escapeHtmlUser(o.id) + ' — ' + escapeHtmlUser(o.variety) + ' (Resi: ' + escapeHtmlUser(m.resi) + ')' +
        '</option>';
      }).join('');
    }

    var meta = getOrderExpeditionMeta(ord);
    var stage = ord.status === 'Selesai' ? 5 : (ord.status === 'Dikirim' ? 4 : (ord.trackStage || 2));

    var steps = [
      {
        num: 1,
        title: 'Pesanan & Pembayaran Terverifikasi',
        time: 'Hari H • 08:15 WIB',
        loc: 'Sistem Checkout Online UGM Gajah Madu',
        desc: 'Pembayaran untuk Invoice ' + ord.id + ' telah diterima (LUNAS). Pesanan diteruskan ke Gudang Cold-Storage.'
      },
      {
        num: 2,
        title: 'Sortir Grade A & Packing Cold-Chain',
        time: 'Hari H • 10:30 WIB',
        loc: 'Gudang Utama UGM Gajah Madu (Cirebon / Indramayu)',
        desc: 'Peti mangga ' + ord.variety + ' (' + ord.crates + ' Peti / ' + (ord.crates * 10) + ' Kg) telah lolos QC Brix & dikemas dengan pelindung suhu.'
      },
      {
        num: 3,
        title: 'Diserahkan ke Kurir Ekspedisi (Manifested)',
        time: 'Hari H • 14:20 WIB',
        loc: 'Sorting Hub ' + meta.courier + ' Cabang Pengirim',
        desc: 'Paket telah di-pickup oleh kurir dengan Nomor Resi ' + meta.resi + ' menuju hub distribusi.'
      },
      {
        num: 4,
        title: 'Dalam Perjalanan / Transit Kota Tujuan',
        time: 'H+1 • 06:45 WIB',
        loc: 'Hub Distribusi Kota Tujuan (' + (state.profile.city || 'Yogyakarta / Jakarta') + ')',
        desc: 'Paket tiba di hub kota tujuan dan sedang dibawa kurir pengantar menuju alamat ' + ord.address + '.'
      },
      {
        num: 5,
        title: 'Paket Tiba & Diterima Pembeli',
        time: ord.status === 'Selesai' ? 'Selesai Diterima • Tepat Waktu' : 'Estimasi Tiba 1–2 Hari Kerja',
        loc: ord.address,
        desc: ord.status === 'Selesai'
          ? 'Paket mangga segar telah diterima dengan baik oleh ' + state.profile.name + '.'
          : 'Pastikan ada penerima saat kurir tiba di lokasi.'
      }
    ];

    var stepperHtml = steps.map(function (st) {
      var done = stage >= st.num;
      var active = stage === st.num;
      var circleBg = done ? '#16a34a' : '#e2e8f0';
      var circleColor = done ? '#ffffff' : '#64748b';
      var borderStyle = active ? '2px solid #16a34a' : '1px solid #e2e8f0';
      var cardBg = active ? '#f0fdf4' : (done ? '#ffffff' : '#f8fafc');

      return (
        '<div style="display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border-radius:14px;border:' + borderStyle + ';background:' + cardBg + ';">' +
          '<div style="width:32px;height:32px;border-radius:50%;background:' + circleBg + ';color:' + circleColor + ';display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.85rem;flex-shrink:0;">' +
            (done ? '✓' : st.num) +
          '</div>' +
          '<div style="flex:1;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">' +
              '<div style="font-weight:800;font-size:0.9rem;color:#0f172a;">' + escapeHtmlUser(st.title) + '</div>' +
              '<span style="font-size:0.75rem;font-weight:700;padding:3px 9px;border-radius:99px;background:' + (done ? '#dcfce7' : '#e2e8f0') + ';color:' + (done ? '#15803d' : '#64748b') + ';">' + escapeHtmlUser(st.time) + '</span>' +
            '</div>' +
            '<div style="font-size:0.78rem;font-weight:700;color:#1d4ed8;margin-top:3px;"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>' + escapeHtmlUser(st.loc) + '</div>' +
            '<div style="font-size:0.82rem;color:#475569;margin-top:4px;line-height:1.45;">' + escapeHtmlUser(st.desc) + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:18px;">' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">Nomor Resi &amp; Kurir</div>' +
          '<div style="font-size:1.05rem;font-weight:800;color:#1d4ed8;margin-top:4px;">' + escapeHtmlUser(meta.resi) + '</div>' +
          '<div style="font-size:0.78rem;color:#334155;margin-top:2px;">' + escapeHtmlUser(meta.courier) + '</div>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">No. Invoice &amp; Produk</div>' +
          '<div style="font-size:0.98rem;font-weight:800;color:#0f172a;margin-top:4px;">' + escapeHtmlUser(ord.id) + '</div>' +
          '<div style="font-size:0.78rem;color:#334155;margin-top:2px;">' + escapeHtmlUser(ord.variety) + ' (' + ord.crates + ' Peti)</div>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">Alamat Tujuan Pengiriman</div>' +
          '<div style="font-size:0.86rem;font-weight:700;color:#0f172a;margin-top:4px;">' + escapeHtmlUser(state.profile.name) + '</div>' +
          '<div style="font-size:0.77rem;color:#475569;margin-top:2px;">' + escapeHtmlUser(ord.address) + '</div>' +
        '</div>' +
        '<div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;">' +
          '<div>' +
            '<div style="font-size:0.73rem;font-weight:700;color:#15803d;text-transform:uppercase;">Status Paket Saat Ini</div>' +
            '<div style="font-size:1rem;font-weight:800;color:#16a34a;margin-top:4px;">' + (stage === 5 ? 'PAKET DITERIMA (SELESAI)' : (stage >= 3 ? 'DALAM PERJALANAN KURIR' : 'DIPROSES GUDANG COLD-CHAIN')) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-xs" data-action="invoice-order" data-id="' + escapeHtmlUser(ord.id) + '">Lihat Invoice</button>' +
            (stage < 5
              ? '<button type="button" class="btn btn-outline btn-xs" data-action="advance-track" data-id="' + escapeHtmlUser(ord.id) + '" style="background:#fff;">Majukan Status Kurir &rarr;</button>'
              : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        stepperHtml +
      '</div>';
  }

  function jumpToUserPackageJourney(orderId) {
    currentTrackedOrderId = orderId;
    renderPackageJourney(orderId);
    if (typeof switchUserViewRef === 'function') {
      switchUserViewRef('lacak');
    }
  }

  function renderProfileForm() {
    document.getElementById('uProfName').value = state.profile.name || '';
    document.getElementById('uProfEmail').value = state.profile.email || '';
    document.getElementById('uProfPhone').value = state.profile.phone || '';
    document.getElementById('uProfCity').value = state.profile.city || '';
  }

  function renderAll() {
    renderKPIs();
    renderOrdersTable();
    renderInvoiceHistoryTable();
    renderPackageJourney(currentTrackedOrderId);
    renderAddressTable();
    renderProfileForm();
  }

  function initEvents() {
    var navBtns = document.querySelectorAll('.nav-item-btn[data-view]');
    var sections = document.querySelectorAll('.view-section');
    var viewTitles = {
      all: 'Dashboard',
      pesanan: 'Pesanan',
      invoice: 'Transaksi & Invoice',
      lacak: 'Perjalanan Paket Online',
      alamat: 'Alamat',
      profil: 'Profil'
    };
    function switchUserView(view) {
      navBtns.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === view); });
      document.querySelectorAll('.overview-only').forEach(function (el) {
        if (el.classList.contains('automation-banner')) {
          el.style.display = 'none';
        } else {
          el.style.display = view === 'all' ? '' : 'none';
        }
      });
      sections.forEach(function (sec) {
        var secName = sec.getAttribute('data-section');
        if (view === 'all') {
          sec.style.display = (secName === 'invoice' || secName === 'lacak') ? '' : 'none';
        } else {
          sec.style.display = (secName === view) ? '' : 'none';
        }
      });
      var titleEl = document.getElementById('topbarViewTitle');
      if (titleEl && viewTitles[view]) {
        titleEl.textContent = viewTitles[view];
      }
      var bcEl = document.getElementById('softBreadcrumbCurrent');
      if (bcEl && viewTitles[view]) {
        bcEl.textContent = viewTitles[view];
      }
      document.getElementById('userSidebar').classList.remove('is-open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    switchUserViewRef = switchUserView;
    var urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('lacak')) {
      switchUserView('lacak');
    } else {
      switchUserView('all');
    }
    navBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchUserView(btn.getAttribute('data-view'));
      });
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', function () {
      document.getElementById('userSidebar').classList.add('is-open');
    });
    document.getElementById('sidebarCloseBtn').addEventListener('click', function () {
      document.getElementById('userSidebar').classList.remove('is-open');
    });

    // Open Order Modal
    ['openNewUserOrderBtn', 'btnCreateOrderTable'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        openUserOrderModal(null);
      });
    });
    ['closeUserOrderModalBtn', 'cancelUserOrderModalBtn'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        document.getElementById('userOrderModal').classList.remove('is-open');
      });
    });

    document.getElementById('uOrderVariety').addEventListener('change', updateOrderCalcPreview);
    document.getElementById('uOrderCrates').addEventListener('input', updateOrderCalcPreview);

    function showUserOrderLimitModal(attemptedKg) {
      var m = document.getElementById('userLimitMitraModal');
      if (!m) {
        m = document.createElement('div');
        m.id = 'userLimitMitraModal';
        m.style.cssText = 'position:fixed; inset:0; z-index:99999; background:rgba(15,23,42,0.65); backdrop-filter:blur(4px); display:flex; align-items:center; justify-content:center; padding:1rem;';
        m.innerHTML =
          '<div style="background:#ffffff; width:100%; max-width:440px; border-radius:1rem; overflow:hidden; box-shadow:0 25px 50px -12px rgba(0,0,0,0.28); border:1px solid #fde68a;">' +
            '<div style="background:linear-gradient(135deg,#b45309,#d97706); color:#ffffff; padding:1rem 1.25rem; display:flex; align-items:center; justify-content:space-between;">' +
              '<strong style="font-size:0.95rem;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>Melebihi Batas Pesanan User (Maks. 19 Kg)</strong>' +
              '<button type="button" id="closeUserLimitModalBtn" style="background:none; border:none; color:#ffffff; font-size:1.4rem; cursor:pointer; line-height:1;">&times;</button>' +
            '</div>' +
            '<div style="padding:1.25rem;">' +
              '<p id="userLimitModalText" style="font-size:0.87rem; color:#334155; line-height:1.6; margin:0 0 1rem;"></p>' +
              '<div style="display:flex; flex-direction:column; gap:0.55rem;">' +
                '<a href="../halaman-utama/auth/register.html" class="btn btn-primary" style="width:100%; text-align:center; justify-content:center; padding:0.7rem 1rem; font-weight:700;">Daftar Jadi Mitra Grosir UGM &rarr;</a>' +
                '<button type="button" id="okUserLimitModalBtn" class="btn btn-outline" style="width:100%; padding:0.6rem 1rem; font-weight:600;">Mengerti, Kembali</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(m);
        var closeFn = function () { m.style.display = 'none'; };
        document.getElementById('closeUserLimitModalBtn').addEventListener('click', closeFn);
        document.getElementById('okUserLimitModalBtn').addEventListener('click', closeFn);
        m.addEventListener('click', function (ev) { if (ev.target === m) closeFn(); });
      }
      var txt = document.getElementById('userLimitModalText');
      if (txt) {
        txt.innerHTML =
          'Pesanan Anda mencapai <strong>' + attemptedKg + ' Kg</strong>, melebihi batas maksimal <strong>19 Kg</strong> untuk Pelanggan Umum (User).<br/><br/>' +
          'Untuk memesan <strong>20 Kg atau lebih</strong> dengan harga grosir, silakan daftar menjadi <strong>Mitra Grosir UGM Gajah Madu</strong>!';
      }
      m.style.display = 'flex';
    }

    // Submit User Order (Create / Update ke MySQL /api/orders/sync)
    document.getElementById('userOrderForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('uOrderIdInput').value;
      var sel = document.getElementById('uOrderVariety');
      var opt = sel.options[sel.selectedIndex];
      var unitPrice = Number(opt ? opt.getAttribute('data-price') : 0);
      var produkId = Number(opt ? opt.getAttribute('data-produk-id') : 0);
      var crates = Math.max(1, Number(document.getElementById('uOrderCrates').value || 1));
      var totalKg = crates * 10;
      if (totalKg > 19) {
        showUserOrderLimitModal(totalKg);
        return;
      }
      var invNo = editId || ('INV-USR-' + Date.now().toString().slice(-6));

      fetch(API_BASE + '/orders/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_invoice: invNo,
          produk_id: produkId,
          varietas: sel.value,
          jumlah_peti: crates,
          jumlah_kg: crates * 10,
          unit_price: unitPrice,
          total_harga: crates * unitPrice,
          alamat_tujuan: document.getElementById('uOrderAddress').value.trim(),
          metode_bayar: document.getElementById('uOrderPayment').value,
          status_pesanan: document.getElementById('uOrderStatus').value,
          email: state.profile.email,
          no_wa: state.profile.phone,
          role: 'user'
        })
      })
        .then(function (r) { return r.json(); })
        .then(function () {
          document.getElementById('userOrderModal').classList.remove('is-open');
          syncOrdersFromDatabase();
          showToast(editId ? ('Pesanan <strong>' + invNo + '</strong> berhasil diperbarui!') : ('Pesanan baru <strong>' + invNo + '</strong> berhasil dibuat &amp; masuk ke Database!'));
        })
        .catch(function () { showToast('Gagal menyimpan pesanan ke server.'); });
    });

    // Open Address Modal
    document.getElementById('openAddAddressBtn').addEventListener('click', function () {
      openAddressModal(null);
    });
    ['closeAddressModalBtn', 'cancelAddressModalBtn'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        document.getElementById('userAddressModal').classList.remove('is-open');
      });
    });

    // Submit Address (Create / Update ke MySQL /api/alamat)
    document.getElementById('userAddressForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('uAddrIdInput').value;
      var existing = editId ? state.addresses.find(function (a) { return String(a.id) === String(editId); }) : null;
      var payload = {
        label: document.getElementById('uAddrLabel').value.trim(),
        nama_penerima: document.getElementById('uAddrReceiver').value.trim(),
        no_hp: document.getElementById('uAddrPhone').value.trim(),
        alamat_lengkap: document.getElementById('uAddrFull').value.trim(),
        kota: state.profile.city || '',
        utama: document.getElementById('uAddrPrimary').value === 'true' ? 1 : 0
      };

      var url = (existing && existing.dbId) ? (API_BASE + '/alamat/' + existing.dbId) : (API_BASE + '/alamat');
      var method = (existing && existing.dbId) ? 'PUT' : 'POST';
      fetch(url, {
        method: method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Gagal'); return d; }); })
        .then(function () {
          document.getElementById('userAddressModal').classList.remove('is-open');
          loadUserAddressesFromDatabase();
          showToast(existing ? 'Alamat berhasil diperbarui!' : 'Alamat baru berhasil disimpan ke database!');
        })
        .catch(function (err) { showToast('Gagal menyimpan alamat: ' + (err.message || 'Pastikan Anda sudah login.')); });
    });

    var trackSel = document.getElementById('userTrackOrderSelect');
    if (trackSel) {
      trackSel.addEventListener('change', function () {
        renderPackageJourney(trackSel.value);
      });
    }
    var btnRefInv = document.getElementById('btnRefreshUserInvoices');
    if (btnRefInv) {
      btnRefInv.addEventListener('click', function () {
        syncOrdersFromDatabase();
        renderAll();
        showToast('Riwayat transaksi &amp; invoice berhasil diperbarui.');
      });
    }

    // Delegated Actions
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');

      if (action === 'invoice-order') openUserInvoiceModal(id);
      if (action === 'thermal-order') printUserOrderThermal(id);
      if (action === 'track-order') jumpToUserPackageJourney(id);
      if (action === 'advance-track') {
        var ord = state.orders.find(function (o) { return o.id === id; });
        if (ord && ord.dbId) {
          fetch(API_BASE + '/orders/complete', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pesanan_id: ord.dbId })
          }).then(function () {
            syncOrdersFromDatabase();
            showToast('Pesanan <strong>' + escapeHtmlUser(ord.id) + '</strong> ditandai Selesai diterima!');
          }).catch(function () {});
        }
      }
      if (action === 'rate-order') openRateOrderModal(id);
      if (action === 'edit-order') openUserOrderModal(id);
      if (action === 'delete-order') deleteUserOrder(id);
      if (action === 'edit-addr') openAddressModal(id);
      if (action === 'delete-addr') deleteAddress(id);
    });

    // Filters
    document.querySelectorAll('#orderStatusFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#orderStatusFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentOrderStatusFilter = pill.getAttribute('data-ostatus');
        renderOrdersTable();
      });
    });

    ['globalSearchInput', 'orderSearchInput'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', renderOrdersTable);
    });

    // Profile Update -> PUT /api/profile
    document.getElementById('userProfileForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var profPayload = {
        nama: document.getElementById('uProfName').value.trim(),
        email: document.getElementById('uProfEmail').value.trim(),
        no_hp: document.getElementById('uProfPhone').value.trim(),
        kota: document.getElementById('uProfCity').value.trim()
      };
      fetch(API_BASE + '/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profPayload)
      })
        .then(function (r) { return r.json(); })
        .then(function () {
          state.profile = {
            name: profPayload.nama,
            email: profPayload.email,
            phone: profPayload.no_hp,
            city: profPayload.kota
          };
          renderKPIs();
          showToast('Profil pelanggan <strong>' + state.profile.name + '</strong> berhasil disimpan ke database!');
        })
        .catch(function () { showToast('Gagal menyimpan profil pelanggan.'); });
    });
  }

  function openRateOrderModal(orderId) {
    var o = state.orders.find(function (item) { return item.id === orderId; });
    if (!o) return;

    var infoIconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="#cbd5e1" stroke="#ffffff" stroke-width="2" style="vertical-align:-2px;margin-left:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    var starBoxSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

    var modal = document.getElementById('userRatingModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'userRatingModal';
      modal.className = 'modal-backdrop';
      modal.innerHTML =
        '<div class="modal-card" style="max-width:430px; width:100%; border-radius:20px; background:#ffffff; border:1px solid #f1f5f9; box-shadow:0 24px 48px rgba(15,23,42,0.14); overflow:hidden; padding:0;">' +
          /* Header */
          '<div style="padding:20px 24px; border-bottom:1px solid #f1f5f9; display:flex; align-items:center; gap:14px;">' +
            '<div style="width:44px; height:44px; border-radius:50%; border:1.5px solid #e2e8f0; display:flex; align-items:center; justify-content:center; flex-shrink:0; color:#475569; background:#ffffff;">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
            '</div>' +
            '<div style="flex:1;">' +
              '<h3 style="margin:0; font-size:1.05rem; font-weight:700; color:#0f172a; letter-spacing:-0.01em;">Beri Rating Produk</h3>' +
              '<p style="margin:2px 0 0; font-size:0.82rem; color:#64748b;">Berikan penilaian dan ulasan untuk produk ini.</p>' +
            '</div>' +
            '<button type="button" id="closeUserRatingModal" aria-label="Tutup" style="background:transparent; border:none; color:#64748b; cursor:pointer; padding:4px; display:flex; align-items:center; justify-content:center; border-radius:8px;">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
            '</button>' +
          '</div>' +

          /* Form Body */
          '<form id="userRatingForm">' +
            '<input type="hidden" id="uRateOrderCode" />' +
            '<input type="hidden" id="uRateStarValue" value="4" />' +
            '<div style="padding:20px 24px; display:flex; flex-direction:column; gap:18px;">' +
              /* Your Rating (5 Star Boxes) */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Rating Anda ' + infoIconSvg + '</label>' +
                '<div id="uRateStarGrid" style="display:grid; grid-template-columns:repeat(5, 1fr); gap:10px;">' +
                  [1, 2, 3, 4, 5].map(function (n) {
                    return '<button type="button" class="js-u-star-box" data-star="' + n + '" style="height:52px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all 0.15s ease; color:#f5b041;">' + starBoxSvg + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +

              /* Product Name */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Nama Produk ' + infoIconSvg + '</label>' +
                '<div style="position:relative;">' +
                  '<input type="text" id="uRateProductNameInput" readonly style="width:100%; height:44px; padding:0 38px 0 14px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; font-size:0.9rem; color:#0f172a; font-weight:500; outline:none;" />' +
                  '<span style="position:absolute; right:12px; top:50%; transform:translateY(-50%); pointer-events:none; display:flex;">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#94a3b8" stroke="#ffffff" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' +
                  '</span>' +
                '</div>' +
              '</div>' +

              /* Product Review (Optional) */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Ulasan Produk <span style="font-weight:400; color:#64748b;">(Opsional)</span></label>' +
                '<div style="position:relative;">' +
                  '<textarea id="uRateCommentInput" maxlength="200" rows="4" placeholder="Tulis ulasan detail mengenai produk..." style="width:100%; padding:12px 14px 26px 14px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; font-size:0.88rem; color:#0f172a; font-family:inherit; resize:vertical; min-height:104px; outline:none;"></textarea>' +
                  '<span id="uRateCharCounter" style="position:absolute; right:14px; bottom:10px; font-size:0.76rem; color:#94a3b8; pointer-events:none;">0/200</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* Footer */
            '<div style="padding:16px 24px; border-top:1px solid #f1f5f9; display:grid; grid-template-columns:1fr 1fr; gap:12px; background:#ffffff;">' +
              '<button type="button" id="cancelUserRatingBtn" style="height:44px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; color:#475569; font-size:0.9rem; font-weight:600; cursor:pointer;">Cancel</button>' +
              '<button type="submit" style="height:44px; border-radius:12px; border:none; background:#16a34a; color:#ffffff; font-size:0.9rem; font-weight:600; cursor:pointer; box-shadow:0 4px 12px rgba(22,163,74,0.22);">Submit</button>' +
            '</div>' +
          '</form>' +
        '</div>';
      document.body.appendChild(modal);

      var paintStars = function (val) {
        document.getElementById('uRateStarValue').value = String(val);
        modal.querySelectorAll('.js-u-star-box').forEach(function (btn) {
          var s = parseInt(btn.getAttribute('data-star'), 10);
          var active = s <= val;
          btn.style.color = active ? '#f5b041' : '#cbd5e1';
          btn.style.borderColor = active ? '#fde68a' : '#e2e8f0';
          btn.style.background = active ? '#fffdf7' : '#ffffff';
        });
      };
      modal._paintStars = paintStars;

      modal.querySelectorAll('.js-u-star-box').forEach(function (btn) {
        btn.addEventListener('click', function () {
          paintStars(parseInt(btn.getAttribute('data-star'), 10) || 5);
        });
      });

      var commentEl = document.getElementById('uRateCommentInput');
      var counterEl = document.getElementById('uRateCharCounter');
      commentEl.addEventListener('input', function () {
        counterEl.textContent = (commentEl.value || '').length + '/200';
      });

      var closeFn = function () { modal.classList.remove('is-open'); };
      document.getElementById('closeUserRatingModal').addEventListener('click', closeFn);
      document.getElementById('cancelUserRatingBtn').addEventListener('click', closeFn);
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) closeFn();
      });

      document.getElementById('userRatingForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var code = document.getElementById('uRateOrderCode').value;
        var star = parseInt(document.getElementById('uRateStarValue').value, 10) || 5;
        var comment = document.getElementById('uRateCommentInput').value.trim() || ('Rating ' + star + ' bintang untuk kualitas mangga.');

        var ord = state.orders.find(function (x) { return x.id === code; });
        if (ord) {
          ord.rating = star;
          ord.reviewComment = comment;
          ord.status = 'Selesai';
          saveState();
          renderAll();
        }

        var reviewerName = (state.profile && state.profile.name) ? state.profile.name : 'Pelanggan UGM';
        var varietyName = (ord && ord.variety) ? ord.variety : 'Mangga Harum Manis (Arumanis)';

        try {
          var pubRevs = JSON.parse(localStorage.getItem('ugm_public_reviews_v1') || '[]');
          if (!Array.isArray(pubRevs)) pubRevs = [];
          pubRevs = pubRevs.filter(function (r) { return r && r.orderCode !== code; });
          pubRevs.unshift({
            orderCode: code,
            nama_pengulas: reviewerName,
            role_pengulas: 'Pelanggan Umum',
            varietas: varietyName,
            rating: star,
            komentar: comment,
            tanggal_ulasan: new Date().toISOString().slice(0, 10)
          });
          localStorage.setItem('ugm_public_reviews_v1', JSON.stringify(pubRevs.slice(0, 30)));
        } catch (err) {}

        fetch(API_BASE + '/reviews', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pesanan_id: (ord && ord.dbId) ? ord.dbId : 0,
            produk_id: (ord && ord.produkId) ? ord.produkId : 1,
            varietas: varietyName,
            rating: star,
            komentar: comment,
            nama_pengulas: reviewerName,
            role_pengulas: 'Pelanggan Umum',
            email: (state.profile && state.profile.email) ? state.profile.email : ''
          })
        }).catch(function () {});

        closeFn();
        showToast('Rating <strong>' + star + '/5</strong> &amp; ulasan berhasil dikirim ke Testimoni Publik!');
      });
    }

    var initStar = Number(o.rating || 4);
    document.getElementById('uRateOrderCode').value = o.id;
    document.getElementById('uRateProductNameInput').value = o.variety + ' (' + o.id + ')';
    document.getElementById('uRateCommentInput').value = o.reviewComment || '';
    document.getElementById('uRateCharCounter').textContent = (o.reviewComment || '').length + '/200';
    if (typeof modal._paintStars === 'function') modal._paintStars(initStar);
    modal.classList.add('is-open');
  }

  function syncLoggedProfileToUserState() {
    try {
      var rawProf = localStorage.getItem('ugm_logged_profile');
      if (rawProf) {
        var prof = JSON.parse(rawProf);
        if (prof && (prof.nama || prof.email)) {
          state.profile.name = prof.nama || prof.name || state.profile.name;
          state.profile.email = prof.email || state.profile.email;
          state.profile.phone = prof.no_wa || prof.no_hp || state.profile.phone;
          state.profile.city = prof.kota || state.profile.city;
          saveState();
        }
      }
    } catch (e) {}
  }

  function loadUserProductsForDropdown() {
    fetch(API_BASE + '/produk', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        var list = (res && Array.isArray(res.varieties)) ? res.varieties : [];
        var sel = document.getElementById('uOrderVariety');
        if (!sel) return;
        if (!list.length) {
          sel.innerHTML = '<option value="" data-price="0" data-produk-id="0">-- Belum ada produk di database --</option>';
          return;
        }
        sel.innerHTML = list.map(function (v) {
          return '<option value="' + v.name + '" data-price="' + (v.pricePerCrate || 0) + '" data-produk-id="' + v.id_produk + '">' +
            v.name + ' (' + formatRupiah(v.pricePerCrate || 0) + '/peti)</option>';
        }).join('');
      })
      .catch(function () {});
  }

  function loadUserProfileFromDatabase() {
    fetch(API_BASE + '/profile', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !res.user) return;
        var u = res.user;
        state.profile = {
          name: u.nama || '',
          email: u.email || '',
          phone: u.no_wa || u.no_hp || '',
          city: u.kota || ''
        };
        renderKPIs();
        renderProfileForm();
      })
      .catch(function () {});
  }

  function loadUserAddressesFromDatabase() {
    fetch(API_BASE + '/alamat', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !Array.isArray(res.addresses)) return;
        state.addresses = res.addresses.map(function (a) {
          return {
            id: 'ADDR-' + a.id,
            dbId: Number(a.id),
            label: a.label || 'Alamat',
            receiver: a.nama_penerima || '-',
            phone: a.no_hp || '-',
            fullAddress: a.alamat_lengkap || '-',
            isPrimary: Number(a.utama) === 1
          };
        });
        renderAll();
      })
      .catch(function () {});
  }

  function syncOrdersFromDatabase() {
    var qEmail = (state.profile && state.profile.email) ? ('?email=' + encodeURIComponent(state.profile.email)) : '';
    fetch(API_BASE + '/orders/history' + qEmail, { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !Array.isArray(res.orders)) return;
        state.orders = res.orders.map(function (dbOrd) {
          var code = dbOrd.kode_pesanan || ('INV-' + dbOrd.id);
          var crates = Math.max(1, Number(dbOrd.jumlah_peti) || Math.round((Number(dbOrd.jumlah_kg) || 10) / 10));
          var total = Number(dbOrd.total_harga || 0);
          var unitP = crates > 0 ? Math.round(total / crates) : 0;
          var courierName = dbOrd.ekspedisi_nama || (dbOrd.kurir_company ? (String(dbOrd.kurir_company).toUpperCase() + ' ' + String(dbOrd.kurir_type || 'REG').toUpperCase()) : 'Armada Cold-Chain');
          var resiCode = dbOrd.resi_pengiriman || dbOrd.resi || '';
          var shipCost = Number(dbOrd.ongkir || 0);
          return {
            id: code,
            dbId: Number(dbOrd.id),
            produkId: Number(dbOrd.produk_id) || 0,
            variety: dbOrd.varietas || '-',
            unitPrice: unitP,
            totalPrice: total,
            shippingCost: shipCost,
            grandTotal: total + shipCost,
            crates: crates,
            address: dbOrd.alamat_kirim || '-',
            payment: (dbOrd.metode_bayar || 'Midtrans Snap') + (resiCode ? ' • Resi: ' + resiCode : ''),
            resi: resiCode,
            courier: courierName,
            createdAt: dbOrd.created_at || dbOrd.dibuat_pada || '',
            status: dbOrd.status_pesanan === 'Menunggu Pembayaran' ? 'Diproses' : (dbOrd.status_pesanan || 'Diproses'),
            rating: dbOrd.rating_ulasan ? Number(dbOrd.rating_ulasan) : null,
            reviewComment: dbOrd.komentar_ulasan || ''
          };
        });
        renderAll();
      })
      .catch(function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncLoggedProfileToUserState();
    initEvents();
    renderAll();
    loadUserProductsForDropdown();
    loadUserProfileFromDatabase();
    loadUserAddressesFromDatabase();
    syncOrdersFromDatabase();
  });
})();
