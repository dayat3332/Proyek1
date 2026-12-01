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

  var STORAGE_KEY = 'ugm_gajah_madu_user_crud_v1';

  function getInitialUserState() {
    return {
      profile: {
        name: 'Budi Santoso',
        email: 'budi.santoso99@gmail.com',
        phone: '0812-8877-6655',
        city: 'Sleman, DI Yogyakarta'
      },
      orders: [
        {
          id: 'INV-USR-9012',
          variety: 'Mangga Gedong Gincu Super Grade A',
          crates: 8,
          unitPrice: 320000,
          address: 'Jl. Kaliurang Km 7.5 No. 42, Sleman, Yogyakarta',
          payment: 'Transfer Bank (VA BCA/Mandiri)',
          status: 'Dikirim'
        },
        {
          id: 'INV-USR-9011',
          variety: 'Mangga Harum Manis Probolinggo Super',
          crates: 5,
          unitPrice: 275000,
          address: 'Kafe Tropika Segar, Jl. Gejayan No. 18, Yogyakarta',
          payment: 'QRIS Bisnis Instan',
          status: 'Diproses'
        },
        {
          id: 'INV-USR-9008',
          variety: 'Mangga Manalagi Situbondo Grade AA',
          crates: 10,
          unitPrice: 240000,
          address: 'Jl. Kaliurang Km 7.5 No. 42, Sleman, Yogyakarta',
          payment: 'Transfer Bank (VA BCA/Mandiri)',
          status: 'Selesai'
        }
      ],
      addresses: [
        {
          id: 'ADDR-01',
          label: 'Rumah Utama',
          receiver: 'Budi Santoso',
          phone: '0812-8877-6655',
          fullAddress: 'Jl. Kaliurang Km 7.5 No. 42, Condongcatur, Sleman, DIY',
          isPrimary: true
        },
        {
          id: 'ADDR-02',
          label: 'Gerai Jus & Kafe Tropika',
          receiver: 'Rina (Manajer Outlet)',
          phone: '0813-9900-1122',
          fullAddress: 'Jl. Affandi (Gejayan) No. 18, Depok, Sleman, DIY',
          isPrimary: false
        }
      ]
    };
  }

  var state = loadState();
  var currentOrderStatusFilter = 'all';

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var initial = getInitialUserState();
    saveState(initial);
    return initial;
  }

  function saveState(custom) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(custom || state));
    } catch (e) {}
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
    var idx = state.orders.findIndex(function (o) { return o.id === id; });
    if (idx === -1) return;
    var removed = state.orders.splice(idx, 1)[0];
    saveState();
    renderAll();
    showToast('Pesanan <strong>' + removed.id + '</strong> telah dibatalkan / dihapus.');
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
    var idx = state.addresses.findIndex(function (a) { return a.id === id; });
    if (idx === -1) return;
    var removed = state.addresses.splice(idx, 1)[0];
    saveState();
    renderAll();
    showToast('Alamat <strong>' + removed.label + '</strong> berhasil dihapus.');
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
              '<p style="margin:2px 0 0;font-size:0.78rem;color:#64748b;">PT UGM Gajah Madu Indonesia • #' + escapeHtmlUser(o.id) + '</p>' +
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
            '<div style="font-size:0.78rem;font-weight:700;color:#1d4ed8;margin-top:3px;">📍 ' + escapeHtmlUser(st.loc) + '</div>' +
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

    // Submit User Order (Create / Update)
    document.getElementById('userOrderForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('uOrderIdInput').value;
      var sel = document.getElementById('uOrderVariety');
      var opt = sel.options[sel.selectedIndex];
      var unitPrice = Number(opt ? opt.getAttribute('data-price') : 320000);

      var payload = {
        id: editId || ('INV-USR-' + Math.floor(9020 + Math.random() * 890)),
        variety: sel.value,
        crates: Number(document.getElementById('uOrderCrates').value || 1),
        unitPrice: unitPrice,
        payment: document.getElementById('uOrderPayment').value,
        address: document.getElementById('uOrderAddress').value.trim(),
        status: document.getElementById('uOrderStatus').value
      };

      if (editId) {
        var idx = state.orders.findIndex(function (o) { return o.id === editId; });
        if (idx !== -1) state.orders[idx] = payload;
        showToast('Pesanan <strong>' + payload.id + '</strong> berhasil diperbarui &amp; disinkronkan ke Admin!');
      } else {
        state.orders.unshift(payload);
        showToast('Pesanan baru <strong>' + payload.id + '</strong> berhasil dibuat &amp; masuk ke Dashboard Admin!');
      }

      fetch(API_BASE + '/orders/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          no_invoice: payload.id,
          varietas: payload.variety,
          jumlah_peti: payload.crates,
          jumlah_kg: payload.crates * 10,
          unit_price: payload.unitPrice,
          total_harga: payload.crates * payload.unitPrice,
          alamat_tujuan: payload.address,
          metode_bayar: payload.payment,
          status_pesanan: payload.status,
          email: state.profile.email,
          no_wa: state.profile.phone,
          role: 'user'
        })
      }).catch(function () {});

      saveState();
      renderAll();
      document.getElementById('userOrderModal').classList.remove('is-open');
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

    // Submit Address (Create / Update)
    document.getElementById('userAddressForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('uAddrIdInput').value;
      var isPrimary = document.getElementById('uAddrPrimary').value === 'true';

      if (isPrimary) {
        state.addresses.forEach(function (a) { a.isPrimary = false; });
      }

      var payload = {
        id: editId || ('ADDR-0' + (state.addresses.length + 1)),
        label: document.getElementById('uAddrLabel').value.trim(),
        receiver: document.getElementById('uAddrReceiver').value.trim(),
        phone: document.getElementById('uAddrPhone').value.trim(),
        fullAddress: document.getElementById('uAddrFull').value.trim(),
        isPrimary: isPrimary
      };

      if (editId) {
        var idx = state.addresses.findIndex(function (a) { return a.id === editId; });
        if (idx !== -1) state.addresses[idx] = payload;
        showToast('Alamat <strong>' + payload.label + '</strong> berhasil diperbarui (Update)!');
      } else {
        state.addresses.unshift(payload);
        showToast('Alamat baru <strong>' + payload.label + '</strong> berhasil ditambahkan (Create)!');
      }

      saveState();
      renderAll();
      document.getElementById('userAddressModal').classList.remove('is-open');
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
        if (ord) {
          var curStage = ord.status === 'Selesai' ? 5 : (ord.status === 'Dikirim' ? 4 : (ord.trackStage || 2));
          var nextStage = Math.min(5, curStage + 1);
          ord.trackStage = nextStage;
          if (nextStage === 3 || nextStage === 4) ord.status = 'Dikirim';
          if (nextStage === 5) ord.status = 'Selesai';
          saveState();
          renderAll();
          showToast('Status perjalanan paket <strong>' + escapeHtmlUser(ord.id) + '</strong> diperbarui ke Tahap ' + nextStage + '/5!');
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

    // Profile Update
    document.getElementById('userProfileForm').addEventListener('submit', function (e) {
      e.preventDefault();
      state.profile = {
        name: document.getElementById('uProfName').value.trim(),
        email: document.getElementById('uProfEmail').value.trim(),
        phone: document.getElementById('uProfPhone').value.trim(),
        city: document.getElementById('uProfCity').value.trim()
      };
      saveState();
      renderKPIs();
      showToast('Profil pelanggan <strong>' + state.profile.name + '</strong> berhasil disimpan!');
    });

    // Reset Demo
    document.getElementById('resetUserDemoBtn').addEventListener('click', function () {
      state = getInitialUserState();
      saveState(state);
      renderAll();
      showToast('Data simulasi Dashboard User direset ke awal.');
    });
  }

  var API_BASE = (window.location.port === '5000')
    ? '/api'
    : ('http://' + (window.location.hostname || 'localhost') + ':5000/api');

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

  function syncOrdersFromDatabase() {
    var qEmail = (state.profile && state.profile.email) ? ('?email=' + encodeURIComponent(state.profile.email)) : '';
    fetch(API_BASE + '/orders/history' + qEmail, { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !Array.isArray(res.orders) || !res.orders.length) return;
        var changed = false;
        res.orders.forEach(function (dbOrd) {
          var code = dbOrd.kode_pesanan || ('ORD-DB-' + dbOrd.id);
          var existing = state.orders.find(function (x) { return x.id === code; });
          var crates = Math.max(1, Math.round((Number(dbOrd.jumlah_kg) || 10) / 10));
          var total = Number(dbOrd.total_harga) || 320000;
          var unitP = Math.round(total / crates);
          var courierName = dbOrd.ekspedisi_nama || (dbOrd.kurir_company ? (String(dbOrd.kurir_company).toUpperCase() + ' ' + String(dbOrd.kurir_type || 'REG').toUpperCase()) : 'JNE Express Cold-Chain (REG)');
          var resiCode = dbOrd.resi_pengiriman || dbOrd.resi || '';
          var shipCost = Number(dbOrd.ongkir || 25000);
          var dateCreated = dbOrd.created_at || dbOrd.dibuat_pada || '';
          if (!existing) {
            state.orders.unshift({
              id: code,
              dbId: Number(dbOrd.id),
              produkId: Number(dbOrd.produk_id) || 1,
              variety: dbOrd.varietas || 'Mangga Gedong Gincu Grade A',
              unitPrice: unitP,
              totalPrice: total,
              shippingCost: shipCost,
              grandTotal: total + shipCost,
              crates: crates,
              address: dbOrd.alamat_kirim || 'Alamat Pengiriman',
              payment: (dbOrd.metode_bayar || 'Midtrans Snap') + (resiCode ? ' • Resi: ' + resiCode : ''),
              resi: resiCode,
              courier: courierName,
              createdAt: dateCreated,
              status: dbOrd.status_pesanan === 'Menunggu Pembayaran' ? 'Diproses' : (dbOrd.status_pesanan || 'Diproses'),
              rating: dbOrd.rating_ulasan ? Number(dbOrd.rating_ulasan) : null,
              reviewComment: dbOrd.komentar_ulasan || ''
            });
            changed = true;
          } else {
            existing.dbId = Number(dbOrd.id);
            existing.produkId = Number(dbOrd.produk_id) || 1;
            existing.resi = resiCode || existing.resi;
            existing.courier = courierName || existing.courier;
            existing.shippingCost = shipCost;
            existing.createdAt = dateCreated || existing.createdAt;
            if (dbOrd.rating_ulasan) {
              existing.rating = Number(dbOrd.rating_ulasan);
              existing.reviewComment = dbOrd.komentar_ulasan || existing.reviewComment;
              changed = true;
            }
          }
        });
        if (changed) {
          saveState();
          renderAll();
        }
      })
      .catch(function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncLoggedProfileToUserState();
    initEvents();
    renderAll();
    syncOrdersFromDatabase();
  });
})();
