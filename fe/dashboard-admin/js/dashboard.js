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
  var API_BASE = (window.location.port === '5000')
    ? '/api'
    : ('http://' + (window.location.hostname || 'localhost') + ':5000/api');

  function callBackendApi(endpoint, method, payload) {
    return fetch(API_BASE + endpoint, {
      method: method || 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var incoming = (data && data.state) ? data.state : ((data && data.varieties) ? data : null);
        if (incoming) {
          // Pertahankan transaksi lokal dari localStorage yang belum ada di daftar server
          var localShips = (state && Array.isArray(state.shipments)) ? state.shipments : [];
          var serverShips = Array.isArray(incoming.shipments) ? incoming.shipments : [];
          var seenIds = {};
          var mergedShips = [];
          serverShips.forEach(function (s) {
            if (!s || !s.id) return;
            seenIds[s.id] = true;
            mergedShips.push(s);
          });
          localShips.forEach(function (s) {
            if (!s || !s.id || seenIds[s.id]) return;
            seenIds[s.id] = true;
            mergedShips.unshift(s);
          });
          incoming.shipments = mergedShips;
          state = incoming;
          saveState(state);
          renderAll();
        }
        return data;
      })
      .catch(function () {
        // Fallback ke localStorage jika server BE belum dijalankan
        return null;
      });
  }

  // Data awal (Seed Data) yang realistis sesuai domain B2B Grosir Mangga UGM Gajah Madu
  function getInitialState() {
    return {
      varieties: [
        {
          id: 'gedong',
          name: 'Mangga Gedong Gincu Super Grade A',
          pricePerCrate: 320000,
          cratesSold: 680,
          origin: 'Indramayu & Majalengka'
        },
        {
          id: 'harum',
          name: 'Mangga Harum Manis Probolinggo Super',
          pricePerCrate: 275000,
          cratesSold: 540,
          origin: 'Probolinggo'
        },
        {
          id: 'manalagi',
          name: 'Mangga Manalagi Situbondo Grade AA',
          pricePerCrate: 240000,
          cratesSold: 390,
          origin: 'Situbondo'
        },
        {
          id: 'cengkir',
          name: 'Mangga Cengkir Indramayu Pilihan',
          pricePerCrate: 210000,
          cratesSold: 265,
          origin: 'Indramayu'
        }
      ],
      monthlyHistory: [
        { label: 'Jun', revenue: 312000000, crates: 1180 },
        { label: 'Jul', revenue: 358000000, crates: 1340 },
        { label: 'Agu', revenue: 394500000, crates: 1490 },
        { label: 'Sep', revenue: 428000000, crates: 1610 },
        { label: 'Okt', revenue: 465200000, crates: 1745 },
        { label: 'Nov', revenue: 515750000, crates: 1875 }
      ],
      weeklyHistory: [
        { label: 'Sen', revenue: 64500000, crates: 235 },
        { label: 'Sel', revenue: 72800000, crates: 265 },
        { label: 'Rab', revenue: 68200000, crates: 250 },
        { label: 'Kam', revenue: 81400000, crates: 295 },
        { label: 'Jum', revenue: 92000000, crates: 335 },
        { label: 'Sab', revenue: 76500000, crates: 280 },
        { label: 'Min', revenue: 60350000, crates: 215 }
      ],
      recentUsers: [
        {
          id: 'USR-901',
          name: 'Hendra Wijaya (PT Segar Retailindo)',
          identifier: 'hendra.procurement@segarretail.co.id',
          role: 'mitra-grosir',
          loginTime: 'Baru saja (2 menit lalu)',
          device: 'Chrome macOS • Jakarta',
          status: 'online'
        },
        {
          id: 'USR-902',
          name: 'Siti Rahmawati (CV Buah Nusantara)',
          identifier: '0812-8890-4412',
          role: 'mitra-grosir',
          loginTime: '9 menit lalu',
          device: 'Safari iPhone • Surabaya',
          status: 'online'
        },
        {
          id: 'USR-903',
          name: 'Budi Santoso',
          identifier: 'budi.santoso99@gmail.com',
          role: 'pelanggan',
          loginTime: '24 menit lalu',
          device: 'Chrome Android • Yogyakarta',
          status: 'online'
        },
        {
          id: 'USR-904',
          name: 'Kevin Prasetyo (Superindo Fresh Buyer)',
          identifier: 'k.prasetyo@freshmart.id',
          role: 'mitra-grosir',
          loginTime: '41 menit lalu',
          device: 'Edge Windows • Bandung',
          status: 'active'
        },
        {
          id: 'USR-905',
          name: 'Dewi Lestari',
          identifier: 'dewi.lestari.kuliner@gmail.com',
          role: 'pelanggan',
          loginTime: '1 jam lalu',
          device: 'Chrome Android • Semarang',
          status: 'active'
        }
      ],
      mitraList: [
        {
          id: 'MTR-2026-01',
          company: 'PT Berkah Buah Tropis',
          pic: 'Irwan Setiawan',
          contact: 'irwan@berkahbuahtropis.co.id • 0811-2345-678',
          city: 'Jakarta Barat',
          quota: '4,5 Ton / Minggu',
          docs: ['NIB', 'NPWP', 'SIUP'],
          submittedAt: '11 Nov 2026, 08:30 WIB',
          status: 'pending'
        },
        {
          id: 'MTR-2026-02',
          company: 'CV Panen Raya Distribusi',
          pic: 'Hj. Nurhayati',
          contact: 'nurhayati@panenraya.id • 0813-9088-1122',
          city: 'Surabaya',
          quota: '3,0 Ton / Minggu',
          docs: ['NIB', 'NPWP'],
          submittedAt: '11 Nov 2026, 07:45 WIB',
          status: 'pending'
        },
        {
          id: 'MTR-2026-03',
          company: 'UD Sari Mangga Mandiri',
          pic: 'Wahyu Hidayat',
          contact: '0857-2211-9090',
          city: 'Bandung',
          quota: '1,8 Ton / Minggu',
          docs: ['NIB', 'NPWP', 'SIUP'],
          submittedAt: '10 Nov 2026, 16:20 WIB',
          status: 'pending'
        },
        {
          id: 'MTR-2026-04',
          company: 'PT Segar Retailindo Utama',
          pic: 'Hendra Wijaya',
          contact: 'hendra.procurement@segarretail.co.id',
          city: 'Jakarta Selatan',
          quota: '6,0 Ton / Minggu',
          docs: ['NIB', 'NPWP', 'SIUP'],
          submittedAt: '08 Nov 2026, 10:15 WIB',
          status: 'verified'
        },
        {
          id: 'MTR-2026-05',
          company: 'CV Buah Nusantara Jaya',
          pic: 'Siti Rahmawati',
          contact: 'siti@buahnusantara.co.id',
          city: 'Sidoarjo',
          quota: '2,5 Ton / Minggu',
          docs: ['NIB', 'NPWP', 'SIUP'],
          submittedAt: '06 Nov 2026, 14:00 WIB',
          status: 'verified'
        }
      ],
      shipments: [
        {
          id: 'SJ-UGM-261108',
          mitra: 'PT Segar Retailindo Utama',
          destination: 'Gudang Distribusi Cilandak, Jakarta Selatan',
          varietyName: 'Mangga Gedong Gincu Super Grade A',
          crates: 80,
          fleet: 'Truk Reefer Cold-Chain (12°C)',
          totalValue: 25600000,
          status: 'transit',
          updatedAt: '11 Nov 2026, 09:15 WIB'
        },
        {
          id: 'SJ-UGM-261107',
          mitra: 'CV Buah Nusantara Jaya',
          destination: 'Pasar Induk Osowilangun, Surabaya',
          varietyName: 'Mangga Harum Manis Probolinggo Super',
          crates: 60,
          fleet: 'Wingbox Pendingin Ekspor (10°C)',
          totalValue: 16500000,
          status: 'packing',
          updatedAt: '11 Nov 2026, 08:50 WIB'
        },
        {
          id: 'SJ-UGM-261106',
          mitra: 'Superindo Fresh Buyer (Regional DIY)',
          destination: 'DC Sleman, Yogyakarta',
          varietyName: 'Mangga Manalagi Situbondo Grade AA',
          crates: 45,
          fleet: 'Truk Reefer Cold-Chain (12°C)',
          totalValue: 10800000,
          status: 'transit',
          updatedAt: '11 Nov 2026, 07:30 WIB'
        },
        {
          id: 'SJ-UGM-261105',
          mitra: 'PT Kuliner Jus Nusantara',
          destination: 'Kawasan Industri Cikarang, Bekasi',
          varietyName: 'Mangga Cengkir Indramayu Pilihan',
          crates: 110,
          fleet: 'Wingbox Pendingin Ekspor (10°C)',
          totalValue: 23100000,
          status: 'delivered',
          updatedAt: '10 Nov 2026, 19:40 WIB'
        },
        {
          id: 'SJ-UGM-261104',
          mitra: 'Lotte Grosir Pasar Rebo',
          destination: 'Jakarta Timur',
          varietyName: 'Mangga Gedong Gincu Super Grade A',
          crates: 50,
          fleet: 'Truk Reefer Cold-Chain (12°C)',
          totalValue: 16000000,
          status: 'delivered',
          updatedAt: '10 Nov 2026, 15:10 WIB'
        }
      ],
      autoLedger: [
        {
          id: 'AUTO-TRX-8825',
          timestamp: '11 Nov 2026, 09:15:22',
          category: 'penjualan',
          description: 'Pencatatan otomatis penjualan 80 peti Mangga Gedong Gincu Grade A ke PT Segar Retailindo Utama (SJ-UGM-261108)',
          amountText: '+ Rp 25.600.000',
          isPositive: true,
          trigger: 'Auto-Invoice & Order B2B'
        },
        {
          id: 'AUTO-SHP-8824',
          timestamp: '11 Nov 2026, 09:15:25',
          category: 'pengiriman',
          description: 'Surat Jalan SJ-UGM-261108 diterbitkan otomatis • Armada Truk Reefer (12°C) menuju Jakarta Selatan (800 Kg)',
          amountText: '80 Peti (0,8 Ton)',
          isPositive: false,
          trigger: 'Sistem Gudang & Cold-Chain'
        },
        {
          id: 'AUTO-USR-8823',
          timestamp: '11 Nov 2026, 09:12:04',
          category: 'login',
          description: 'Sesi login terdeteksi: Hendra Wijaya (PT Segar Retailindo) melalui Chrome macOS',
          amountText: 'Sesi Terautentikasi',
          isPositive: false,
          trigger: 'Auth Session Monitor'
        },
        {
          id: 'AUTO-TRX-8822',
          timestamp: '11 Nov 2026, 08:50:10',
          category: 'penjualan',
          description: 'Pencatatan otomatis pemesanan 60 peti Mangga Harum Manis Probolinggo ke CV Buah Nusantara Jaya (SJ-UGM-261107)',
          amountText: '+ Rp 16.500.000',
          isPositive: true,
          trigger: 'Auto-Invoice & Order B2B'
        },
        {
          id: 'AUTO-MTR-8821',
          timestamp: '11 Nov 2026, 08:30:00',
          category: 'verifikasi',
          description: 'Pendaftaran Mitra Grosir baru diterima: PT Berkah Buah Tropis (Kuota 4,5 Ton/Minggu) menunggu verifikasi dokumen',
          amountText: 'Dokumen NIB/NPWP/SIUP',
          isPositive: false,
          trigger: 'Onboarding Mitra Otomatis'
        },
        {
          id: 'AUTO-SHP-8820',
          timestamp: '10 Nov 2026, 19:40:18',
          category: 'pengiriman',
          description: 'Konfirmasi tiba otomatis SJ-UGM-261105 (110 Peti Cengkir Indramayu) diterima oleh PT Kuliner Jus Nusantara',
          amountText: '110 Peti Selesai',
          isPositive: true,
          trigger: 'Bukti Terima Digital (POD)'
        }
      ]
    };
  }

  var state = loadState();
  var currentChartPeriod = 'monthly';
  var currentUserRoleFilter = 'all';
  var currentMitraStatusFilter = 'all';
  var currentShipmentStatusFilter = 'all';
  var currentLedgerCategoryFilter = 'all';

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn('Gagal membaca state dari localStorage:', e);
    }
    var initial = getInitialState();
    saveState(initial);
    return initial;
  }

  function saveState(customState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customState || state));
    } catch (e) {
      console.warn('Gagal menyimpan state ke localStorage:', e);
    }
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
    document.getElementById('navCountUsers').textContent = totals.onlineUsers;
    document.getElementById('navCountPendingMitra').textContent = totals.pendingMitra;
    document.getElementById('navCountShipments').textContent = state.shipments.length;
    document.getElementById('navCountLedger').textContent = totals.ledgerCount;

    // Sub-stats inside Revenue section
    var netRev = Math.round(totals.totalRevenue * 0.885);
    var avgOrder = Math.round(totals.totalRevenue / Math.max(1, state.shipments.length + 28));
    document.getElementById('statNetRevenue').textContent = formatRupiah(netRev);
    document.getElementById('statAvgOrder').textContent = formatRupiah(avgOrder);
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
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Tidak ada sesi login user yang cocok dengan filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (u) {
      var initials = u.name.split(' ').slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
      var roleBadge = u.role === 'mitra-grosir'
        ? '<span class="badge badge-blue">Mitra Grosir</span>'
        : '<span class="badge badge-gray">Pelanggan</span>';

      var statusBadge = u.status === 'online'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>Baru Login</span>'
        : '<span class="badge badge-gray">Sesi Aktif</span>';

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
            '<div class="user-info-main">' + u.loginTime + '</div>' +
            '<div class="user-info-sub">' + u.device + '</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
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
          '</div>';
      } else {
        actionBtns =
          '<div class="row-actions">' +
            '<button class="btn btn-outline btn-xs" data-action="detail-mitra" data-id="' + m.id + '">Lihat Berkas</button>' +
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
            '<span class="cold-chain-tag">❄ ' + s.fleet + '</span>' +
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

    modal.innerHTML =
      '<div class="modal-card" style="max-width:620px;width:100%;border-radius:20px;background:#ffffff;border:1px solid #e2e8f0;box-shadow:0 24px 48px rgba(15,23,42,0.16);overflow:hidden;padding:0;">' +
        '<div style="padding:18px 24px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
            '<img src="../halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="height:42px;width:auto;object-fit:contain;" />' +
            '<div>' +
              '<h3 style="margin:0;font-size:1.05rem;font-weight:800;color:#0f172a;">INVOICE TRANSAKSI RESMI — ADMIN UGM</h3>' +
              '<p style="margin:2px 0 0;font-size:0.78rem;color:#64748b;">PT UGM Gajah Madu Indonesia • #' + esc(invNo) + '</p>' +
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
            '</div>' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Pembeli / Mitra &amp; Tujuan</div>' +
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

    document.getElementById('btnPrintAdminInvoicePdf').onclick = function () {
      window.print();
    };
    document.getElementById('btnPrintAdminThermalStruk').onclick = function () {
      var payload = {
        invoiceNo: invNo,
        createdAt: s.updatedAt || 'Hari Ini',
        orderId: invNo,
        buyerName: s.mitra,
        buyerAddress: s.destination,
        buyerCity: '',
        statusText: 'LUNAS',
        resi: s.resi || '-',
        items: [{
          name: s.varietyName,
          packLabel: '10 Kg/Peti',
          qty: crates,
          unitPrice: unitPrice
        }],
        totalKg: kg,
        subtotalProducts: gross,
        wholesaleDisc: 0,
        shippingCost: 0,
        serviceFee: 0,
        grandTotal: gross
      };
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
            window.print();
          }
        })
        .catch(function () { window.print(); });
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
          '<td><span class="doc-tag verified">⚡ ' + item.trigger + '</span></td>' +
        '</tr>'
      );
    }).join('');
  }

  // Render seluruh komponen sekaligus
  function renderAll() {
    renderKPIs();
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
    // 1. Update penjualan varietas mangga (otomatis menambah Total Pendapatan & Penjualan)
    var targetVar = state.varieties.find(function (v) { return v.id === orderData.varietyId; }) || state.varieties[0];
    targetVar.cratesSold += orderData.crates;
    var totalValue = orderData.crates * targetVar.pricePerCrate;

    // 2. Buat Surat Jalan & Masukkan ke daftar Barang yang Dikirim
    var sjCode = 'SJ-UGM-' + Math.floor(261110 + Math.random() * 880);
    var newShipment = {
      id: sjCode,
      mitra: orderData.mitra,
      destination: orderData.destination,
      varietyName: targetVar.name,
      crates: orderData.crates,
      fleet: orderData.fleet,
      totalValue: totalValue,
      status: orderData.status,
      updatedAt: formatTimestampNow()
    };
    state.shipments.unshift(newShipment);

    // 3. Catat otomatis ke Jurnal Penjualan & Pendapatan
    recordAutoLedger(
      'penjualan',
      'Pencatatan otomatis pesanan ' + orderData.crates + ' peti (' + (orderData.crates * 10) + ' Kg) ' + targetVar.name + ' oleh ' + orderData.mitra + ' (' + sjCode + ')',
      '+ ' + formatRupiah(totalValue),
      true,
      'Auto-Billing & Kas Masuk'
    );

    // 4. Catat otomatis ke Jurnal Logistik Pengiriman
    recordAutoLedger(
      'pengiriman',
      'Penerbitan otomatis Surat Jalan ' + sjCode + ' tujuan ' + orderData.destination + ' menggunakan ' + orderData.fleet,
      orderData.crates + ' Peti (' + ((orderData.crates * 10) / 1000).toFixed(2).replace('.', ',') + ' Ton)',
      false,
      'Auto-Dispatch Logistik'
    );

    saveState();
    renderAll();
    callBackendApi('/orders', 'POST', orderData);

    showToast(
      '<strong>Pencatatan Otomatis Berhasil!</strong><br/>' +
      'Pendapatan +' + formatRupiah(totalValue) + ', Surat Jalan <strong>' + sjCode + '</strong> & Jurnal telah diperbarui.'
    );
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
    ['globalSearchInput', 'userSearchInput', 'shipmentSearchInput', 'ledgerSearchInput'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', function () {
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
      } else if (action === 'advance-shipment') {
        advanceShipmentStatus(id);
      } else if (action === 'open-admin-invoice') {
        openAdminInvoiceModal(id);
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

    // Button: Simulasi Transaksi Otomatis (1-Click Demo)
    var simOrderBtn = document.getElementById('simulateAutoOrderBtn');
    if (simOrderBtn) {
      simOrderBtn.addEventListener('click', function () {
        var sampleMitras = [
          { mitra: 'PT Hero Supermarket Tbk', dest: 'DC Cibitung, Bekasi', varId: 'gedong', crates: 40 },
          { mitra: 'CV Agro Mangga Ekspor', dest: 'Pelabuhan Tanjung Perak, Surabaya', varId: 'harum', crates: 75 },
          { mitra: 'Ranch Market Regional Barat', dest: 'Kembangan, Jakarta Barat', varId: 'manalagi', crates: 35 },
          { mitra: 'PT Indofood Beverage Industri', dest: 'Tangerang, Banten', varId: 'cengkir', crates: 90 }
        ];
        var pick = sampleMitras[Math.floor(Math.random() * sampleMitras.length)];
        processNewOrderAndShipment({
          mitra: pick.mitra,
          destination: pick.dest,
          varietyId: pick.varId,
          crates: pick.crates,
          fleet: 'Truk Reefer Cold-Chain (12°C)',
          status: 'transit'
        });
      });
    }

    // Button: Simulasi User Login Baru
    var simUserBtn = document.getElementById('simulateUserLoginBtn');
    if (simUserBtn) {
      simUserBtn.addEventListener('click', function () {
        var sampleUsers = [
          { name: 'Rizky Pratama (Transmart Fresh)', id: 'rizky.buyer@transretail.co.id', role: 'mitra-grosir', dev: 'Chrome Windows • Jakarta' },
          { name: 'Hj. Sulastri (UD Buah Segar)', id: '0813-2299-7788', role: 'mitra-grosir', dev: 'Chrome Android • Cirebon' },
          { name: 'Aditya Nugraha', id: 'aditya.nugraha@ugm.ac.id', role: 'pelanggan', dev: 'Firefox Linux • Yogyakarta' },
          { name: 'Lina Kusuma (Horeka Catering)', id: 'purchasing@linacatering.id', role: 'mitra-grosir', dev: 'Safari macOS • Semarang' }
        ];
        var pick = sampleUsers[Math.floor(Math.random() * sampleUsers.length)];
        var newUser = {
          id: 'USR-' + Math.floor(100 + Math.random() * 899),
          name: pick.name,
          identifier: pick.id,
          role: pick.role,
          loginTime: 'Baru saja (Detik ini)',
          device: pick.dev,
          status: 'online'
        };

        state.recentUsers.unshift(newUser);
        recordAutoLedger(
          'login',
          'Aktivitas login baru terdeteksi: ' + newUser.name + ' (' + newUser.identifier + ') via ' + newUser.device,
          'Sesi Online',
          false,
          'Real-time Session Monitor'
        );
        saveState();
        renderAll();
        callBackendApi('/users/login-event', 'POST', {
          name: pick.name,
          identifier: pick.id,
          role: pick.role,
          device: pick.dev
        });
        showToast('User <strong>' + newUser.name + '</strong> baru saja login & tercatat otomatis!');
      });
    }

    // Button: Simulasi Pengajuan Mitra Baru
    var simMitraBtn = document.getElementById('simulateNewMitraBtn');
    if (simMitraBtn) {
      simMitraBtn.addEventListener('click', function () {
        var sampleApplicants = [
          { company: 'PT Mitra Buah Nusantara', pic: 'Doni Kusuma', contact: 'doni@mitrabuah.co.id • 0812-3344-5566', city: 'Malang', quota: '3,5 Ton / Minggu' },
          { company: 'CV Segar Alam Priangan', pic: 'Asep Sunandar', contact: 'info@segarpriangan.id • 0821-8877-6655', city: 'Garut', quota: '2,2 Ton / Minggu' },
          { company: 'PT Retail Pangan Modern', pic: 'Melisa Tan', contact: 'melisa@retailpangan.co.id', city: 'Tangerang Selatan', quota: '5,0 Ton / Minggu' }
        ];
        var pick = sampleApplicants[Math.floor(Math.random() * sampleApplicants.length)];
        var newMitra = {
          id: 'MTR-2026-' + Math.floor(10 + Math.random() * 89),
          company: pick.company,
          pic: pick.pic,
          contact: pick.contact,
          city: pick.city,
          quota: pick.quota,
          docs: ['NIB', 'NPWP', 'SIUP'],
          submittedAt: formatTimestampNow(),
          status: 'pending'
        };

        state.mitraList.unshift(newMitra);
        recordAutoLedger(
          'verifikasi',
          'Pengajuan kemitraan B2B baru masuk: ' + newMitra.company + ' (' + newMitra.city + ') dengan estimasi kuota ' + newMitra.quota,
          'Menunggu Verifikasi',
          false,
          'Portal Registrasi Mitra'
        );
        saveState();
        renderAll();
        callBackendApi('/mitra', 'POST', {
          company: pick.company,
          pic: pick.pic,
          contact: pick.contact,
          city: pick.city,
          quota: pick.quota,
          docs: ['NIB', 'NPWP', 'SIUP']
        });
        showToast('Pengajuan mitra baru <strong>' + newMitra.company + '</strong> masuk daftar antrean verifikasi!');
      });
    }

    // Export Rekap Penjualan ke Microsoft Excel (.xls) & Arahkan ke Halaman Spreadsheet Excel
    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatNumber(num) {
      return Number(num || 0).toLocaleString('id-ID');
    }

    function exportSalesRecapToExcel(ev) {
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      var varieties = Array.isArray(state.varieties) ? state.varieties : [];
      var shipments = Array.isArray(state.shipments) ? state.shipments : [];
      var monthly = Array.isArray(state.monthlyHistory) ? state.monthlyHistory : [];

      var totalRevenue = 0;
      var totalCrates = 0;
      varieties.forEach(function (v) {
        var price = Number(v.pricePerCrate || (v.harga_grosir ? v.harga_grosir * 10 : 280000));
        var crates = Number(v.cratesSold || v.terjual_peti || 0);
        totalRevenue += price * crates;
        totalCrates += crates;
      });

      var netRevenue = Math.round(totalRevenue * 0.885);
      var totalKg = totalCrates * 10;
      var totalTons = (totalKg / 1000).toFixed(2).replace('.', ',');
      var avgOrder = shipments.length > 0 ? Math.round(totalRevenue / Math.max(1, shipments.length * 4)) : 12800000;
      var nowStr = formatTimestampNow();

      var varietyRowsHtml = varieties.map(function (v, idx) {
        var name = v.name || v.nama_varietas || 'Mangga Grade A';
        var origin = v.origin || v.asal || 'Indramayu';
        var price = Number(v.pricePerCrate || (v.harga_grosir ? v.harga_grosir * 10 : 280000));
        var crates = Number(v.cratesSold || v.terjual_peti || 0);
        var kg = crates * 10;
        var omzet = price * crates;
        var share = totalRevenue > 0 ? ((omzet / totalRevenue) * 100).toFixed(1) + '%' : '0%';
        return (
          '<tr>' +
            '<td style="text-align:center;">' + (idx + 1) + '</td>' +
            '<td><b>' + escapeHtml(name) + '</b></td>' +
            '<td>' + escapeHtml(origin) + '</td>' +
            '<td style="text-align:right;">' + formatRupiah(price) + '</td>' +
            '<td style="text-align:right;">' + formatNumber(crates) + ' Peti</td>' +
            '<td style="text-align:right;">' + formatNumber(kg) + ' Kg</td>' +
            '<td style="text-align:right;"><b>' + formatRupiah(omzet) + '</b></td>' +
            '<td style="text-align:center;">' + share + '</td>' +
          '</tr>'
        );
      }).join('');

      var monthlyRowsHtml = monthly.map(function (m, idx) {
        var rev = Number(m.revenue || 0);
        var cr = Number(m.crates || 0);
        return (
          '<tr>' +
            '<td style="text-align:center;">' + (idx + 1) + '</td>' +
            '<td><b>Bulan ' + escapeHtml(m.label || '-') + ' 2026</b></td>' +
            '<td style="text-align:right;">' + formatNumber(cr) + ' Peti</td>' +
            '<td style="text-align:right;">' + formatNumber(cr * 10) + ' Kg</td>' +
            '<td style="text-align:right;"><b>' + formatRupiah(rev) + '</b></td>' +
          '</tr>'
        );
      }).join('');

      var shipmentRowsHtml = shipments.map(function (s, idx) {
        var sj = s.id || s.no_surat_jalan || ('SJ-UGM-' + (idx + 1));
        var mitra = s.mitra || s.mitra_tujuan || 'Mitra Grosir UGM';
        var dest = s.destination || s.kota_tujuan || 'Jakarta';
        var varName = s.varietyName || s.varietas || 'Mangga Grade A';
        var cr = Number(s.crates || s.jumlah_peti || 10);
        var fleet = s.fleet || s.armada || 'Truk Reefer Cold-Chain (12°C)';
        var val = Number(s.totalValue || s.nilai_barang || (cr * 280000));
        var st = s.status || s.status_kirim || 'transit';
        var stLabel = st === 'delivered' ? 'Tiba di Tujuan (Selesai)' : (st === 'packing' ? 'Siap Kirim / Sortir' : 'Dalam Perjalanan');
        return (
          '<tr>' +
            '<td style="text-align:center;">' + (idx + 1) + '</td>' +
            '<td><b>' + escapeHtml(sj) + '</b></td>' +
            '<td>' + escapeHtml(mitra) + '</td>' +
            '<td>' + escapeHtml(dest) + '</td>' +
            '<td>' + escapeHtml(varName) + '</td>' +
            '<td style="text-align:right;">' + formatNumber(cr) + ' Peti (' + formatNumber(cr * 10) + ' Kg)</td>' +
            '<td>' + escapeHtml(fleet) + '</td>' +
            '<td style="text-align:center;"><b>' + escapeHtml(stLabel) + '</b></td>' +
            '<td style="text-align:right;"><b>' + formatRupiah(val) + '</b></td>' +
          '</tr>'
        );
      }).join('');

      var excelHtml =
        '\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
        '<head><meta http-equiv="Content-Type" content="text/html; charset=utf-8" />' +
        '<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Rekap Penjualan UGM</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->' +
        '<style>' +
          'body,table{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#0f172a;}' +
          'table{border-collapse:collapse;width:100%;margin-bottom:20px;}' +
          'th,td{border:1px solid #cbd5e1;padding:6px 10px;vertical-align:middle;}' +
          '.banner{background:#15803d;color:#ffffff;font-size:14pt;font-weight:bold;padding:10px;}' +
          '.sub{background:#dcfce7;color:#14532d;font-weight:bold;}' +
          '.sec{background:#16a34a;color:#ffffff;font-weight:bold;font-size:11pt;}' +
          '.th{background:#f0fdf4;color:#14532d;font-weight:bold;text-align:center;}' +
          '.tot{background:#dcfce7;color:#14532d;font-weight:bold;}' +
        '</style></head><body>' +
        '<table>' +
          '<tr><td colspan="9" class="banner">REKAPITULASI PENJUALAN &amp; PENDAPATAN — PT UGM GAJAH MADU INDONESIA</td></tr>' +
          '<tr><td colspan="9" class="sub">Diekspor Otomatis dari Dashboard Admin Control Center • Waktu Cetak: ' + escapeHtml(nowStr) + '</td></tr>' +
        '</table>' +
        '<table>' +
          '<tr><td colspan="4" class="sec">1. RINGKASAN EKSEKUTIF PENJUALAN &amp; PENDAPATAN</td></tr>' +
          '<tr><th class="th">Indikator Performa (KPI)</th><th class="th">Nilai Tercatat</th><th class="th">Keterangan</th><th class="th">Status</th></tr>' +
          '<tr><td><b>Total Pendapatan Kotor (Gross Revenue)</b></td><td style="text-align:right;"><b>' + formatRupiah(totalRevenue) + '</b></td><td>Akumulasi Penjualan Pasokan Mangga</td><td style="text-align:center;">Tercatat Otomatis</td></tr>' +
          '<tr><td><b>Pendapatan Bersih (Setelah Logistik)</b></td><td style="text-align:right;"><b>' + formatRupiah(netRevenue) + '</b></td><td>Margin Rata-Rata 88,5%</td><td style="text-align:center;">Terverifikasi</td></tr>' +
          '<tr><td><b>Total Volume Penjualan</b></td><td style="text-align:right;"><b>' + formatNumber(totalCrates) + ' Peti (' + totalTons + ' Ton)</b></td><td>Standar Kemasan 10 Kg / Peti</td><td style="text-align:center;">Rotasi FIFO</td></tr>' +
          '<tr><td><b>Rata-Rata Nilai Pesanan (AOV)</b></td><td style="text-align:right;"><b>' + formatRupiah(avgOrder) + '</b></td><td>Order Grosir B2B &amp; Katalog</td><td style="text-align:center;">Aktif</td></tr>' +
        '</table>' +
        '<table>' +
          '<tr><td colspan="8" class="sec">2. REKAPITULASI PENJUALAN PER VARIETAS MANGGA</td></tr>' +
          '<tr><th class="th">No</th><th class="th">Nama Varietas Mangga</th><th class="th">Sentra Asal</th><th class="th">Harga Grosir / Peti</th><th class="th">Volume Terjual</th><th class="th">Total Tonase</th><th class="th">Total Pendapatan</th><th class="th">Kontribusi</th></tr>' +
          varietyRowsHtml +
          '<tr class="tot"><td colspan="4" style="text-align:right;">TOTAL AKUMULASI VARIETAS</td><td style="text-align:right;">' + formatNumber(totalCrates) + ' Peti</td><td style="text-align:right;">' + formatNumber(totalKg) + ' Kg</td><td style="text-align:right;">' + formatRupiah(totalRevenue) + '</td><td style="text-align:center;">100%</td></tr>' +
        '</table>' +
        '<table>' +
          '<tr><td colspan="5" class="sec">3. REKAPITULASI TREN PENJUALAN BULANAN (2026)</td></tr>' +
          '<tr><th class="th">No</th><th class="th">Periode Bulan</th><th class="th">Volume Peti Terjual</th><th class="th">Tonase (Kg)</th><th class="th">Total Pendapatan Bulanan</th></tr>' +
          monthlyRowsHtml +
        '</table>' +
        '<table>' +
          '<tr><td colspan="9" class="sec">4. DAFTAR RINCIAN TRANSAKSI PENJUALAN &amp; PENGIRIMAN PASOKAN</td></tr>' +
          '<tr><th class="th">No</th><th class="th">No. Surat Jalan / Invoice</th><th class="th">Mitra / Pembeli</th><th class="th">Tujuan Pengiriman</th><th class="th">Varietas Mangga</th><th class="th">Volume</th><th class="th">Armada Cold-Chain</th><th class="th">Status</th><th class="th">Nilai Transaksi</th></tr>' +
          shipmentRowsHtml +
        '</table>' +
        '</body></html>';

      try {
        var blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        var dateFile = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = 'Rekap-Penjualan-UGM-Gajah-Madu-' + dateFile + '.xls';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      } catch (e) {}

      // Langsung arahkan ke tampilan Spreadsheet Excel Interaktif
      setTimeout(function () {
        window.location.href = 'rekap-excel.html';
      }, 250);
    }

    document.addEventListener('click', function (ev) {
      var excelTrigger = ev.target.closest('.js-export-sales-excel');
      if (excelTrigger) {
        exportSalesRecapToExcel(ev);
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

    // Reset Demo Data
    var resetBtn = document.getElementById('resetDemoBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state = getInitialState();
        saveState(state);
        renderAll();
        callBackendApi('/reset', 'POST');
        showToast('Data simulasi Dashboard Admin berhasil direset ke kondisi awal.');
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
