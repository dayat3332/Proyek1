/**
 * dashboard.js — UGM Gajah Madu Admin Control Center
 *
 * Fitur Utama:
 * 1. Melihat User yang Baru Login (Real-time Session & sinkron dengan halaman Login/Register)
 * 2. Verifikasi Mitra Grosir (Approve / Reject / Detail legalitas NIB, NPWP, SIUP)
 * 3. Total Pendapatan & Penjualan (KPI real-time, Grafik tren bulanan/mingguan, kontribusi varietas)
 * 4. Barang yang Dikirim (Monitoring pengiriman Cold Chain, surat jalan, update status bertahap)
 * 5. Pencatatan Otomatis (Auto-Ledger / Jurnal otomatis setiap terjadi order, pengiriman, verifikasi, atau login)
 */

(function () {
  'use strict';

  var STORAGE_KEY = 'ugm_gajah_madu_admin_v1';
  var API_BASE = (window.UGM_CONFIG && window.UGM_CONFIG.API_BASE) ? String(window.UGM_CONFIG.API_BASE).replace(/\/+$/, '') : (window.location.port === '5500')
    ? ('http://' + (window.location.hostname || 'localhost') + ':5000/api')
    : '/api';

  function callBackendApi(endpoint, method, payload) {
    var isFormData = (typeof FormData !== 'undefined' && payload instanceof FormData);
    var opts = {
      method: method || 'GET',
      credentials: 'include'
    };
    if (isFormData) {
      opts.body = payload;
    } else if (payload !== undefined && payload !== null) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(payload);
    }
    return fetch(API_BASE + endpoint, opts)
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
          return data;
        });
      })
      .then(function (data) {
        var incoming = (data && data.state) ? data.state : ((data && data.varieties) ? data : null);
        if (incoming) {
          state = incoming;
          renderAll();
        }
        return data;
      })
      .catch(function (err) {
        console.warn('[Admin API]', endpoint, err && err.message ? err.message : err);
        return { _error: (err && err.message) || 'Gagal terhubung ke server' };
      });
  }

  // State awal kosong (100% data diambil langsung dari MySQL tanpa data dummy)
  function getInitialState() {
    return {
      varieties: [],
      monthlyHistory: [],
      weeklyHistory: [],
      recentUsers: [],
      mitraList: [],
      shipments: [],
      autoLedger: []
    };
  }

  var state = getInitialState();
  var currentChartPeriod = 'monthly';
  var currentUserRoleFilter = 'all';
  var currentMitraStatusFilter = 'all';
  var currentShipmentStatusFilter = 'all';
  var currentLedgerCategoryFilter = 'all';

  function loadState() {
    return state;
  }

  function saveState() {
    // State disimpan permanen di Database MySQL (tidak lagi menyimpan data dummy di localStorage)
  }

  // Sinkronisasi otomatis dengan data login/registrasi dari halaman ../auth/login.html & register.html
  function syncExternalAuthEvents() {
    try {
      var loggedIdentifier = localStorage.getItem('ugm_logged_user');
      var lastSyncedLogin = localStorage.getItem('ugm_admin_last_synced_login');

      if (loggedIdentifier && loggedIdentifier !== lastSyncedLogin) {
        localStorage.setItem('ugm_admin_last_synced_login', loggedIdentifier);

        var role = loggedIdentifier.toLowerCase().indexOf('mitra') !== -1 || loggedIdentifier.indexOf('@') !== -1
          ? 'mitra-grosir'
          : 'pelanggan';

        var newUserEntry = {
          id: 'USR-' + Math.floor(100 + Math.random() * 899),
          name: loggedIdentifier.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }),
          identifier: loggedIdentifier,
          role: role,
          loginTime: 'Baru saja (Halaman Login)',
          device: 'Browser Web • Sesi Aktif',
          status: 'online'
        };

        state.recentUsers.unshift(newUserEntry);
        recordAutoLedger(
          'login',
          'User baru berhasil login dari halaman autentikasi: ' + newUserEntry.name + ' (' + loggedIdentifier + ')',
          'Sesi Online',
          false,
          'Auth Login Gateway'
        );
      }

      var regRaw = localStorage.getItem('ugm_registered_user');
      var lastSyncedReg = localStorage.getItem('ugm_admin_last_synced_reg');
      if (regRaw && regRaw !== lastSyncedReg) {
        localStorage.setItem('ugm_admin_last_synced_reg', regRaw);
        var regUser = JSON.parse(regRaw);

        // Tambahkan juga ke daftar user baru login/terdaftar
        state.recentUsers.unshift({
          id: 'USR-' + Math.floor(100 + Math.random() * 899),
          name: regUser.name,
          identifier: regUser.identifier,
          role: regUser.role || 'pelanggan',
          loginTime: 'Baru saja (Pendaftaran Baru)',
          device: 'Browser Web • Registrasi',
          status: 'online'
        });

        // Jika mendaftar sebagai mitra-grosir, otomatis masuk ke daftar Verifikasi Mitra!
        if (regUser.role === 'mitra-grosir') {
          var newMitra = {
            id: 'MTR-2026-' + Math.floor(10 + Math.random() * 89),
            company: 'Mitra Usaha ' + regUser.name,
            pic: regUser.name,
            contact: regUser.identifier,
            city: 'Indonesia (Pendaftaran Online)',
            quota: '2,0 Ton / Minggu',
            docs: ['NIB', 'NPWP'],
            submittedAt: formatTimestampNow(),
            status: 'pending'
          };
          state.mitraList.unshift(newMitra);
          recordAutoLedger(
            'verifikasi',
            'Pendaftaran Mitra Grosir baru dari halaman Register: ' + newMitra.company + ' (' + regUser.identifier + ')',
            'Menunggu Verifikasi',
            false,
            'Form Registrasi Mitra'
          );
        } else {
          recordAutoLedger(
            'login',
            'Registrasi akun pelanggan baru: ' + regUser.name + ' (' + regUser.identifier + ')',
            'Akun Aktif',
            false,
            'Form Registrasi Pelanggan'
          );
        }
        saveState();
      }
    } catch (e) {
      console.warn('Sinkronisasi auth:', e);
    }
  }

  // Helper Format Rupiah
  function formatRupiah(num) {
    return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
  }

  function formatTimestampNow() {
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : n; };
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return pad(now.getDate()) + ' ' + months[now.getMonth()] + ' ' + now.getFullYear() + ', ' +
      pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  }

  // Fungsi Inti: Pencatatan Otomatis (Auto-Ledger)
  function recordAutoLedger(category, description, amountText, isPositive, triggerSource) {
    var prefixMap = {
      penjualan: 'AUTO-TRX-',
      pengiriman: 'AUTO-SHP-',
      verifikasi: 'AUTO-MTR-',
      login: 'AUTO-USR-'
    };
    var prefix = prefixMap[category] || 'AUTO-SYS-';
    var randomNum = Math.floor(1000 + Math.random() * 8999);

    var entry = {
      id: prefix + randomNum,
      timestamp: formatTimestampNow(),
      category: category,
      description: description,
      amountText: amountText,
      isPositive: !!isPositive,
      trigger: triggerSource || 'Sistem Otomatis'
    };

    state.autoLedger.unshift(entry);
    saveState();

    var syncText = document.getElementById('sidebarSyncText');
    if (syncText) {
      syncText.textContent = 'Tercatat: ' + entry.id;
    }
  }

  // Toast Notification
  function showToast(message) {
    var container = document.getElementById('toastContainer');
    if (!container) return;

    var toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2.5" style="flex-shrink:0;margin-top:1px;"><polyline points="20 6 9 17 4 12"/></svg>' +
      '<div>' + message + '</div>';

    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 4200);
  }

  // ==========================================
  // 1. RENDER KPI & ANALITIK PENDAPATAN / PENJUALAN
  // ==========================================
  function calculateTotals() {
    var totalRevenue = 0;
    var totalCrates = 0;

    state.varieties.forEach(function (v) {
      totalRevenue += v.cratesSold * v.pricePerCrate;
      totalCrates += v.cratesSold;
    });

    var pendingMitra = state.mitraList.filter(function (m) { return m.status === 'pending'; }).length;
    var verifiedMitra = state.mitraList.filter(function (m) { return m.status === 'verified'; }).length;

    var activeShipments = state.shipments.filter(function (s) {
      return s.status === 'transit' || s.status === 'packing';
    }).length;
    var deliveredShipments = state.shipments.filter(function (s) {
      return s.status === 'delivered';
    }).length;

    return {
      totalRevenue: totalRevenue,
      totalCrates: totalCrates,
      totalTons: (totalCrates * 10) / 1000,
      pendingMitra: pendingMitra,
      verifiedMitra: verifiedMitra,
      activeShipments: activeShipments,
      deliveredShipments: deliveredShipments,
      onlineUsers: state.recentUsers.length,
      ledgerCount: state.autoLedger.length
    };
  }

  function renderKPIs() {
    var totals = calculateTotals();

    document.getElementById('kpiTotalRevenue').textContent = formatRupiah(totals.totalRevenue);
    document.getElementById('kpiTotalSales').textContent = totals.totalCrates.toLocaleString('id-ID') + ' Peti';
    document.getElementById('kpiTotalTonnage').textContent =
      totals.totalTons.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Ton';

    document.getElementById('kpiPendingMitra').textContent = totals.pendingMitra + ' Menunggu';
    document.getElementById('kpiVerifiedMitra').textContent = totals.verifiedMitra + ' Terverifikasi';

    document.getElementById('kpiActiveShipments').textContent = totals.activeShipments + ' Dalam Proses';
    document.getElementById('kpiDeliveredCount').textContent = totals.deliveredShipments + ' Pengiriman Tiba';

    document.getElementById('kpiRecentLogins').textContent = totals.onlineUsers + ' User Masuk';
    document.getElementById('kpiAutoLogsCount').textContent = totals.ledgerCount + ' Log Sistem';

    // Sidebar badges
    var navProd = document.getElementById('navCountProducts');
    if (navProd) navProd.textContent = (state.varieties || []).length;
    document.getElementById('navCountUsers').textContent = totals.onlineUsers;
    document.getElementById('navCountPendingMitra').textContent = totals.pendingMitra;
    document.getElementById('navCountShipments').textContent = state.shipments.length;
    document.getElementById('navCountLedger').textContent = totals.ledgerCount;

    // Sub-stats inside Revenue section (100% dari data real)
    var netRev = Math.round(totals.totalRevenue * 0.90);
    var avgOrder = state.shipments.length > 0 ? Math.round(totals.totalRevenue / state.shipments.length) : 0;
    var fulfillPct = state.shipments.length > 0 ? Math.round((totals.deliveredShipments / state.shipments.length) * 100) : 0;
    document.getElementById('statNetRevenue').textContent = formatRupiah(netRev);
    document.getElementById('statAvgOrder').textContent = formatRupiah(avgOrder);
    var fulfillEl = document.getElementById('statFulfillmentRate');
    if (fulfillEl) fulfillEl.textContent = fulfillPct + '%';
  }

  function renderRevenueChart() {
    var container = document.getElementById('revenueBarChart');
    if (!container) return;

    var totals = calculateTotals();
    // Update the last bar of monthlyHistory to reflect live totalRevenue
    if (state.monthlyHistory.length > 0) {
      state.monthlyHistory[state.monthlyHistory.length - 1].revenue = totals.totalRevenue;
      state.monthlyHistory[state.monthlyHistory.length - 1].crates = totals.totalCrates;
    }

    var dataset = currentChartPeriod === 'weekly' ? state.weeklyHistory : state.monthlyHistory;
    var maxRev = 1;
    dataset.forEach(function (d) {
      if (d.revenue > maxRev) maxRev = d.revenue;
    });

    container.innerHTML = dataset.map(function (item) {
      var heightPct = Math.max(12, Math.round((item.revenue / maxRev) * 100));
      var shortMillions = (item.revenue / 1000000).toFixed(1).replace('.', ',') + ' Jt';
      return (
        '<div class="bar-col" title="' + item.label + ': ' + formatRupiah(item.revenue) + ' (' + item.crates + ' Peti)">' +
          '<span class="bar-val-tip">Rp ' + shortMillions + '</span>' +
          '<div class="bar-track">' +
            '<div class="bar-fill" style="height: ' + heightPct + '%;"></div>' +
          '</div>' +
          '<span class="bar-label">' + item.label + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function renderVarietySales() {
    var container = document.getElementById('varietySalesList');
    if (!container) return;

    var totals = calculateTotals();
    var maxCrates = Math.max(1, totals.totalCrates);

    container.innerHTML = state.varieties.map(function (v) {
      var rev = v.cratesSold * v.pricePerCrate;
      var pct = Math.round((v.cratesSold / maxCrates) * 100);
      var tons = ((v.cratesSold * 10) / 1000).toFixed(2).replace('.', ',');

      return (
        '<div class="variety-item">' +
          '<div class="variety-row-top">' +
            '<span class="variety-name">' + v.name + '</span>' +
            '<span class="variety-meta">' + formatRupiah(rev) + '</span>' +
          '</div>' +
          '<div class="variety-bar-bg">' +
            '<div class="variety-bar-fill" style="width: ' + pct + '%;"></div>' +
          '</div>' +
          '<div class="variety-row-sub">' +
            '<span>Terjual: <strong>' + v.cratesSold + ' Peti</strong> (' + tons + ' Ton)</span>' +
            '<span>' + pct + '% dari total volume</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  // ==========================================
  // 2. RENDER USER YANG BARU LOGIN
  // ==========================================
  function renderRecentUsers() {
    var tbody = document.getElementById('recentUsersTableBody');
    if (!tbody) return;

    var searchQuery = (document.getElementById('userSearchInput').value || '').toLowerCase().trim();
    var globalQuery = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var activeQuery = searchQuery || globalQuery;

    var filtered = state.recentUsers.filter(function (u) {
      var matchRole = currentUserRoleFilter === 'all' || u.role === currentUserRoleFilter;
      var matchSearch = !activeQuery ||
        u.name.toLowerCase().indexOf(activeQuery) !== -1 ||
        u.identifier.toLowerCase().indexOf(activeQuery) !== -1 ||
        u.device.toLowerCase().indexOf(activeQuery) !== -1;
      return matchRole && matchSearch;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Belum ada pengguna terdaftar yang cocok dengan filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (u) {
      var initials = (u.name || 'U').split(' ').slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
      var roleBadge = u.role === 'mitra-grosir'
        ? '<span class="badge badge-blue">Mitra Grosir</span>'
        : (u.role === 'admin' ? '<span class="badge badge-green">Admin</span>' : '<span class="badge badge-gray">Pelanggan</span>');

      var statusBadge = u.status === 'online'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>Aktif</span>'
        : '<span class="badge badge-gray">Nonaktif</span>';

      return (
        '<tr>' +
          '<td>' +
            '<div class="user-cell">' +
              '<div class="user-avatar">' + initials + '</div>' +
              '<div>' +
                '<div class="user-info-main">' + u.name + '</div>' +
                '<div class="user-info-sub">' + u.identifier + '</div>' +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td>' + roleBadge + '</td>' +
          '<td>' +
            '<div class="user-info-main">' + (u.loginTime || '-') + '</div>' +
            '<div class="user-info-sub">' + (u.device || '-') + '</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div class="row-actions">' +
              '<button class="btn btn-outline btn-xs" data-action="edit-user" data-id="' + (u.id_pengguna || '') + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-user" data-id="' + (u.id_pengguna || '') + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  // ==========================================
  // 3. RENDER VERIFIKASI MITRA GROSIR
  // ==========================================
  function renderMitraVerification() {
    var tbody = document.getElementById('mitraVerificationTableBody');
    if (!tbody) return;

    var globalQuery = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();

    var filtered = state.mitraList.filter(function (m) {
      var matchStatus = currentMitraStatusFilter === 'all' || m.status === currentMitraStatusFilter;
      var matchQuery = !globalQuery ||
        m.company.toLowerCase().indexOf(globalQuery) !== -1 ||
        m.pic.toLowerCase().indexOf(globalQuery) !== -1 ||
        m.city.toLowerCase().indexOf(globalQuery) !== -1;
      return matchStatus && matchQuery;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Tidak ada data mitra pada kategori ini.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (m) {
      var statusBadge = '';
      if (m.status === 'pending') {
        statusBadge = '<span class="badge badge-yellow"><span class="badge-dot"></span>Menunggu</span>';
      } else if (m.status === 'verified') {
        statusBadge = '<span class="badge badge-green"><span class="badge-dot"></span>Terverifikasi</span>';
      } else {
        statusBadge = '<span class="badge badge-red">Ditolak</span>';
      }

      var docsHtml = m.docs.map(function (d) {
        return '<span class="doc-tag ' + (m.status === 'verified' ? 'verified' : '') + '">' + d + ' ✓</span>';
      }).join('');

      var actionBtns = '';
      if (m.status === 'pending') {
        actionBtns =
          '<div class="row-actions">' +
            '<button class="btn btn-primary btn-xs" data-action="verify-mitra" data-id="' + m.id + '">Verifikasi</button>' +
            '<button class="btn btn-soft-red btn-xs" data-action="reject-mitra" data-id="' + m.id + '">Tolak</button>' +
            '<button class="btn btn-outline btn-xs" data-action="detail-mitra" data-id="' + m.id + '">Detail</button>' +
            '<button class="btn btn-soft-red btn-xs" data-action="delete-mitra" data-id="' + (m.id_mitra || '') + '">Hapus</button>' +
          '</div>';
      } else {
        actionBtns =
          '<div class="row-actions">' +
            '<button class="btn btn-outline btn-xs" data-action="detail-mitra" data-id="' + m.id + '">Lihat Berkas</button>' +
            '<button class="btn btn-soft-red btn-xs" data-action="delete-mitra" data-id="' + (m.id_mitra || '') + '">Hapus</button>' +
          '</div>';
      }

      return (
        '<tr>' +
          '<td>' +
            '<div class="user-info-main">' + m.company + '</div>' +
            '<div class="user-info-sub">PIC: ' + m.pic + ' • ' + m.city + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main" style="margin-bottom:3px;">' + m.quota + '</div>' +
            '<div class="doc-tags">' + docsHtml + '</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' + actionBtns + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function handleMitraAction(mitraId, newStatus) {
    var mitra = state.mitraList.find(function (m) { return m.id === mitraId; });
    if (!mitra) return;

    mitra.status = newStatus;

    if (newStatus === 'verified') {
      recordAutoLedger(
        'verifikasi',
        'Mitra Grosir DISETUJUI: ' + mitra.company + ' (PIC: ' + mitra.pic + ', Kota: ' + mitra.city + ') dengan kuota kontrak ' + mitra.quota,
        'Kontrak Aktif (' + mitra.quota + ')',
        true,
        'Verifikasi Admin'
      );
      showToast('Mitra <strong>' + mitra.company + '</strong> berhasil diverifikasi & dicatat otomatis ke Jurnal!');
    } else if (newStatus === 'rejected') {
      recordAutoLedger(
        'verifikasi',
        'Pengajuan Mitra Grosir DITOLAK: ' + mitra.company + ' (PIC: ' + mitra.pic + ') karena dokumen belum memenuhi standar B2B',
        'Pengajuan Ditolak',
        false,
        'Verifikasi Admin'
      );
      showToast('Pengajuan <strong>' + mitra.company + '</strong> telah ditolak & tercatat di Jurnal.');
    }

    saveState();
    renderAll();
    callBackendApi('/mitra/status', 'PATCH', { id: mitraId, status: newStatus });
  }

  function openMitraDetailModal(mitraId) {
    var mitra = state.mitraList.find(function (m) { return m.id === mitraId; });
    if (!mitra) return;

    var modal = document.getElementById('mitraDetailModal');
    var body = document.getElementById('mitraModalBody');
    var footer = document.getElementById('mitraModalFooter');

    var statusLabel = mitra.status === 'verified'
      ? '<span class="badge badge-green">Terverifikasi Resmi</span>'
      : (mitra.status === 'pending' ? '<span class="badge badge-yellow">Menunggu Verifikasi</span>' : '<span class="badge badge-red">Ditolak</span>');

    body.innerHTML =
      '<div class="auto-calc-preview" style="background:var(--gray-50);border-color:var(--border);">' +
        '<div class="auto-calc-row"><span>ID Registrasi Mitra:</span><strong>' + mitra.id + '</strong></div>' +
        '<div class="auto-calc-row"><span>Nama Perusahaan / Usaha:</span><strong>' + mitra.company + '</strong></div>' +
        '<div class="auto-calc-row"><span>Penanggung Jawab (PIC):</span><strong>' + mitra.pic + '</strong></div>' +
        '<div class="auto-calc-row"><span>Kontak Resmi:</span><strong>' + mitra.contact + '</strong></div>' +
        '<div class="auto-calc-row"><span>Kota / Wilayah Distribusi:</span><strong>' + mitra.city + '</strong></div>' +
        '<div class="auto-calc-row"><span>Pengajuan Kuota Pasokan:</span><strong>' + mitra.quota + '</strong></div>' +
        '<div class="auto-calc-row"><span>Kelengkapan Berkas Legalitas:</span><strong>' + mitra.docs.join(', ') + ' (Terlampir)</strong></div>' +
        '<div class="auto-calc-row"><span>Waktu Pengajuan:</span><strong>' + mitra.submittedAt + '</strong></div>' +
        '<div class="auto-calc-row"><span>Status Saat Ini:</span>' + statusLabel + '</div>' +
      '</div>';

    if (mitra.status === 'pending') {
      footer.innerHTML =
        '<button type="button" class="btn btn-soft-red btn-sm" id="modalRejectMitraBtn">Tolak Pengajuan</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="modalVerifyMitraBtn">Setujui &amp; Verifikasi Mitra</button>';

      document.getElementById('modalVerifyMitraBtn').onclick = function () {
        handleMitraAction(mitra.id, 'verified');
        modal.classList.remove('is-open');
      };
      document.getElementById('modalRejectMitraBtn').onclick = function () {
        handleMitraAction(mitra.id, 'rejected');
        modal.classList.remove('is-open');
      };
    } else {
      footer.innerHTML =
        '<button type="button" class="btn btn-outline btn-sm" id="modalCloseDetailBtn">Tutup</button>';
      document.getElementById('modalCloseDetailBtn').onclick = function () {
        modal.classList.remove('is-open');
      };
    }

    modal.classList.add('is-open');
  }

  // ==========================================
  // 4. RENDER BARANG YANG DIKIRIM (SHIPMENTS)
  // ==========================================
  function renderShipments() {
    var tbody = document.getElementById('shipmentsTableBody');
    if (!tbody) return;

    var shipQuery = (document.getElementById('shipmentSearchInput').value || '').toLowerCase().trim();
    var globalQuery = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var activeQuery = shipQuery || globalQuery;

    var filtered = state.shipments.filter(function (s) {
      var matchStatus = currentShipmentStatusFilter === 'all' || s.status === currentShipmentStatusFilter;
      var matchSearch = !activeQuery ||
        s.id.toLowerCase().indexOf(activeQuery) !== -1 ||
        s.mitra.toLowerCase().indexOf(activeQuery) !== -1 ||
        s.destination.toLowerCase().indexOf(activeQuery) !== -1 ||
        s.varietyName.toLowerCase().indexOf(activeQuery) !== -1;
      return matchStatus && matchSearch;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Tidak ada data pengiriman barang yang sesuai filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (s) {
      var kg = Number(s.jumlah_kg || (Number(s.crates || 1) * 10));
      var totalGross = Number(s.totalValue || 0);
      var adminFee = Number(s.potongan_admin || Math.round(totalGross * 0.10));
      var mitraNet = Number(s.keuntungan_mitra || (totalGross - adminFee));
      var statusBadge = '';
      var actionBtn = '';

      if (s.status === 'packing') {
        statusBadge = '<span class="badge badge-yellow"><span class="badge-dot"></span>Sortir &amp; Muat Gudang</span>';
        actionBtn = '<button class="btn btn-soft-blue btn-xs" data-action="advance-shipment" data-id="' + s.id + '">Kirim →</button>';
      } else if (s.status === 'transit') {
        statusBadge = '<span class="badge badge-blue"><span class="badge-dot"></span>Dalam Perjalanan</span>';
        actionBtn = '<button class="btn btn-soft-green btn-xs" data-action="advance-shipment" data-id="' + s.id + '">Tiba ✓</button>';
      } else {
        statusBadge = '<span class="badge badge-green"><span class="badge-dot"></span>Selesai / Tiba</span>';
        actionBtn = '<span style="font-size:0.74rem;color:var(--green-700);font-weight:700;">Selesai</span>';
      }

      return (
        '<tr>' +
          '<td>' +
            '<span class="ledger-code">' + s.id + '</span>' +
            '<div class="user-info-sub" style="margin-top:3px;">' + (s.updatedAt || 'Hari Ini') + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + s.mitra + '</div>' +
            '<div class="user-info-sub">' + s.destination + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + s.varietyName + '</div>' +
            '<div class="user-info-sub"><strong>' + s.crates + ' Peti</strong> (' + kg.toLocaleString('id-ID') + ' Kg)</div>' +
          '</td>' +
          '<td>' +
            '<span class="cold-chain-tag"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/></svg>' + s.fleet + '</span>' +
          '</td>' +
          '<td>' +
            '<div class="amount-positive">' + formatRupiah(totalGross) + '</div>' +
            '<div class="user-info-sub" style="color:#0284c7;font-weight:700;">Admin (10%): ' + formatRupiah(adminFee) + '</div>' +
            '<div class="user-info-sub" style="color:#16a34a;font-weight:700;">Bersih Mitra: ' + formatRupiah(mitraNet) + '</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-outline btn-xs" data-action="open-admin-invoice" data-id="' + s.id + '" style="border-color:#16a34a;color:#15803d;font-weight:700;">Invoice</button>' +
              actionBtn +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function advanceShipmentStatus(shipmentId) {
    var ship = state.shipments.find(function (s) { return s.id === shipmentId; });
    if (!ship) return;

    ship.updatedAt = formatTimestampNow();

    if (ship.status === 'packing') {
      ship.status = 'transit';
      recordAutoLedger(
        'pengiriman',
        'Armada diberangkatkan untuk Surat Jalan ' + ship.id + ' (' + ship.crates + ' Peti ' + ship.varietyName + ') menuju ' + ship.mitra + ' - ' + ship.destination,
        ship.crates + ' Peti Dikirim',
        false,
        'GPS & Cold-Chain Tracker'
      );
      showToast('Armada <strong>' + ship.id + '</strong> berangkat! Status pengiriman & jurnal otomatis diperbarui.');
    } else if (ship.status === 'transit') {
      ship.status = 'delivered';
      recordAutoLedger(
        'pengiriman',
        'Barang TIBA DI TUJUAN (' + ship.id + '): ' + ship.crates + ' Peti ' + ship.varietyName + ' telah diterima oleh ' + ship.mitra + ' dalam kondisi suhu terjaga',
        'Selesai (' + formatRupiah(ship.totalValue) + ')',
        true,
        'Konfirmasi Surat Jalan (POD)'
      );
      showToast('Pengiriman <strong>' + ship.id + '</strong> selesai diterima mitra & tercatat otomatis!');
    }

    saveState();
    renderAll();
    callBackendApi('/shipments/advance', 'PATCH', { id: shipmentId });
  }

  function openAdminInvoiceModal(shipmentId) {
    var s = state.shipments.find(function (item) { return item.id === shipmentId; });
    if (!s) return;

    var esc = function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    };

    var crates = Math.max(1, Number(s.crates || 1));
    var kg = Number(s.jumlah_kg || (crates * 10));
    var gross = Number(s.totalValue || 0);
    var unitPrice = Math.round(gross / crates);
    var adminFee = Number(s.potongan_admin || Math.round(gross * 0.10));
    var mitraNet = Number(s.keuntungan_mitra || (gross - adminFee));
    var invNo = s.no_invoice || s.id;
    var stText = s.status === 'delivered' ? 'SELESAI / TIBA' : (s.status === 'transit' ? 'DALAM PERJALANAN' : 'SIAP KIRIM');

    var modal = document.getElementById('adminInvoiceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'adminInvoiceModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
    }

    var isPickupOrCod = !!(
      s.is_pickup ||
      String(s.kurir_company || '').toLowerCase() === 'pickup' ||
      String(s.metode_bayar || '').toLowerCase().indexOf('cod') !== -1 ||
      String(s.metode_bayar || '').toLowerCase().indexOf('tunai') !== -1
    );
    var uangTunaiNow = Number(s.uang_tunai || 0);
    var uangKembalianNow = Number(s.uang_kembalian || 0);
    var isPaidNow = String(s.status_bayar || '').toLowerCase() === 'lunas';

    var cashSectionHtml =
      '<div id="adminCashControlBox" style="margin-top:16px;background:#fffbeb;border:1.5px solid #fde68a;border-radius:14px;padding:14px 16px;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
          '<strong style="font-size:0.86rem;color:#92400e;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>Kasir Tunai &amp; Uang Kembalian (Ambil di Mitra / COD)</strong>' +
          '<span id="adminCashBadge" style="font-size:0.72rem;font-weight:700;padding:2px 8px;border-radius:999px;background:' + (isPaidNow ? '#dcfce7;color:#15803d;' : '#fef3c7;color:#b45309;') + '">' + (isPaidNow ? 'LUNAS' : 'BELUM LUNAS') + '</span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:end;">' +
          '<div>' +
            '<label for="adminCashPaidInput" style="display:block;font-size:0.76rem;font-weight:700;color:#78350f;margin-bottom:4px;">Nominal Uang Tunai Diterima (Rp)</label>' +
            '<input type="number" id="adminCashPaidInput" class="form-control" min="0" value="' + (uangTunaiNow > 0 ? uangTunaiNow : gross) + '" style="background:#fff;" />' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnSaveAdminCashSettle" style="background:#16a34a;height:38px;">Simpan Lunas &amp; Hitung Kembalian</button>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">' +
          '<button type="button" class="btn btn-outline btn-xs js-cash-preset" data-val="' + gross + '">Uang Pas (' + formatRupiah(gross) + ')</button>' +
          '<button type="button" class="btn btn-outline btn-xs js-cash-preset" data-val="' + (Math.ceil(gross / 50000) * 50000) + '">Bulatkan 50rb</button>' +
          '<button type="button" class="btn btn-outline btn-xs js-cash-preset" data-val="' + (Math.ceil(gross / 100000) * 100000) + '">Bulatkan 100rb</button>' +
        '</div>' +
        '<div style="margin-top:10px;padding-top:10px;border-top:1px dashed #fcd34d;display:flex;justify-content:space-between;font-size:0.95rem;font-weight:800;color:#14532d;">' +
          '<span>Uang Kembalian pada Nota:</span>' +
          '<span id="adminCashChangePreview">' + formatRupiah(uangTunaiNow >= gross ? (uangTunaiNow - gross) : uangKembalianNow) + '</span>' +
        '</div>' +
      '</div>';

    modal.innerHTML =
      '<div class="modal-card" style="max-width:640px;width:100%;border-radius:20px;background:#ffffff;border:1px solid #e2e8f0;box-shadow:0 24px 48px rgba(15,23,42,0.16);overflow:hidden;padding:0;max-height:92vh;overflow-y:auto;">' +
        '<div style="padding:18px 24px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
            '<img src="../halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="height:42px;width:auto;object-fit:contain;" />' +
            '<div>' +
              '<h3 style="margin:0;font-size:1.05rem;font-weight:800;color:#0f172a;">INVOICE TRANSAKSI RESMI — ADMIN UGM</h3>' +
              '<p style="margin:2px 0 0;font-size:0.78rem;color:#64748b;">UGM Gajah Madu Indonesia • #' + esc(invNo) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" id="closeAdminInvoiceModalBtn" style="background:transparent;border:none;color:#64748b;cursor:pointer;padding:6px;">✕</button>' +
        '</div>' +

        '<div style="padding:22px 24px;">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;font-size:0.83rem;">' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Detail Invoice</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">No: ' + esc(invNo) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">Waktu: ' + esc(s.updatedAt || 'Hari Ini') + '</div>' +
              '<div style="color:#15803d;font-weight:700;margin-top:2px;">Status: ' + esc(stText) + '</div>' +
              (s.metode_bayar ? '<div style="color:#475569;margin-top:2px;font-size:0.77rem;">Metode: ' + esc(s.metode_bayar) + '</div>' : '') +
            '</div>' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Pembeli / Mitra &amp; ' + (isPickupOrCod ? 'Pengambilan' : 'Tujuan') + '</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">' + esc(s.mitra) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">' + esc(s.destination) + '</div>' +
              '<div style="color:#475569;margin-top:2px;font-size:0.77rem;">' + esc(s.fleet) + '</div>' +
            '</div>' +
          '</div>' +

          '<table style="width:100%;border-collapse:collapse;font-size:0.84rem;margin-bottom:18px;">' +
            '<thead>' +
              '<tr style="background:#f0fdf4;color:#14532d;border-bottom:2px solid #bbf7d0;">' +
                '<th style="text-align:left;padding:10px;">Varietas Mangga</th>' +
                '<th style="text-align:center;padding:10px;">Volume</th>' +
                '<th style="text-align:right;padding:10px;">Harga / Peti</th>' +
                '<th style="text-align:right;padding:10px;">Total Kotor</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              '<tr style="border-bottom:1px solid #e2e8f0;">' +
                '<td style="padding:12px 10px;font-weight:700;color:#0f172a;">' + esc(s.varietyName) + '</td>' +
                '<td style="padding:12px 10px;text-align:center;">' + crates + ' Peti (' + kg + ' Kg)</td>' +
                '<td style="padding:12px 10px;text-align:right;">' + formatRupiah(unitPrice) + '</td>' +
                '<td style="padding:12px 10px;text-align:right;font-weight:700;">' + formatRupiah(gross) + '</td>' +
              '</tr>' +
            '</tbody>' +
          '</table>' +

          '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">' +
            '<div style="display:flex;justify-content:space-between;color:#334155;">' +
              '<span>Total Nilai Transaksi Kotor (100%)</span>' +
              '<strong>' + formatRupiah(gross) + '</strong>' +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;color:#0284c7;">' +
              '<span>Pendapatan Komisi Admin Platform (10%)</span>' +
              '<strong>' + formatRupiah(adminFee) + '</strong>' +
            '</div>' +
            '<div style="border-top:1.5px dashed #cbd5e1;padding-top:10px;margin-top:2px;display:flex;justify-content:space-between;font-size:1.02rem;color:#15803d;font-weight:800;">' +
              '<span>Keuntungan Bersih Mitra (90%)</span>' +
              '<span>' + formatRupiah(mitraNet) + '</span>' +
            '</div>' +
          '</div>' +
          (isPickupOrCod ? cashSectionHtml : '') +
        '</div>' +

        '<div style="padding:14px 24px;border-top:1px solid #f1f5f9;display:flex;justify-content:flex-end;gap:10px;background:#ffffff;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnCancelAdminInvoice">Tutup</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnPrintAdminInvoicePdf">Cetak Invoice (PDF)</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnPrintAdminThermalStruk" style="background:#16a34a;">Cetak Struk Thermal (POS58)</button>' +
        '</div>' +
      '</div>';

    var closeFn = function () { modal.classList.remove('is-open'); };
    document.getElementById('closeAdminInvoiceModalBtn').onclick = closeFn;
    document.getElementById('btnCancelAdminInvoice').onclick = closeFn;
    modal.onclick = function (ev) { if (ev.target === modal) closeFn(); };

    var cashInp = document.getElementById('adminCashPaidInput');
    var changeEl = document.getElementById('adminCashChangePreview');
    var updateCashPreview = function () {
      if (!cashInp || !changeEl) return;
      var paid = Math.max(0, Number(cashInp.value || 0));
      var chg = Math.max(0, paid - gross);
      changeEl.textContent = paid < gross ? ('Kurang ' + formatRupiah(gross - paid)) : formatRupiah(chg);
      changeEl.style.color = paid < gross ? '#dc2626' : '#14532d';
    };
    if (cashInp) {
      cashInp.addEventListener('input', updateCashPreview);
      modal.querySelectorAll('.js-cash-preset').forEach(function (pb) {
        pb.addEventListener('click', function () {
          cashInp.value = pb.getAttribute('data-val');
          updateCashPreview();
        });
      });
    }
    var btnCashSave = document.getElementById('btnSaveAdminCashSettle');
    if (btnCashSave && cashInp) {
      btnCashSave.addEventListener('click', function () {
        var paidVal = Math.max(0, Number(cashInp.value || 0));
        if (paidVal < gross) {
          showToast('Nominal uang tunai masih kurang dari total tagihan (' + formatRupiah(gross) + ').');
          return;
        }
        callBackendApi('/orders/cash-settle', 'POST', {
          pesanan_id: s.pesanan_id || s.db_id || 0,
          no_invoice: invNo,
          uang_tunai: paidVal
        }).then(function (res) {
          if (res && res._error) {
            showToast('Gagal menyimpan pembayaran tunai: ' + res._error);
            return;
          }
          uangTunaiNow = paidVal;
          uangKembalianNow = paidVal - gross;
          isPaidNow = true;
          var badge = document.getElementById('adminCashBadge');
          if (badge) {
            badge.textContent = 'LUNAS';
            badge.style.background = '#dcfce7';
            badge.style.color = '#15803d';
          }
          showToast('Pembayaran Tunai LUNAS! Kembalian <strong>' + formatRupiah(uangKembalianNow) + '</strong> siap dicetak pada struk.');
        });
      });
    }

    function printHtmlInCleanFrame(docHtml, docTitle) {
      var iframe = document.getElementById('adminCleanPrintFrame');
      if (iframe) iframe.remove();
      iframe = document.createElement('iframe');
      iframe.id = 'adminCleanPrintFrame';
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
      document.body.appendChild(iframe);
      var iDoc = iframe.contentWindow.document;
      iDoc.open();
      iDoc.write(docHtml);
      iDoc.close();
      var prevTitle = document.title;
      if (docTitle) document.title = docTitle;
      setTimeout(function () {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(function () {
          document.title = prevTitle;
        }, 500);
      }, 300);
    }

    function buildShopeeStyleA4InvoiceHtml(paidVal, changeVal) {
      var logoAbsUrl = new URL('../halaman-utama/gallery/logo-gajah-madu.png', window.location.href).href;
      var buyerClean = String(s.mitra || 'Pelanggan').replace(/\s*\((ECERAN|GROSIR)\)\s*$/i, '');
      var shipCost = isPickupOrCod ? 0 : Number(s.ongkir || 0);
      var subProd = Number(s.subtotal_produk || (gross - shipCost));
      if (subProd <= 0 || subProd > gross) subProd = Math.max(0, gross - shipCost);
      var svcFee = Math.max(0, gross - subProd - shipCost);
      var kurirRaw = String(s.kurir_company || s.fleet || '').toLowerCase();
      var jasaKirim = isPickupOrCod
        ? 'Ambil di Mitra'
        : (kurirRaw.indexOf('jnt') !== -1 || kurirRaw.indexOf('j&t') !== -1 ? 'J&T'
          : (kurirRaw.indexOf('jne') !== -1 ? 'JNE'
            : (kurirRaw.indexOf('sicepat') !== -1 ? 'SiCepat'
              : (kurirRaw.indexOf('pos') !== -1 ? 'POS' : (s.kurir_company ? String(s.kurir_company).toUpperCase() : 'Kurir UGM')))));
      var metodeClean = isPickupOrCod
        ? 'Tunai (COD Mitra)'
        : String(s.metode_bayar || 'Transfer Online').replace(/\s*Sandbox/gi, '').replace(/Midtrans\s*Snap/gi, 'Transfer Online');
      var tglClean = String(s.updatedAt || '').slice(0, 10) || new Date().toLocaleDateString('id-ID');

      var extraSummaryRows = '';
      if (isPickupOrCod && paidVal > 0) {
        extraSummaryRows =
          '<tr><td style="padding:5px 0;color:#475569;">Tunai Diterima</td><td style="padding:5px 0;text-align:right;font-weight:600;">' + formatRupiah(paidVal) + '</td></tr>' +
          '<tr><td style="padding:5px 0;color:#15803d;font-weight:700;">Uang Kembalian</td><td style="padding:5px 0;text-align:right;color:#15803d;font-weight:800;">' + formatRupiah(changeVal) + '</td></tr>';
      }
      var resiBlock = (!isPickupOrCod && s.resi)
        ? '<div style="margin-top:4px;font-size:12px;color:#334155;"><strong>No. Resi:</strong> ' + esc(s.resi) + '</div>'
        : '';

      return '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
        '<title>Nota Pesanan ' + esc(invNo) + '</title>' +
        '<style>' +
          '@page { size: A4; margin: 16mm 18mm; }' +
          '* { box-sizing: border-box; }' +
          'body { margin:0; font-family: Arial, Helvetica, sans-serif; color:#111827; font-size:12.5px; line-height:1.5; background:#fff; }' +
          '.logo-top { text-align:center; margin-bottom:14px; }' +
          '.logo-top img { height:64px; width:auto; object-fit:contain; }' +
          '.nota-title { font-size:16px; font-weight:600; color:#111827; margin:0 0 12px; }' +
          '.buyer-box { background:#f5f5f5; padding:14px 16px; border-radius:4px; margin-bottom:18px; }' +
          '.buyer-top { display:flex; justify-content:space-between; gap:16px; margin-bottom:8px; }' +
          '.meta-grid { display:grid; grid-template-columns:1.2fr 1fr 1.1fr 1fr; gap:12px; margin-bottom:22px; }' +
          '.meta-lbl { font-weight:700; font-size:12px; color:#111827; margin-bottom:3px; }' +
          '.meta-val { font-size:12px; color:#1f2937; }' +
          '.sec-title { font-weight:700; font-size:13px; margin:0 0 8px; }' +
          'table.items { width:100%; border-collapse:collapse; margin-bottom:14px; }' +
          'table.items th { text-align:left; font-weight:500; color:#374151; font-size:11.5px; padding:8px 6px; border-top:1px solid #e5e7eb; border-bottom:1px solid #e5e7eb; }' +
          'table.items td { padding:10px 6px; border-bottom:1px solid #e5e7eb; vertical-align:top; font-size:12px; }' +
          '.sub-right { text-align:right; margin-bottom:16px; }' +
          '.summary-wrap { display:flex; justify-content:flex-end; margin-bottom:24px; }' +
          '.summary-box { width:320px; background:#f5f5f5; padding:14px 18px; border-radius:4px; }' +
          '.summary-box table { width:100%; border-collapse:collapse; font-size:12px; }' +
          '.total-row td { padding-top:10px; border-top:1px solid #d1d5db; font-size:14.5px; font-weight:700; color:#111827; }' +
          '.footer-note { display:flex; justify-content:flex-end; margin-top:-14px; margin-bottom:26px; }' +
          '.footer-note p { width:320px; font-size:11px; color:#4b5563; margin:0; }' +
          '.company-addr { font-size:11.5px; color:#1f2937; line-height:1.55; }' +
        '</style></head><body>' +
        '<div class="logo-top"><img src="' + logoAbsUrl + '" alt="UGM Gajah Madu" /></div>' +
        '<h1 class="nota-title">Nota Pesanan</h1>' +
        '<div class="buyer-box">' +
          '<div class="buyer-top">' +
            '<div><strong>Nama Pembeli:</strong> ' + esc(buyerClean) + '</div>' +
            '<div><strong>Nama Penjual:</strong> UGM Gajah Madu</div>' +
          '</div>' +
          '<div style="margin-bottom:8px;"><strong>' + (isPickupOrCod ? 'Lokasi Pengambilan:' : 'Alamat Pembeli:') + '</strong><br/>' + esc(s.destination) + '</div>' +
          (s.no_wa ? '<div><strong>No. Handphone Pembeli:</strong> ' + esc(s.no_wa) + '</div>' : '') +
        '</div>' +
        '<div class="meta-grid">' +
          '<div><div class="meta-lbl">No. Pesanan</div><div class="meta-val" style="font-weight:700;">' + esc(invNo) + '</div>' + resiBlock + '</div>' +
          '<div><div class="meta-lbl">Tanggal Transaksi</div><div class="meta-val">' + esc(tglClean) + '</div></div>' +
          '<div><div class="meta-lbl">Metode Pembayaran</div><div class="meta-val">' + esc(metodeClean) + '</div></div>' +
          '<div><div class="meta-lbl">Jasa Kirim</div><div class="meta-val">' + esc(jasaKirim) + '</div></div>' +
        '</div>' +
        '<div class="sec-title">Rincian Pesanan</div>' +
        '<table class="items">' +
          '<thead><tr>' +
            '<th style="width:36px;">No.</th>' +
            '<th>Produk</th>' +
            '<th>Variasi</th>' +
            '<th style="text-align:right;">Harga Produk</th>' +
            '<th style="text-align:center;">Kuantitas</th>' +
            '<th style="text-align:right;">Subtotal</th>' +
          '</tr></thead>' +
          '<tbody><tr>' +
            '<td>1</td>' +
            '<td>' + esc(s.varietyName) + '</td>' +
            '<td>' + kg + ' Kg (' + crates + ' Peti)</td>' +
            '<td style="text-align:right;">' + formatRupiah(Math.round(subProd / crates)) + '</td>' +
            '<td style="text-align:center;">' + crates + '</td>' +
            '<td style="text-align:right;">' + formatRupiah(subProd) + '</td>' +
          '</tr></tbody>' +
        '</table>' +
        '<div class="sub-right">' +
          '<div style="font-size:13.5px;font-weight:700;">Subtotal &nbsp;&nbsp;&nbsp;&nbsp; ' + formatRupiah(subProd) + '</div>' +
          '<div style="font-size:11.5px;font-weight:700;color:#111827;margin-top:2px;">Total Kuantitas (Aktif) ' + crates + ' peti (' + kg + ' Kg)</div>' +
        '</div>' +
        '<div class="summary-wrap"><div class="summary-box"><table>' +
          '<tr><td style="padding:4px 0;color:#374151;">Subtotal Pesanan</td><td style="padding:4px 0;text-align:right;">' + formatRupiah(subProd) + '</td></tr>' +
          '<tr><td style="padding:4px 0;color:#374151;">Subtotal Pengiriman (' + esc(jasaKirim) + ')</td><td style="padding:4px 0;text-align:right;">' + (shipCost === 0 ? 'Gratis' : formatRupiah(shipCost)) + '</td></tr>' +
          (svcFee > 0 ? '<tr><td style="padding:4px 0;color:#374151;">Biaya Layanan</td><td style="padding:4px 0;text-align:right;">' + formatRupiah(svcFee) + '</td></tr>' : '') +
          '<tr class="total-row"><td>Total Pembayaran</td><td style="text-align:right;">' + formatRupiah(gross) + '</td></tr>' +
          extraSummaryRows +
        '</table></div></div>' +
        '<div class="footer-note"><p>Nota pesanan resmi ini diterbitkan secara otomatis oleh sistem UGM Gajah Madu.</p></div>' +
        '<div class="company-addr">' +
          '<strong>UGM Gajah Madu</strong><br/>' +
          'Desa Krasak, Kec. Jatibarang,<br/>' +
          'Kabupaten Indramayu, Jawa Barat 45273' +
        '</div>' +
        '</body></html>';
    }

    function buildThermal58mmPrintHtml(paidVal, changeVal) {
      var logoAbsUrl = new URL('../halaman-utama/gallery/logo-gajah-madu.png', window.location.href).href;
      var buyerClean = String(s.mitra || 'Pelanggan').replace(/\s*\((ECERAN|GROSIR)\)\s*$/i, '');
      var kurirRaw = String(s.kurir_company || s.fleet || '').toLowerCase();
      var expShort = isPickupOrCod
        ? 'Ambil di Mitra'
        : (kurirRaw.indexOf('jnt') !== -1 ? 'J&T' : (kurirRaw.indexOf('jne') !== -1 ? 'JNE' : (kurirRaw.indexOf('sicepat') !== -1 ? 'SiCepat' : 'Kurir')));
      var payRows = isPickupOrCod
        ? ('<div class="row"><span>Tunai</span><span>' + formatRupiah(paidVal) + '</span></div>' +
           '<div class="row"><span>Kembalian</span><span>' + formatRupiah(changeVal) + '</span></div>')
        : ('<div class="row"><span>Via</span><span>' + esc(String(s.metode_bayar || 'Transfer Online').replace(/\s*Sandbox/gi, '')) + '</span></div>');
      var resiRow = isPickupOrCod ? '' : ('<div class="row"><span>No. Resi</span><span>' + esc(s.resi || '-') + '</span></div>');
      return '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Struk ' + esc(invNo) + '</title>' +
        '<style>' +
          '@page { size: 58mm auto; margin: 2mm; }' +
          'body { width:54mm; margin:0 auto; font-family:"Courier New",monospace; font-size:10px; color:#000; line-height:1.35; }' +
          '.c { text-align:center; } .b { font-weight:700; } .d1 { border-top:1px dashed #000; margin:5px 0; } .d2 { border-top:2px double #000; margin:5px 0; }' +
          '.row { display:flex; justify-content:space-between; gap:4px; }' +
          'img { height:32px; object-fit:contain; margin-bottom:2px; }' +
        '</style></head><body>' +
        '<div class="c"><img src="' + logoAbsUrl + '" alt="Logo" /><div class="b">UGM GAJAH MADU</div><div>PUSAT MANGGA SEGAR &amp; GROSIR</div></div>' +
        '<div class="d2"></div>' +
        '<div>No  : ' + esc(invNo) + '</div>' +
        '<div>Tgl : ' + esc(s.updatedAt || 'Hari Ini') + '</div>' +
        '<div>Plg : ' + esc(buyerClean) + '</div>' +
        '<div>Sts : <span class="b">' + (isPaidNow || !isPickupOrCod ? 'LUNAS' : 'BAYAR DI MITRA') + '</span></div>' +
        '<div class="d1"></div>' +
        '<div class="b">' + esc(s.varietyName) + '</div>' +
        '<div class="row"><span>' + crates + ' Peti (' + kg + ' Kg)</span><span>' + formatRupiah(gross) + '</span></div>' +
        '<div class="d1"></div>' +
        '<div class="row"><span>Ongkir (' + esc(expShort) + ')</span><span>' + (isPickupOrCod || !s.ongkir ? 'GRATIS' : formatRupiah(s.ongkir)) + '</span></div>' +
        '<div class="row b"><span>TOTAL HARGA</span><span>' + formatRupiah(gross) + '</span></div>' +
        payRows + resiRow +
        '<div class="d2"></div>' +
        '<div>' + (isPickupOrCod ? 'Ambil : Lokasi Mitra (Desa Krasak, Jatibarang)' : ('Kirim : ' + esc(s.destination))) + '</div>' +
        '<div class="d1"></div>' +
        '<div class="c b">TERIMA KASIH<br/>SELAMAT BELANJA KEMBALI</div>' +
        '</body></html>';
    }

    document.getElementById('btnPrintAdminInvoicePdf').onclick = function () {
      var paidForPrint = cashInp ? Math.max(0, Number(cashInp.value || 0)) : uangTunaiNow;
      var changeForPrint = isPickupOrCod && paidForPrint >= gross ? (paidForPrint - gross) : uangKembalianNow;
      printHtmlInCleanFrame(buildShopeeStyleA4InvoiceHtml(paidForPrint, changeForPrint), 'Nota-Pesanan-' + invNo);
    };
    function openAdminThermalReceiptPopup(paidForPrint, changeForPrint) {
      var logoAbsUrl = new URL('../halaman-utama/gallery/logo-gajah-madu.png', window.location.href).href;
      var buyerClean = String(s.mitra || 'Pelanggan').replace(/\s*\((ECERAN|GROSIR)\)\s*$/i, '');
      var kurirRaw = String(s.kurir_company || s.fleet || '').toLowerCase();
      var expShort = isPickupOrCod
        ? 'Ambil di Mitra'
        : (kurirRaw.indexOf('jnt') !== -1 || kurirRaw.indexOf('j&t') !== -1 ? 'J&T'
          : (kurirRaw.indexOf('jne') !== -1 ? 'JNE'
            : (kurirRaw.indexOf('sicepat') !== -1 ? 'SiCepat'
              : (kurirRaw.indexOf('pos') !== -1 ? 'POS' : 'Kurir'))));
      var shipCost = isPickupOrCod ? 0 : Number(s.ongkir || 0);
      var subProd = Number(s.subtotal_produk || (gross - shipCost));
      if (subProd <= 0 || subProd > gross) subProd = Math.max(0, gross - shipCost);
      var svcFee = Math.max(0, gross - subProd - shipCost);
      var statusLabel = (isPaidNow || !isPickupOrCod) ? 'LUNAS' : 'BAYAR DI MITRA';
      var payRowsHtml = isPickupOrCod
        ? ('<div style="display:flex;justify-content:space-between;"><span>Tunai</span><span>' + formatRupiah(paidForPrint) + '</span></div>' +
           '<div style="display:flex;justify-content:space-between;font-weight:700;"><span>Kembalian</span><span>' + formatRupiah(changeForPrint) + '</span></div>')
        : ('<div style="display:flex;justify-content:space-between;"><span>Via</span><span>' + esc(String(s.metode_bayar || 'Transfer Online').replace(/\s*Sandbox/gi, '').replace(/Midtrans\s*Snap/gi, 'Transfer Online')) + '</span></div>');
      var resiRowHtml = isPickupOrCod
        ? ''
        : ('<div style="display:flex;justify-content:space-between;"><span>No. Resi</span><span>' + esc(s.resi || '-') + '</span></div>');

      var pop = document.getElementById('adminThermalReceiptPopup');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 'adminThermalReceiptPopup';
        pop.className = 'modal-backdrop';
        pop.style.zIndex = '10050';
        document.body.appendChild(pop);
      }

      pop.innerHTML =
        '<div class="modal-card" style="max-width:390px;width:100%;border-radius:18px;background:#f1f5f9;border:1px solid #cbd5e1;box-shadow:0 25px 50px rgba(15,23,42,0.28);overflow:hidden;padding:0;">' +
          '<div style="padding:12px 18px;background:#ffffff;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">' +
            '<strong style="font-size:0.9rem;color:#0f172a;display:inline-flex;align-items:center;gap:6px;"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.2"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>Preview Struk 58mm</strong>' +
            '<button type="button" id="closeThermalPopBtn" style="background:none;border:none;font-size:1.2rem;color:#64748b;cursor:pointer;line-height:1;">✕</button>' +
          '</div>' +
          '<div style="padding:16px;max-height:70vh;overflow-y:auto;">' +
            '<div style="width:100%;max-width:300px;margin:0 auto;background:#ffffff;padding:16px 14px;border-radius:6px;box-shadow:0 4px 16px rgba(15,23,42,0.1);font-family:\'Courier New\',Courier,monospace;font-size:12px;color:#0f172a;line-height:1.45;border-bottom:4px dashed #cbd5e1;">' +
              '<div style="text-align:center;margin-bottom:6px;">' +
                '<img src="' + logoAbsUrl + '" alt="Logo Gajah Madu" style="height:40px;width:auto;object-fit:contain;margin-bottom:4px;" />' +
                '<div style="font-weight:800;font-size:13.5px;letter-spacing:0.5px;">UGM GAJAH MADU</div>' +
                '<div style="font-size:10.5px;">PUSAT MANGGA SEGAR &amp; GROSIR</div>' +
              '</div>' +
              '<div style="border-top:2px double #0f172a;margin:8px 0;"></div>' +
              '<div>No  : ' + esc(invNo) + '</div>' +
              '<div>Tgl : ' + esc(s.updatedAt || 'Hari Ini') + '</div>' +
              '<div>Plg : ' + esc(buyerClean) + '</div>' +
              '<div>Sts : <strong>' + statusLabel + '</strong></div>' +
              '<div style="border-top:1px dashed #334155;margin:8px 0;"></div>' +
              '<div style="font-weight:700;">' + esc(s.varietyName) + '</div>' +
              '<div style="display:flex;justify-content:space-between;"><span>&nbsp;&nbsp;' + crates + ' Peti (' + kg + ' Kg)</span><span>' + formatRupiah(subProd) + '</span></div>' +
              '<div style="border-top:1px dashed #334155;margin:8px 0;"></div>' +
              '<div style="display:flex;justify-content:space-between;"><span>Subtotal (' + kg + ' Kg)</span><span>' + formatRupiah(subProd) + '</span></div>' +
              '<div style="display:flex;justify-content:space-between;"><span>Ongkir (' + esc(expShort) + ')</span><span>' + (shipCost === 0 ? 'GRATIS' : formatRupiah(shipCost)) + '</span></div>' +
              (svcFee > 0 ? '<div style="display:flex;justify-content:space-between;"><span>Layanan &amp; QC</span><span>' + formatRupiah(svcFee) + '</span></div>' : '') +
              '<div style="border-top:1px dashed #334155;margin:8px 0;"></div>' +
              '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:13px;"><span>TOTAL HARGA</span><span>' + formatRupiah(gross) + '</span></div>' +
              payRowsHtml +
              resiRowHtml +
              '<div style="border-top:2px double #0f172a;margin:8px 0;"></div>' +
              '<div style="font-size:11px;">' + (isPickupOrCod ? 'Ambil : Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273' : ('Kirim : ' + esc(s.destination))) + '</div>' +
              '<div style="border-top:1px dashed #334155;margin:8px 0;"></div>' +
              '<div style="text-align:center;font-weight:700;font-size:11px;">TERIMA KASIH ATAS KUNJUNGAN<br/>SELAMAT BELANJA KEMBALI<br/>GARANSI MUTU MANGGA 100%</div>' +
            '</div>' +
          '</div>' +
          '<div style="padding:12px 16px;background:#ffffff;border-top:1px solid #e2e8f0;display:grid;gap:8px;">' +
            '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">' +
                '<span style="font-size:0.74rem;font-weight:700;color:#334155;">Status Printer</span>' +
                '<span id="adminPrinterLiveBadge" style="font-size:0.71rem;font-weight:700;padding:2px 8px;border-radius:99px;background:#fef3c7;color:#92400e;">Belum Terhubung</span>' +
              '</div>' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-outline btn-xs" id="btnAdminConnectUsb" style="flex:1;justify-content:center;font-size:0.72rem;padding:4px 6px;display:inline-flex;align-items:center;gap:4px;"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg>USB</button>' +
                '<button type="button" class="btn btn-outline btn-xs" id="btnAdminConnectBt" style="flex:1;justify-content:center;font-size:0.72rem;padding:4px 6px;display:inline-flex;align-items:center;gap:4px;"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m7 7 10 10-5 5V2l5 5L7 17"/></svg>Bluetooth</button>' +
                '<button type="button" class="btn btn-outline btn-xs" id="btnAdminConnectSerial" style="flex:1;justify-content:center;font-size:0.72rem;padding:4px 6px;display:inline-flex;align-items:center;gap:4px;"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Serial/COM</button>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnDoUsbThermalPrint" style="background:#16a34a;width:100%;justify-content:center;display:inline-flex;align-items:center;gap:6px;"><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>Cetak ke Printer Thermal (58mm)</button>' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" class="btn btn-outline btn-sm" id="btnDoBrowserStrukPrint" style="flex:1;justify-content:center;">Print / Simpan PDF 58mm</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="btnCancelThermalPop">Tutup</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      var closePop = function () { pop.classList.remove('is-open'); };
      document.getElementById('closeThermalPopBtn').onclick = closePop;
      document.getElementById('btnCancelThermalPop').onclick = closePop;
      pop.onclick = function (ev) { if (ev.target === pop) closePop(); };

      var liveBadge = document.getElementById('adminPrinterLiveBadge');
      var syncAdminPrinterBadge = function (st) {
        if (!liveBadge) return;
        if (st && st.connected) {
          liveBadge.style.background = '#dcfce7';
          liveBadge.style.color = '#15803d';
          liveBadge.textContent = 'Terhubung: ' + (st.name || st.transport.toUpperCase());
        } else {
          liveBadge.style.background = '#fef3c7';
          liveBadge.style.color = '#92400e';
          liveBadge.textContent = 'Belum Terhubung (Klik USB / BT)';
        }
      };
      if (window.UGMThermalPrinter) {
        syncAdminPrinterBadge(window.UGMThermalPrinter.getStatus());
        window.UGMThermalPrinter.onStatusChange(syncAdminPrinterBadge);
      }

      var bindConnectBtn = function (id, methodName, label) {
        var btn = document.getElementById(id);
        if (!btn) return;
        btn.onclick = function () {
          if (!window.UGMThermalPrinter) {
            showToast('Modul printer browser tidak termuat.');
            return;
          }
          window.UGMThermalPrinter[methodName]()
            .then(function (info) {
              showToast('Printer ' + label + ' terhubung: <strong>' + esc(info.name || label) + '</strong>');
            })
            .catch(function (err) {
              if (err && err.name === 'NotFoundError') return;
              showToast((err && err.message) ? err.message : ('Gagal menghubungkan printer ' + label));
            });
        };
      };
      bindConnectBtn('btnAdminConnectUsb', 'connectUsb', 'USB');
      bindConnectBtn('btnAdminConnectBt', 'connectBluetooth', 'Bluetooth');
      bindConnectBtn('btnAdminConnectSerial', 'connectSerial', 'Serial/COM');

      document.getElementById('btnDoBrowserStrukPrint').onclick = function () {
        printHtmlInCleanFrame(buildThermal58mmPrintHtml(paidForPrint, changeForPrint), 'Struk-' + invNo);
      };

      document.getElementById('btnDoUsbThermalPrint').onclick = function () {
        var payload = {
          invoiceNo: invNo,
          createdAt: s.updatedAt || 'Hari Ini',
          buyerName: buyerClean,
          buyerAddress: isPickupOrCod ? 'Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273' : s.destination,
          buyerCity: '',
          statusText: statusLabel,
          courierShort: expShort,
          paymentChannel: String(s.metode_bayar || 'Transfer Online').replace(/\s*Sandbox/gi, '').replace(/Midtrans\s*Snap/gi, 'Transfer Online'),
          isPickupOrCash: isPickupOrCod,
          cashPaid: isPickupOrCod ? paidForPrint : 0,
          cashChange: changeForPrint,
          resi: isPickupOrCod ? '' : (s.resi || '-'),
          items: [{
            name: s.varietyName,
            packLabel: '10 Kg/Peti',
            qty: crates,
            unitPrice: unitPrice
          }],
          totalKg: kg,
          subtotalProducts: subProd,
          wholesaleDisc: 0,
          shippingCost: shipCost,
          serviceFee: svcFee,
          grandTotal: gross
        };

        if (window.UGMThermalPrinter && window.UGMThermalPrinter.getStatus().connected) {
          window.UGMThermalPrinter.printReceipt(payload)
            .then(function (res) {
              showToast('Struk <strong>' + esc(invNo) + '</strong> berhasil dicetak ke ' + esc(res.printer || 'Printer Thermal') + '!');
            })
            .catch(function (err) {
              showToast((err && err.message) || 'Gagal cetak langsung, membuka dialog cetak...');
              printHtmlInCleanFrame(buildThermal58mmPrintHtml(paidForPrint, changeForPrint), 'Struk-' + invNo);
            });
          return;
        }

        fetch(API_BASE + '/printers/print-thermal', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (res && res.ok) {
              showToast('Struk <strong>' + esc(invNo) + '</strong> berhasil dicetak ke ' + (res.printer || 'POS58 Printer') + '!');
            } else {
              printHtmlInCleanFrame(buildThermal58mmPrintHtml(paidForPrint, changeForPrint), 'Struk-' + invNo);
            }
          })
          .catch(function () {
            printHtmlInCleanFrame(buildThermal58mmPrintHtml(paidForPrint, changeForPrint), 'Struk-' + invNo);
          });
      };

      pop.classList.add('is-open');
    }

    document.getElementById('btnPrintAdminThermalStruk').onclick = function () {
      var paidForPrint = cashInp ? Math.max(gross, Number(cashInp.value || gross)) : (uangTunaiNow || gross);
      var changeForPrint = isPickupOrCod ? Math.max(0, paidForPrint - gross) : 0;
      openAdminThermalReceiptPopup(paidForPrint, changeForPrint);
    };

    modal.classList.add('is-open');
  }

  // ==========================================
  // 5. RENDER PENCATATAN OTOMATIS (AUTO-LEDGER)
  // ==========================================
  function renderAutoLedger() {
    var tbody = document.getElementById('autoLedgerTableBody');
    if (!tbody) return;

    var ledgerQuery = (document.getElementById('ledgerSearchInput').value || '').toLowerCase().trim();
    var globalQuery = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var activeQuery = ledgerQuery || globalQuery;

    var filtered = state.autoLedger.filter(function (item) {
      var matchCat = currentLedgerCategoryFilter === 'all' || item.category === currentLedgerCategoryFilter;
      var matchSearch = !activeQuery ||
        item.id.toLowerCase().indexOf(activeQuery) !== -1 ||
        item.description.toLowerCase().indexOf(activeQuery) !== -1 ||
        item.trigger.toLowerCase().indexOf(activeQuery) !== -1;
      return matchCat && matchSearch;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Tidak ada catatan otomatis pada filter ini.</td></tr>';
      return;
    }

    var catBadgeMap = {
      penjualan: '<span class="badge badge-green">Penjualan &amp; Pendapatan</span>',
      pengiriman: '<span class="badge badge-purple">Pengiriman Barang</span>',
      verifikasi: '<span class="badge badge-yellow">Verifikasi Mitra</span>',
      login: '<span class="badge badge-blue">Aktivitas Login</span>'
    };

    tbody.innerHTML = filtered.map(function (item) {
      var badge = catBadgeMap[item.category] || '<span class="badge badge-gray">Sistem</span>';
      var amountClass = item.isPositive ? 'amount-positive' : 'amount-neutral';

      return (
        '<tr>' +
          '<td><span class="ledger-code">' + item.id + '</span></td>' +
          '<td style="white-space:nowrap;font-size:0.78rem;color:var(--text-secondary);">' + item.timestamp + '</td>' +
          '<td>' + badge + '</td>' +
          '<td style="max-width:440px;">' + item.description + '</td>' +
          '<td style="white-space:nowrap;"><span class="' + amountClass + '">' + item.amountText + '</span></td>' +
          '<td><span class="doc-tag verified"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' + item.trigger + '</span></td>' +
        '</tr>'
      );
    }).join('');
  }

  // ==========================================
  // 0. RENDER KELOLA PRODUK MANGGA (CRUD MYSQL)
  // ==========================================
  function renderProductsTable() {
    var tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    var qInput = document.getElementById('productSearchInput');
    var prodQuery = (qInput ? qInput.value : '').toLowerCase().trim();
    var globalQuery = (document.getElementById('globalSearchInput') ? document.getElementById('globalSearchInput').value : '').toLowerCase().trim();
    var q = prodQuery || globalQuery;

    var list = (state.varieties || []).filter(function (p) {
      if (!q) return true;
      return (p.name || '').toLowerCase().indexOf(q) !== -1 ||
             (p.origin || '').toLowerCase().indexOf(q) !== -1 ||
             (p.grade || '').toLowerCase().indexOf(q) !== -1;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:2rem;">Belum ada produk di database. Klik <strong>+ Tambah Produk</strong> untuk menambahkan produk mangga pertama Anda.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (p) {
      var rawImg = (p.gambar && String(p.gambar).trim() !== '') ? String(p.gambar).trim() : '';
      var adminImg = rawImg;
      if (rawImg.indexOf('/halaman-utama/gallery/') === 0) {
        adminImg = '../halaman-utama/gallery/' + rawImg.slice('/halaman-utama/gallery/'.length);
      } else if (rawImg.indexOf('../gallery/') === 0) {
        adminImg = '../halaman-utama/gallery/' + rawImg.slice('../gallery/'.length);
      } else if (rawImg.indexOf('/storage/uploads/') === 0 && window.location.port === '5500') {
        adminImg = 'http://' + (window.location.hostname || 'localhost') + ':5000' + rawImg;
      }
      var imgHtml = adminImg
        ? '<img src="' + adminImg + '" alt="' + p.name + '" style="width:44px;height:44px;border-radius:8px;object-fit:cover;border:1px solid #e2e8f0;flex-shrink:0;" />'
        : '<div class="user-avatar" style="width:44px;height:44px;border-radius:8px;font-size:1.1rem;"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg></div>';
      var stokKg = Number(p.stok_kg || 0);
      var beratPeti = Math.max(1, Number(p.berat_per_peti || 10));
      var stokPeti = Math.floor(stokKg / beratPeti);
      var stokBadge = stokKg <= 0
        ? '<span class="badge badge-red">Habis</span>'
        : (stokKg < 100 ? '<span class="badge badge-yellow">' + stokKg.toLocaleString('id-ID') + ' Kg</span>' : '<span class="badge badge-green">' + stokKg.toLocaleString('id-ID') + ' Kg</span>');

      return (
        '<tr>' +
          '<td>' +
            '<div class="user-cell">' +
              imgHtml +
              '<div>' +
                '<div class="user-info-main">' + p.name + '</div>' +
                '<div class="user-info-sub">' + (p.origin || '-') + ' • ' + (p.kategori || 'premium') + '</div>' +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + (p.grade || 'Grade A') + '</div>' +
            '<div class="user-info-sub">' + (p.brix || '-') + '</div>' +
          '</td>' +
          '<td>' +
            stokBadge +
            '<div class="user-info-sub">' + stokPeti + ' Peti (' + beratPeti + ' Kg/peti)</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">Eceran: ' + formatRupiah(p.harga_eceran || 0) + '/kg</div>' +
            '<div class="user-info-sub">Grosir: ' + formatRupiah(p.harga_grosir || 0) + '/kg</div>' +
          '</td>' +
          '<td><strong>' + formatRupiah(p.pricePerCrate || 0) + '</strong></td>' +
          '<td>' + Number(p.cratesSold || 0).toLocaleString('id-ID') + ' Peti</td>' +
          '<td>' +
            '<div class="row-actions">' +
              '<button class="btn btn-outline btn-xs" data-action="edit-product" data-id="' + p.id_produk + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-product" data-id="' + p.id_produk + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function populateOrderVarietyOptions() {
    var selectEl = document.getElementById('orderVariety');
    if (!selectEl) return;
    var list = state.varieties || [];
    if (!list.length) {
      selectEl.innerHTML = '<option value="" data-price="0">-- Belum ada produk (Tambahkan di menu Produk) --</option>';
      return;
    }
    var prevVal = selectEl.value;
    selectEl.innerHTML = list.map(function (v) {
      return '<option value="' + v.id_produk + '" data-price="' + (v.pricePerCrate || 0) + '" data-name="' + v.name + '">' +
        v.name + ' (' + formatRupiah(v.pricePerCrate || 0) + '/peti • Stok ' + (v.stok_kg || 0) + ' Kg)</option>';
    }).join('');
    if (prevVal && selectEl.querySelector('option[value="' + prevVal + '"]')) {
      selectEl.value = prevVal;
    }
  }

  function openProductModal(produkId) {
    var modal = document.getElementById('productModal');
    var form = document.getElementById('productForm');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('prodEditId').value = '';
    document.getElementById('productModalTitle').textContent = 'Tambah Produk Mangga Baru';
    document.getElementById('submitProductBtn').textContent = 'Simpan Produk';

    if (produkId) {
      var prod = (state.varieties || []).find(function (p) { return String(p.id_produk) === String(produkId); });
      if (prod) {
        document.getElementById('prodEditId').value = prod.id_produk;
        document.getElementById('productModalTitle').textContent = 'Edit Produk: ' + prod.name;
        document.getElementById('submitProductBtn').textContent = 'Simpan Perubahan';
        document.getElementById('prodName').value = prod.name || '';
        document.getElementById('prodOrigin').value = prod.origin || '';
        document.getElementById('prodGrade').value = prod.grade || 'Grade A';
        document.getElementById('prodBrix').value = prod.brix || '16 - 18° Brix';
        document.getElementById('prodKategori').value = prod.kategori || 'premium';
        document.getElementById('prodStokKg').value = prod.stok_kg || 0;
        document.getElementById('prodHargaEceran').value = prod.harga_eceran || 0;
        document.getElementById('prodHargaGrosir').value = prod.harga_grosir || 0;
        document.getElementById('prodHargaPeti').value = prod.pricePerCrate || 0;
        document.getElementById('prodBeratPeti').value = prod.berat_per_peti || 10;
        document.getElementById('prodDeskripsi').value = prod.deskripsi || '';
        document.getElementById('prodGambarUrl').value = prod.gambar || '';
      }
    }
    modal.classList.add('is-open');
  }

  function deleteProduct(produkId) {
    if (!confirm('Hapus produk ini dari database? Produk juga akan hilang dari Katalog & Beranda.')) return;
    callBackendApi('/produk/' + produkId, 'DELETE').then(function (res) {
      if (res && res._error) {
        showToast('Gagal menghapus produk: ' + res._error);
      } else {
        showToast('Produk berhasil dihapus dari database!');
      }
    });
  }

  function openUserModal(userId) {
    var modal = document.getElementById('userModal');
    var form = document.getElementById('userForm');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('userEditId').value = '';
    document.getElementById('userModalTitle').textContent = 'Tambah Pengguna Baru';

    if (userId) {
      var usr = (state.recentUsers || []).find(function (u) { return String(u.id_pengguna) === String(userId); });
      if (usr) {
        document.getElementById('userEditId').value = usr.id_pengguna;
        document.getElementById('userModalTitle').textContent = 'Edit User: ' + usr.name;
        document.getElementById('userNama').value = usr.name || '';
        document.getElementById('userEmail').value = usr.email || '';
        document.getElementById('userNoWa').value = usr.no_wa || '';
        document.getElementById('userKota').value = (usr.device || '').replace(/^MySQL Native Session •\s*/, '') || '';
        document.getElementById('userRole').value = usr.role === 'mitra-grosir' ? 'mitra' : (usr.role === 'admin' ? 'admin' : 'user');
        document.getElementById('userStatus').value = usr.status === 'online' ? 'aktif' : 'nonaktif';
      }
    }
    modal.classList.add('is-open');
  }

  function deleteUser(userId) {
    if (!confirm('Hapus akun pengguna ini dari database?')) return;
    callBackendApi('/users/' + userId, 'DELETE').then(function (res) {
      if (res && res._error) {
        showToast('Gagal menghapus user: ' + res._error);
      } else {
        showToast('Pengguna berhasil dihapus!');
      }
    });
  }

  function deleteMitra(mitraId) {
    if (!confirm('Hapus data mitra ini dari database?')) return;
    callBackendApi('/mitra/' + mitraId, 'DELETE').then(function (res) {
      if (res && res._error) {
        showToast('Gagal menghapus mitra: ' + res._error);
      } else {
        showToast('Data mitra berhasil dihapus!');
      }
    });
  }

  // Render seluruh komponen sekaligus
  function renderAll() {
    renderKPIs();
    renderProductsTable();
    populateOrderVarietyOptions();
    renderRevenueChart();
    renderVarietySales();
    renderRecentUsers();
    renderMitraVerification();
    renderShipments();
    renderAutoLedger();
  }

  // ==========================================
  // MODAL INPUT ORDER BARU & SIMULASI OTOMATIS
  // ==========================================
  function updateOrderModalPreview() {
    var selectEl = document.getElementById('orderVariety');
    var cratesEl = document.getElementById('orderCrates');
    if (!selectEl || !cratesEl) return;

    var selectedOpt = selectEl.options[selectEl.selectedIndex];
    var unitPrice = Number(selectedOpt.getAttribute('data-price') || 320000);
    var crates = Math.max(1, Number(cratesEl.value || 1));
    var totalKg = crates * 10;
    var totalTons = (totalKg / 1000).toFixed(2).replace('.', ',');
    var totalPrice = crates * unitPrice;

    document.getElementById('calcWeightPreview').textContent =
      crates + ' Peti (' + totalKg.toLocaleString('id-ID') + ' Kg / ' + totalTons + ' Ton)';
    document.getElementById('calcUnitPricePreview').textContent =
      formatRupiah(unitPrice) + ' / peti';
    document.getElementById('calcTotalPreview').textContent =
      formatRupiah(totalPrice);
  }

  function processNewOrderAndShipment(orderData) {
    if (!orderData.varietyId) {
      showToast('Pilih varietas produk terlebih dahulu (tambahkan produk di menu Produk jika masih kosong).');
      return;
    }
    callBackendApi('/orders', 'POST', {
      produk_id: Number(orderData.varietyId),
      varietyId: orderData.varietyId,
      mitra: orderData.mitra,
      destination: orderData.destination,
      alamat_tujuan: orderData.destination,
      crates: orderData.crates,
      jumlah_kg: orderData.crates * 10,
      fleet: orderData.fleet,
      status: orderData.status
    }).then(function (res) {
      if (res && res._error) {
        showToast('Gagal menyimpan pesanan: ' + res._error);
      } else {
        showToast('<strong>Pesanan &amp; Surat Jalan Berhasil Disimpan ke Database!</strong>');
      }
    });
  }

  // ==========================================
  // EVENT LISTENERS & INITIALIZATION
  // ==========================================
  function initNavigationAndFilters() {
    // Sidebar View Switching
    var navBtns = document.querySelectorAll('.nav-item-btn[data-view]');
    var sections = document.querySelectorAll('.view-section');
    var viewTitles = {
      all: 'Dashboard',
      produk: 'Kelola Produk',
      revenue: 'Penjualan',
      users: 'Users',
      mitra: 'Verifikasi Mitra',
      shipments: 'Pengiriman',
      ledger: 'Log Sistem'
    };

    function switchView(viewKey) {
      navBtns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-view') === viewKey);
      });

      // Tampilkan KPI cards hanya di menu "Dashboard" (all)
      document.querySelectorAll('.overview-only').forEach(function (el) {
        if (el.classList.contains('automation-banner')) {
          el.style.display = 'none';
        } else {
          el.style.display = viewKey === 'all' ? '' : 'none';
        }
      });

      // Pada menu "Dashboard" (all) dan "Penjualan" (revenue), tampilkan juga tabel Transaksi Terbaru & Invoice (shipments)
      sections.forEach(function (sec) {
        var secName = sec.getAttribute('data-section');
        if (viewKey === 'all') {
          sec.style.display = (secName === 'shipments') ? '' : 'none';
        } else if (viewKey === 'revenue') {
          sec.style.display = (secName === 'revenue' || secName === 'shipments') ? '' : 'none';
        } else {
          sec.style.display = (secName === viewKey) ? '' : 'none';
        }
      });

      var gridUsersMitra = document.getElementById('gridUsersMitra');
      if (gridUsersMitra) {
        if (viewKey === 'users' || viewKey === 'mitra') {
          gridUsersMitra.style.display = 'grid';
          gridUsersMitra.style.gridTemplateColumns = '1fr';
        } else {
          gridUsersMitra.style.display = 'none';
        }
      }

      var titleEl = document.getElementById('topbarViewTitle');
      if (titleEl && viewTitles[viewKey]) {
        titleEl.textContent = viewTitles[viewKey];
      }
      var bcEl = document.getElementById('softBreadcrumbCurrent');
      if (bcEl && viewTitles[viewKey]) {
        bcEl.textContent = viewTitles[viewKey];
      }
      document.getElementById('adminSidebar').classList.remove('is-open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    switchView('all');

    navBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-view'));
      });
    });

    // KPI Card Click Jump
    document.querySelectorAll('.kpi-card[data-jump]').forEach(function (card) {
      card.addEventListener('click', function () {
        var target = card.getAttribute('data-jump');
        if (target) switchView(target);
      });
    });

    // Mobile Sidebar Toggle
    var mobileMenuBtn = document.getElementById('mobileMenuBtn');
    var sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
    var sidebar = document.getElementById('adminSidebar');
    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', function () {
        sidebar.classList.add('is-open');
      });
    }
    if (sidebarCloseBtn && sidebar) {
      sidebarCloseBtn.addEventListener('click', function () {
        sidebar.classList.remove('is-open');
      });
    }

    // Chart Period Filter
    document.querySelectorAll('#chartPeriodFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#chartPeriodFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentChartPeriod = pill.getAttribute('data-period');
        renderRevenueChart();
      });
    });

    // User Role Filter
    document.querySelectorAll('#userRoleFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#userRoleFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentUserRoleFilter = pill.getAttribute('data-role');
        renderRecentUsers();
      });
    });

    // Mitra Status Filter
    document.querySelectorAll('#mitraStatusFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#mitraStatusFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentMitraStatusFilter = pill.getAttribute('data-status');
        renderMitraVerification();
      });
    });

    // Shipment Status Filter
    document.querySelectorAll('#shipmentStatusFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#shipmentStatusFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentShipmentStatusFilter = pill.getAttribute('data-shipstatus');
        renderShipments();
      });
    });

    // Ledger Category Filter
    document.querySelectorAll('#ledgerCategoryFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#ledgerCategoryFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentLedgerCategoryFilter = pill.getAttribute('data-cat');
        renderAutoLedger();
      });
    });

    // Search Inputs
    ['globalSearchInput', 'productSearchInput', 'userSearchInput', 'shipmentSearchInput', 'ledgerSearchInput'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', function () {
          renderProductsTable();
          renderRecentUsers();
          renderMitraVerification();
          renderShipments();
          renderAutoLedger();
        });
      }
    });
  }

  function initInteractiveActions() {
    // Delegated clicks for Mitra Verification & Shipment Status buttons
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;

      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');

      if (action === 'verify-mitra') {
        handleMitraAction(id, 'verified');
      } else if (action === 'reject-mitra') {
        handleMitraAction(id, 'rejected');
      } else if (action === 'detail-mitra') {
        openMitraDetailModal(id);
      } else if (action === 'delete-mitra') {
        deleteMitra(id);
      } else if (action === 'advance-shipment') {
        advanceShipmentStatus(id);
      } else if (action === 'open-admin-invoice') {
        openAdminInvoiceModal(id);
      } else if (action === 'edit-product') {
        openProductModal(id);
      } else if (action === 'delete-product') {
        deleteProduct(id);
      } else if (action === 'edit-user') {
        openUserModal(id);
      } else if (action === 'delete-user') {
        deleteUser(id);
      }
    });

    var refreshTrxBtn = document.getElementById('refreshAdminTrxBtn');
    if (refreshTrxBtn) {
      refreshTrxBtn.addEventListener('click', function () {
        callBackendApi('/dashboard', 'GET');
        showToast('Daftar transaksi &amp; invoice terbaru berhasil dimuat ulang!');
      });
    }

    window.addEventListener('focus', function () {
      callBackendApi('/dashboard', 'GET');
    });
    window.addEventListener('storage', function (ev) {
      if (!ev || ev.key === STORAGE_KEY) {
        state = loadState();
        renderAll();
      }
    });

    // Close Mitra Detail Modal
    var closeMitraBtn = document.getElementById('closeMitraModalBtn');
    if (closeMitraBtn) {
      closeMitraBtn.addEventListener('click', function () {
        document.getElementById('mitraDetailModal').classList.remove('is-open');
      });
    }

    // Open & Close New Order Modal
    var orderModal = document.getElementById('newOrderModal');
    var openOrderBtns = [
      document.getElementById('openNewOrderModalBtn'),
      document.getElementById('addShipmentQuickBtn')
    ];
    openOrderBtns.forEach(function (b) {
      if (b) {
        b.addEventListener('click', function () {
          updateOrderModalPreview();
          orderModal.classList.add('is-open');
        });
      }
    });

    ['closeOrderModalBtn', 'cancelOrderModalBtn'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) {
        b.addEventListener('click', function () {
          orderModal.classList.remove('is-open');
        });
      }
    });

    // Live calculation inside Order Modal
    var orderVariety = document.getElementById('orderVariety');
    var orderCrates = document.getElementById('orderCrates');
    if (orderVariety) orderVariety.addEventListener('change', updateOrderModalPreview);
    if (orderCrates) orderCrates.addEventListener('input', updateOrderModalPreview);

    // Submit New Order Form
    var orderForm = document.getElementById('newOrderForm');
    if (orderForm) {
      orderForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var mitraName = document.getElementById('orderMitraName').value.trim();
        var destination = document.getElementById('orderDestination').value.trim();
        var varietyId = document.getElementById('orderVariety').value;
        var crates = Math.max(1, Number(document.getElementById('orderCrates').value || 10));
        var fleet = document.getElementById('orderFleet').value;
        var initialStatus = document.getElementById('orderInitialStatus').value;

        processNewOrderAndShipment({
          mitra: mitraName,
          destination: destination,
          varietyId: varietyId,
          crates: crates,
          fleet: fleet,
          status: initialStatus
        });

        orderForm.reset();
        document.getElementById('orderCrates').value = 25;
        orderModal.classList.remove('is-open');
      });
    }

    // === MODAL PRODUK (CREATE / EDIT PRODUK MANGGA) ===
    var productModal = document.getElementById('productModal');
    ['openNewProductModalBtn', 'bannerAddProductBtn'].forEach(function (btnId) {
      var b = document.getElementById(btnId);
      if (b) {
        b.addEventListener('click', function () {
          openProductModal(null);
        });
      }
    });
    ['closeProductModalBtn', 'cancelProductModalBtn'].forEach(function (btnId) {
      var b = document.getElementById(btnId);
      if (b && productModal) {
        b.addEventListener('click', function () {
          productModal.classList.remove('is-open');
        });
      }
    });
    var productForm = document.getElementById('productForm');
    if (productForm) {
      productForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var editId = document.getElementById('prodEditId').value.trim();
        var fd = new FormData();
        fd.append('nama_varietas', document.getElementById('prodName').value.trim());
        fd.append('asal', document.getElementById('prodOrigin').value.trim());
        fd.append('grade', document.getElementById('prodGrade').value);
        fd.append('brix', document.getElementById('prodBrix').value.trim());
        fd.append('kategori', document.getElementById('prodKategori').value);
        fd.append('stok_kg', document.getElementById('prodStokKg').value);
        fd.append('harga_eceran', document.getElementById('prodHargaEceran').value);
        fd.append('harga_grosir', document.getElementById('prodHargaGrosir').value);
        fd.append('harga_per_peti', document.getElementById('prodHargaPeti').value);
        fd.append('berat_per_peti', document.getElementById('prodBeratPeti').value);
        fd.append('deskripsi', document.getElementById('prodDeskripsi').value.trim());
        fd.append('gambar', document.getElementById('prodGambarUrl').value.trim());
        var fileInput = document.getElementById('prodGambarFile');
        if (fileInput && fileInput.files && fileInput.files[0]) {
          fd.append('gambar', fileInput.files[0]);
        }

        var endpoint = editId ? ('/produk/' + editId) : '/produk';
        callBackendApi(endpoint, 'POST', fd).then(function (res) {
          if (res && res._error) {
            showToast('Gagal menyimpan produk: ' + res._error);
            return;
          }
          productModal.classList.remove('is-open');
          showToast(editId ? 'Perubahan produk berhasil disimpan ke database!' : 'Produk baru berhasil ditambahkan & langsung tampil di Katalog!');
        });
      });
    }

    // === MODAL USER (CREATE / EDIT USER) ===
    var userModal = document.getElementById('userModal');
    var openNewUserBtn = document.getElementById('openNewUserModalBtn');
    if (openNewUserBtn) {
      openNewUserBtn.addEventListener('click', function () {
        openUserModal(null);
      });
    }
    ['closeUserModalBtn', 'cancelUserModalBtn'].forEach(function (btnId) {
      var b = document.getElementById(btnId);
      if (b && userModal) {
        b.addEventListener('click', function () {
          userModal.classList.remove('is-open');
        });
      }
    });
    var userForm = document.getElementById('userForm');
    if (userForm) {
      userForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var editId = document.getElementById('userEditId').value.trim();
        var payload = {
          nama: document.getElementById('userNama').value.trim(),
          email: document.getElementById('userEmail').value.trim(),
          no_hp: document.getElementById('userNoWa').value.trim(),
          kota: document.getElementById('userKota').value.trim(),
          role: document.getElementById('userRole').value,
          status: document.getElementById('userStatus').value
        };
        var pw = document.getElementById('userPassword').value;
        if (pw) payload.password = pw;

        var endpoint = editId ? ('/users/' + editId) : '/users';
        var method = editId ? 'PUT' : 'POST';
        callBackendApi(endpoint, method, payload).then(function (res) {
          if (res && res._error) {
            showToast('Gagal menyimpan user: ' + res._error);
            return;
          }
          userModal.classList.remove('is-open');
          showToast(editId ? 'Data user berhasil diperbarui!' : 'User baru berhasil ditambahkan!');
        });
      });
    }

    // === MODAL TAMBAH MITRA ===
    var newMitraModal = document.getElementById('newMitraModal');
    var openNewMitraBtn = document.getElementById('openNewMitraModalBtn');
    if (openNewMitraBtn && newMitraModal) {
      openNewMitraBtn.addEventListener('click', function () {
        document.getElementById('newMitraForm').reset();
        newMitraModal.classList.add('is-open');
      });
    }
    ['closeNewMitraModalBtn', 'cancelNewMitraModalBtn'].forEach(function (btnId) {
      var b = document.getElementById(btnId);
      if (b && newMitraModal) {
        b.addEventListener('click', function () {
          newMitraModal.classList.remove('is-open');
        });
      }
    });
    var newMitraForm = document.getElementById('newMitraForm');
    if (newMitraForm) {
      newMitraForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var payload = {
          company: document.getElementById('mitraCompany').value.trim(),
          pic: document.getElementById('mitraPic').value.trim(),
          contact: document.getElementById('mitraContact').value.trim(),
          city: document.getElementById('mitraCity').value.trim(),
          quota: document.getElementById('mitraQuota').value.trim() || '2,5 Ton / Minggu',
          docs: document.getElementById('mitraDocs').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
        };
        callBackendApi('/mitra', 'POST', payload).then(function (res) {
          if (res && res._error) {
            showToast('Gagal menambah mitra: ' + res._error);
            return;
          }
          newMitraModal.classList.remove('is-open');
          showToast('Mitra baru berhasil ditambahkan ke database!');
        });
      });
    }

    // Arahkan langsung ke halaman Spreadsheet Rekap Penjualan (tanpa auto-download .xls yang berantakan)
    function openSalesSpreadsheetRecap(ev) {
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      window.location.href = 'rekap-excel.html';
    }

    document.addEventListener('click', function (ev) {
      var excelTrigger = ev.target.closest('.js-export-sales-excel');
      if (excelTrigger) {
        openSalesSpreadsheetRecap(ev);
      }
    });

    // Export CSV Jurnal Otomatis
    var exportBtn = document.getElementById('exportLedgerCsvBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var headers = ['ID Jurnal', 'Waktu Sistem', 'Kategori', 'Deskripsi Otomatis', 'Nominal / Dampak', 'Sumber Trigger'];
        var rows = state.autoLedger.map(function (item) {
          return [
            item.id,
            '"' + item.timestamp + '"',
            item.category,
            '"' + item.description.replace(/"/g, '""') + '"',
            '"' + item.amountText + '"',
            '"' + item.trigger + '"'
          ].join(',');
        });
        var csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(',')].concat(rows).join('\n');
        var encodedUri = encodeURI(csvContent);
        var link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', 'jurnal-otomatis-ugm-gajah-madu.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('File CSV <strong>Jurnal Pencatatan Otomatis</strong> berhasil diunduh!');
      });
    }

    // Print Laporan
    var printBtn = document.getElementById('printLedgerBtn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        window.print();
      });
    }
  }

  function initLiveClock() {
    var clockEl = document.getElementById('liveClockDisplay');
    function updateClock() {
      if (!clockEl) return;
      var now = new Date();
      var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      var dateStr = now.toLocaleDateString('id-ID', options);
      var timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      clockEl.textContent = 'Sentra Pasokan UGM Gajah Madu • ' + dateStr + ' • ' + timeStr + ' WIB';
    }
    updateClock();
    setInterval(updateClock, 1000);
  }

  document.addEventListener('DOMContentLoaded', function () {
    syncExternalAuthEvents();
    initLiveClock();
    initNavigationAndFilters();
    initInteractiveActions();
    renderAll();
    // Sinkronkan state dari Backend API jika server BE sedang berjalan
    callBackendApi('/dashboard', 'GET');
    window.addEventListener('focus', function () {
      callBackendApi('/dashboard', 'GET');
    });
    setInterval(function () {
      if (!document.querySelector('.modal-backdrop.is-open')) {
        callBackendApi('/dashboard', 'GET');
      }
    }, 8000);
  });
})();
