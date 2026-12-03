/**
 * mitra.js — Dashboard CRUD Mitra Grosir UGM Gajah Madu
 *
 * Fitur CRUD Lengkap:
 * 1. CRUD Stok & Pasokan Mangga Mitra (Create, Read, Update, Delete)
 * 2. CRUD Kontrak PO & Jadwal Pengiriman (Create, Read, Update, Delete)
 * 3. Update Profil & Legalitas Usaha Mitra
 */

(function () {
  'use strict';

  var API_BASE = (window.UGM_CONFIG && window.UGM_CONFIG.API_BASE) ? String(window.UGM_CONFIG.API_BASE).replace(/\/+$/, '') : (window.location.port === '5500')
    ? ('http://' + (window.location.hostname || 'localhost') + ':5000/api')
    : '/api';

  function getInitialMitraState() {
    return {
      profile: {
        company: '',
        pic: '',
        contact: '',
        city: '',
        quota: '',
        nib: ''
      },
      stokList: [],
      poList: []
    };
  }

  var state = getInitialMitraState();
  var currentGradeFilter = 'all';
  var currentPOStatusFilter = 'all';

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

  // Render KPIs & Header Profile
  function renderKPIs() {
    var totalPeti = 0;
    var totalInvValue = 0;
    state.stokList.forEach(function (item) {
      totalPeti += Number(item.crates || 0);
      totalInvValue += Number(item.crates || 0) * Number(item.price || 0);
    });

    var totalPOValue = 0;
    state.poList.forEach(function (po) {
      totalPOValue += Number(po.totalPrice || (Number(po.crates || 0) * Number(po.unitPrice || 275000)));
    });

    var adminCutTotal = Math.round(totalPOValue * 0.10);
    var mitraNetProfit = totalPOValue - adminCutTotal;
    var tons = ((totalPeti * 10) / 1000).toFixed(2).replace('.', ',');

    document.getElementById('kpiTotalStokPeti').textContent = totalPeti.toLocaleString('id-ID') + ' Peti';
    document.getElementById('kpiTotalStokTon').textContent = tons + ' Ton';
    document.getElementById('kpiInventoryValue').textContent = formatRupiah(totalInvValue);
    document.getElementById('kpiActiveVarieties').textContent = state.stokList.length + ' Batch Aktif';
    document.getElementById('kpiTotalPO').textContent = state.poList.length + ' Kontrak PO';
    document.getElementById('kpiTotalPOValue').textContent = 'Kotor: ' + formatRupiah(totalPOValue);

    var netEl = document.getElementById('kpiMitraNetProfit');
    if (netEl) netEl.textContent = formatRupiah(mitraNetProfit);
    var cutEl = document.getElementById('kpiMitraAdminCutInfo');
    if (cutEl) cutEl.textContent = 'Potongan Admin (10%): -' + formatRupiah(adminCutTotal);
    var quotaEl = document.getElementById('kpiMitraQuota');
    if (quotaEl) quotaEl.textContent = state.profile.quota;

    var gText = document.getElementById('mitraGrossTotalText');
    var aText = document.getElementById('mitraAdminFeeTotalText');
    var nText = document.getElementById('mitraNetProfitTotalText');
    if (gText) gText.textContent = formatRupiah(totalPOValue);
    if (aText) aText.textContent = '- ' + formatRupiah(adminCutTotal);
    if (nText) nText.textContent = formatRupiah(mitraNetProfit);

    document.getElementById('navCountStok').textContent = state.stokList.length;
    document.getElementById('navCountPO').textContent = state.poList.length;
    document.getElementById('sidebarCompanyLabel').textContent = state.profile.company;
    document.getElementById('topMitraPicName').textContent = state.profile.pic;
  }

  // ==========================================
  // CRUD 1: RENDER & KELOLA STOK PASOKAN
  // ==========================================
  function renderStokTable() {
    var tbody = document.getElementById('stokTableBody');
    if (!tbody) return;

    var q1 = (document.getElementById('stokSearchInput').value || '').toLowerCase().trim();
    var q2 = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var q = q1 || q2;

    var filtered = state.stokList.filter(function (s) {
      var matchGrade = currentGradeFilter === 'all' || s.grade === currentGradeFilter;
      var matchQuery = !q ||
        s.id.toLowerCase().indexOf(q) !== -1 ||
        s.variety.toLowerCase().indexOf(q) !== -1 ||
        s.origin.toLowerCase().indexOf(q) !== -1;
      return matchGrade && matchQuery;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Data stok pasokan tidak ditemukan.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (s) {
      var gradeBadge = s.grade === 'Grade AA'
        ? '<span class="badge badge-green">Grade AA</span>'
        : (s.grade === 'Grade A' ? '<span class="badge badge-blue">Grade A</span>' : '<span class="badge badge-yellow">Grade B</span>');

      var statusBadge = s.status === 'Siap Kirim'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>Siap Kirim</span>'
        : (s.status === 'Panen Besok' ? '<span class="badge badge-blue">Panen Besok</span>' : '<span class="badge badge-yellow">Stok Menipis</span>');

      var kg = Number(s.crates || 0) * 10;

      return (
        '<tr>' +
          '<td><span class="ledger-code">' + s.id + '</span></td>' +
          '<td>' +
            '<div class="user-info-main">' + s.variety + '</div>' +
            '<div class="user-info-sub">' + s.origin + '</div>' +
          '</td>' +
          '<td>' +
            gradeBadge +
            '<div class="user-info-sub" style="margin-top:3px;">Kadar: ' + s.brix + '</div>' +
          '</td>' +
          '<td><span class="amount-positive">' + formatRupiah(s.price) + '</span></td>' +
          '<td>' +
            '<div class="user-info-main">' + s.crates + ' Peti</div>' +
            '<div class="user-info-sub">' + kg.toLocaleString('id-ID') + ' Kg</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div class="row-actions">' +
              '<button class="btn btn-outline btn-xs" data-action="edit-stok" data-id="' + s.id + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-stok" data-id="' + s.id + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function openStokModal(editId) {
    var modal = document.getElementById('stokModal');
    var form = document.getElementById('stokForm');
    form.reset();

    if (editId) {
      var item = state.stokList.find(function (s) { return s.id === editId; });
      if (!item) return;
      document.getElementById('stokModalTitle').textContent = 'Edit Data Pasokan (' + item.id + ')';
      document.getElementById('stokIdInput').value = item.id;
      document.getElementById('stokVariety').value = item.variety;
      document.getElementById('stokOrigin').value = item.origin;
      document.getElementById('stokGrade').value = item.grade;
      document.getElementById('stokBrix').value = item.brix;
      document.getElementById('stokPrice').value = item.price;
      document.getElementById('stokCrates').value = item.crates;
      document.getElementById('stokStatus').value = item.status;
    } else {
      document.getElementById('stokModalTitle').textContent = 'Tambah Pasokan Mangga Baru (Create)';
      document.getElementById('stokIdInput').value = '';
    }

    modal.classList.add('is-open');
  }

  function deleteStokItem(id) {
    var item = state.stokList.find(function (s) { return String(s.id) === String(id); });
    if (!item) return;
    if (!confirm('Hapus stok pasokan ' + item.variety + ' dari database?')) return;
    fetch(API_BASE + '/stok/' + item.dbId, { method: 'DELETE', credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function () {
        loadMitraStokFromDatabase();
        showToast('Pasokan <strong>' + item.variety + '</strong> berhasil dihapus dari database.');
      })
      .catch(function () { showToast('Gagal menghapus stok dari server.'); });
  }

  // ==========================================
  // CRUD 2: RENDER & KELOLA KONTRAK PO
  // ==========================================
  function renderPOTable() {
    var tbody = document.getElementById('poTableBody');
    if (!tbody) return;

    var q1 = (document.getElementById('poSearchInput').value || '').toLowerCase().trim();
    var q2 = (document.getElementById('globalSearchInput').value || '').toLowerCase().trim();
    var q = q1 || q2;

    var filtered = state.poList.filter(function (po) {
      var matchStatus = currentPOStatusFilter === 'all' || po.status === currentPOStatusFilter;
      var matchQuery = !q ||
        po.id.toLowerCase().indexOf(q) !== -1 ||
        po.destination.toLowerCase().indexOf(q) !== -1 ||
        po.variety.toLowerCase().indexOf(q) !== -1;
      return matchStatus && matchQuery;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1.5rem;">Tidak ada kontrak PO pada filter ini.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(function (po) {
      var totalVal = Number(po.totalPrice || (Number(po.crates || 0) * Number(po.unitPrice || 275000)));
      var statusBadge = po.status === 'Selesai'
        ? '<span class="badge badge-green"><span class="badge-dot"></span>Selesai</span>'
        : (po.status === 'Dikirim' ? '<span class="badge badge-blue"><span class="badge-dot"></span>Dikirim</span>' : '<span class="badge badge-yellow">Terjadwal</span>');

      var ratingInfo = po.rating
        ? '<div style="margin-top:0.25rem; font-size:0.74rem; color:#d97706; font-weight:800;">' +
            'Rating: ' + po.rating + '/5 Bintang' +
            (po.reviewComment ? '<div style="color:#475569; font-weight:500; font-style:italic;">"' + po.reviewComment + '"</div>' : '') +
          '</div>'
        : '';

      return (
        '<tr>' +
          '<td><span class="ledger-code">' + po.id + '</span></td>' +
          '<td><div class="user-info-main">' + po.destination + '</div></td>' +
          '<td>' +
            '<div class="user-info-main">' + po.variety + '</div>' +
            '<div class="user-info-sub"><strong>' + po.crates + ' Peti</strong> (' + (po.crates * 10) + ' Kg)</div>' +
            ratingInfo +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + po.schedule + '</div>' +
            '<span class="cold-chain-tag" style="margin-top:3px;">' + po.fleet + '</span>' +
          '</td>' +
          '<td>' +
            '<span class="amount-positive">' + formatRupiah(totalVal) + '</span>' +
            '<div class="user-info-sub" style="color:#16a34a;font-weight:700;">Bersih Mitra: ' + formatRupiah(Math.round(totalVal * 0.90)) + '</div>' +
          '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div class="row-actions" style="flex-wrap:wrap;gap:4px;">' +
              '<button class="btn btn-outline btn-xs" data-action="invoice-po" data-id="' + po.id + '" style="border-color:#16a34a;color:#15803d;font-weight:700;">Invoice</button>' +
              '<button class="btn btn-outline btn-xs" data-action="track-po" data-id="' + po.id + '" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;">Lacak Paket</button>' +
              '<button class="btn btn-primary btn-xs" data-action="rate-po" data-id="' + po.id + '" title="Beri Rating 1-5 Bintang & Ulasan">Rating</button>' +
              '<button class="btn btn-outline btn-xs" data-action="edit-po" data-id="' + po.id + '">Edit</button>' +
              '<button class="btn btn-soft-red btn-xs" data-action="delete-po" data-id="' + po.id + '">Hapus</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function openPOModal(editId) {
    var modal = document.getElementById('poModal');
    var form = document.getElementById('poForm');
    form.reset();

    if (editId) {
      var po = state.poList.find(function (p) { return p.id === editId; });
      if (!po) return;
      document.getElementById('poModalTitle').textContent = 'Edit Kontrak PO (' + po.id + ')';
      document.getElementById('poIdInput').value = po.id;
      document.getElementById('poDestination').value = po.destination;
      document.getElementById('poSchedule').value = po.schedule;
      document.getElementById('poVariety').value = po.variety;
      document.getElementById('poCrates').value = po.crates;
      document.getElementById('poFleet').value = po.fleet;
      document.getElementById('poStatus').value = po.status;
    } else {
      document.getElementById('poModalTitle').textContent = 'Buat Kontrak PO Pengiriman Baru (Create)';
      document.getElementById('poIdInput').value = '';
    }

    modal.classList.add('is-open');
  }

  function deletePOItem(id) {
    var item = state.poList.find(function (p) { return String(p.id) === String(id); });
    if (!item) return;
    if (!confirm('Hapus kontrak PO ' + item.id + ' dari database?')) return;
    var endpoint = item.source === 'po' && item.poDbId
      ? ('/po/' + item.poDbId)
      : ('/orders/' + encodeURIComponent(item.dbId || item.id));
    fetch(API_BASE + endpoint, { method: 'DELETE', credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function () {
        syncMitraOrdersFromDatabase();
        showToast('Kontrak PO <strong>' + item.id + '</strong> berhasil dihapus dari database.');
      })
      .catch(function () { showToast('Gagal menghapus PO dari server.'); });
  }

  // ==========================================
  // CRUD 3: PROFIL MITRA
  // ==========================================
  function renderProfileForm() {
    document.getElementById('profCompany').value = state.profile.company || '';
    document.getElementById('profPic').value = state.profile.pic || '';
    document.getElementById('profContact').value = state.profile.contact || '';
    document.getElementById('profCity').value = state.profile.city || '';
    document.getElementById('profQuota').value = state.profile.quota || '';
    document.getElementById('profNib').value = state.profile.nib || '';
  }

  var switchMitraViewRef = null;
  var currentMitraTrackedInv = '';

  function renderAll() {
    renderKPIs();
    renderStokTable();
    renderPOTable();
    renderProfileForm();
    if (typeof renderMitraTransactionsTable === 'function') {
      renderMitraTransactionsTable();
    }
    if (typeof renderMitraPackageJourney === 'function') {
      renderMitraPackageJourney(currentMitraTrackedInv);
    }
  }

  function initEvents() {
    // Sidebar Switching
    var navBtns = document.querySelectorAll('.nav-item-btn[data-view]');
    var sections = document.querySelectorAll('.view-section');
    var viewTitles = {
      all: 'Dashboard',
      pasokan: 'Stok Pasokan',
      kontrak: 'Kontrak PO',
      printer: 'Transaksi & Invoice',
      lacak: 'Perjalanan Paket Online',
      profil: 'Profil Mitra'
    };
    function switchMitraView(view) {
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
          sec.style.display = (secName === 'printer' || secName === 'lacak') ? '' : 'none';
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
      document.getElementById('mitraSidebar').classList.remove('is-open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    switchMitraViewRef = switchMitraView;
    switchMitraView('all');
    navBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchMitraView(btn.getAttribute('data-view'));
      });
    });
    document.querySelectorAll('.kpi-card[data-jump]').forEach(function (card) {
      card.addEventListener('click', function () {
        switchMitraView(card.getAttribute('data-jump'));
      });
    });

    // Mobile Menu
    document.getElementById('mobileMenuBtn').addEventListener('click', function () {
      document.getElementById('mitraSidebar').classList.add('is-open');
    });
    document.getElementById('sidebarCloseBtn').addEventListener('click', function () {
      document.getElementById('mitraSidebar').classList.remove('is-open');
    });

    // Open Create Stok Modal
    ['openAddStokBtn', 'btnCreateStokTable'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', function () { openStokModal(null); });
    });

    ['closeStokModalBtn', 'cancelStokModalBtn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', function () { document.getElementById('stokModal').classList.remove('is-open'); });
    });

    // Submit Stok Form (Create / Update ke MySQL /api/stok)
    document.getElementById('stokForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('stokIdInput').value;
      var existingItem = editId ? state.stokList.find(function (s) { return String(s.id) === String(editId); }) : null;
      var payload = {
        varietas: document.getElementById('stokVariety').value.trim(),
        asal_kebun: document.getElementById('stokOrigin').value.trim(),
        grade: document.getElementById('stokGrade').value,
        brix: document.getElementById('stokBrix').value.trim(),
        harga_per_peti: Number(document.getElementById('stokPrice').value || 0),
        jumlah_peti: Number(document.getElementById('stokCrates').value || 0),
        status: document.getElementById('stokStatus').value
      };

      var url = (existingItem && existingItem.dbId) ? (API_BASE + '/stok/' + existingItem.dbId) : (API_BASE + '/stok');
      var method = (existingItem && existingItem.dbId) ? 'PUT' : 'POST';
      fetch(url, {
        method: method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Gagal'); return d; }); })
        .then(function () {
          document.getElementById('stokModal').classList.remove('is-open');
          loadMitraStokFromDatabase();
          showToast(existingItem ? 'Data stok berhasil diperbarui di database!' : 'Pasokan baru berhasil disimpan ke database!');
        })
        .catch(function (err) {
          showToast('Gagal menyimpan stok: ' + (err.message || 'Pastikan Anda login sebagai Mitra.'));
        });
    });

    // Open Create PO Modal
    document.getElementById('openAddPOBtn').addEventListener('click', function () {
      openPOModal(null);
    });
    ['closePOModalBtn', 'cancelPOModalBtn'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        document.getElementById('poModal').classList.remove('is-open');
      });
    });

    // Submit PO Form (Create / Update ke MySQL /api/po & /api/orders/sync)
    document.getElementById('poForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('poIdInput').value;
      var varSelect = document.getElementById('poVariety');
      var selectedOpt = varSelect.options[varSelect.selectedIndex];
      var unitPrice = Number(selectedOpt ? selectedOpt.getAttribute('data-price') : 0);
      var produkId = Number(selectedOpt ? selectedOpt.getAttribute('data-produk-id') : 0);
      var crates = Math.max(1, Number(document.getElementById('poCrates').value || 10));
      var poCode = editId || ('PO-MTR-' + Date.now().toString().slice(-6));
      var existingPo = editId ? state.poList.find(function (p) { return String(p.id) === String(editId); }) : null;

      var poPayload = {
        no_po: poCode,
        tujuan: document.getElementById('poDestination').value.trim(),
        jadwal_kirim: document.getElementById('poSchedule').value.trim(),
        varietas: varSelect.value,
        jumlah_peti: crates,
        total_nilai: crates * unitPrice,
        armada: document.getElementById('poFleet').value,
        status: document.getElementById('poStatus').value
      };

      var poUrl = (existingPo && existingPo.poDbId) ? (API_BASE + '/po/' + existingPo.poDbId) : (API_BASE + '/po');
      var poMethod = (existingPo && existingPo.poDbId) ? 'PUT' : 'POST';

      Promise.all([
        fetch(poUrl, {
          method: poMethod,
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(poPayload)
        }),
        fetch(API_BASE + '/orders/sync', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            no_invoice: poCode,
            produk_id: produkId,
            varietas: poPayload.varietas,
            jumlah_peti: crates,
            jumlah_kg: crates * 10,
            unit_price: unitPrice,
            total_harga: crates * unitPrice,
            alamat_tujuan: poPayload.tujuan,
            metode_bayar: 'Kontrak PO Mitra B2B (' + poPayload.armada + ')',
            status_pesanan: poPayload.status === 'Terjadwal' ? 'Diproses' : poPayload.status,
            role: 'mitra'
          })
        })
      ]).then(function () {
        document.getElementById('poModal').classList.remove('is-open');
        syncMitraOrdersFromDatabase();
        loadMitraPrintQueue();
        showToast('Kontrak PO <strong>' + poCode + '</strong> berhasil disimpan ke Database &amp; disinkronkan ke Admin!');
      }).catch(function () {
        showToast('Gagal menyimpan kontrak PO ke server.');
      });
    });

    // Delegated Table Actions (Edit / Delete)
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');

      if (action === 'edit-stok') openStokModal(id);
      if (action === 'delete-stok') deleteStokItem(id);
      if (action === 'invoice-po') openMitraInvoiceById(id);
      if (action === 'track-po') jumpToMitraPackageJourney(id);
      if (action === 'rate-po') openMitraRatingModal(id);
      if (action === 'edit-po') openPOModal(id);
      if (action === 'delete-po') deletePOItem(id);
    });

    // Filters
    document.querySelectorAll('#stokGradeFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#stokGradeFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentGradeFilter = pill.getAttribute('data-grade');
        renderStokTable();
      });
    });

    document.querySelectorAll('#poStatusFilter .filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        document.querySelectorAll('#poStatusFilter .filter-pill').forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        currentPOStatusFilter = pill.getAttribute('data-postatus');
        renderPOTable();
      });
    });

    ['globalSearchInput', 'stokSearchInput', 'poSearchInput'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', function () {
          renderStokTable();
          renderPOTable();
        });
      }
    });

    // Profile Update Form -> PUT /api/profile
    document.getElementById('mitraProfileForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var profPayload = {
        company: document.getElementById('profCompany').value.trim(),
        pic: document.getElementById('profPic').value.trim(),
        phone: document.getElementById('profContact').value.trim(),
        city: document.getElementById('profCity').value.trim(),
        quota: document.getElementById('profQuota').value.trim(),
        nib: document.getElementById('profNib').value.trim()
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
            company: profPayload.company,
            pic: profPayload.pic,
            contact: profPayload.phone,
            city: profPayload.city,
            quota: profPayload.quota,
            nib: profPayload.nib
          };
          renderKPIs();
          showToast('Profil &amp; Legalitas <strong>' + state.profile.company + '</strong> berhasil disimpan ke database!');
        })
        .catch(function () { showToast('Gagal menyimpan profil mitra.'); });
    });
  }

  // ==========================================
  // ANTREAN CETAK STRUK PRINTER THERMAL & RIWAYAT RATING MITRA
  // ==========================================

  function openMitraRatingModal(poId) {
    var po = state.poList.find(function (item) { return item.id === poId; });
    if (!po) return;

    var infoIconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="#cbd5e1" stroke="#ffffff" stroke-width="2" style="vertical-align:-2px;margin-left:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    var starBoxSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

    var modal = document.getElementById('mitraRatingModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'mitraRatingModal';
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
              '<p style="margin:2px 0 0; font-size:0.82rem; color:#64748b;">Berikan penilaian dan ulasan untuk pasokan ini.</p>' +
            '</div>' +
            '<button type="button" id="closeMitraRatingModal" aria-label="Tutup" style="background:transparent; border:none; color:#64748b; cursor:pointer; padding:4px; display:flex; align-items:center; justify-content:center; border-radius:8px;">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
            '</button>' +
          '</div>' +

          /* Form Body */
          '<form id="mitraRatingForm">' +
            '<input type="hidden" id="mRatePoCode" />' +
            '<input type="hidden" id="mRateStarValue" value="4" />' +
            '<div style="padding:20px 24px; display:flex; flex-direction:column; gap:18px;">' +
              /* Your Rating (5 Star Boxes) */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Rating Anda ' + infoIconSvg + '</label>' +
                '<div id="mRateStarGrid" style="display:grid; grid-template-columns:repeat(5, 1fr); gap:10px;">' +
                  [1, 2, 3, 4, 5].map(function (n) {
                    return '<button type="button" class="js-m-star-box" data-star="' + n + '" style="height:52px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all 0.15s ease; color:#f5b041;">' + starBoxSvg + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +

              /* Product Name */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Nama Produk ' + infoIconSvg + '</label>' +
                '<div style="position:relative;">' +
                  '<input type="text" id="mRateProductNameInput" readonly style="width:100%; height:44px; padding:0 38px 0 14px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; font-size:0.9rem; color:#0f172a; font-weight:500; outline:none;" />' +
                  '<span style="position:absolute; right:12px; top:50%; transform:translateY(-50%); pointer-events:none; display:flex;">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#94a3b8" stroke="#ffffff" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' +
                  '</span>' +
                '</div>' +
              '</div>' +

              /* Product Review (Optional) */
              '<div>' +
                '<label style="display:block; font-size:0.86rem; font-weight:600; color:#0f172a; margin-bottom:8px;">Ulasan Produk <span style="font-weight:400; color:#64748b;">(Opsional)</span></label>' +
                '<div style="position:relative;">' +
                  '<textarea id="mRateCommentInput" maxlength="200" rows="4" placeholder="Tulis ulasan detail mengenai produk..." style="width:100%; padding:12px 14px 26px 14px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; font-size:0.88rem; color:#0f172a; font-family:inherit; resize:vertical; min-height:104px; outline:none;"></textarea>' +
                  '<span id="mRateCharCounter" style="position:absolute; right:14px; bottom:10px; font-size:0.76rem; color:#94a3b8; pointer-events:none;">0/200</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* Footer */
            '<div style="padding:16px 24px; border-top:1px solid #f1f5f9; display:grid; grid-template-columns:1fr 1fr; gap:12px; background:#ffffff;">' +
              '<button type="button" id="cancelMitraRatingBtn" style="height:44px; border-radius:12px; border:1.5px solid #e2e8f0; background:#ffffff; color:#475569; font-size:0.9rem; font-weight:600; cursor:pointer;">Cancel</button>' +
              '<button type="submit" style="height:44px; border-radius:12px; border:none; background:#16a34a; color:#ffffff; font-size:0.9rem; font-weight:600; cursor:pointer; box-shadow:0 4px 12px rgba(22,163,74,0.22);">Submit</button>' +
            '</div>' +
          '</form>' +
        '</div>';
      document.body.appendChild(modal);

      var paintStars = function (val) {
        document.getElementById('mRateStarValue').value = String(val);
        modal.querySelectorAll('.js-m-star-box').forEach(function (btn) {
          var s = parseInt(btn.getAttribute('data-star'), 10);
          var active = s <= val;
          btn.style.color = active ? '#f5b041' : '#cbd5e1';
          btn.style.borderColor = active ? '#fde68a' : '#e2e8f0';
          btn.style.background = active ? '#fffdf7' : '#ffffff';
        });
      };
      modal._paintStars = paintStars;

      modal.querySelectorAll('.js-m-star-box').forEach(function (btn) {
        btn.addEventListener('click', function () {
          paintStars(parseInt(btn.getAttribute('data-star'), 10) || 5);
        });
      });

      var commentEl = document.getElementById('mRateCommentInput');
      var counterEl = document.getElementById('mRateCharCounter');
      commentEl.addEventListener('input', function () {
        counterEl.textContent = (commentEl.value || '').length + '/200';
      });

      var closeFn = function () { modal.classList.remove('is-open'); };
      document.getElementById('closeMitraRatingModal').addEventListener('click', closeFn);
      document.getElementById('cancelMitraRatingBtn').addEventListener('click', closeFn);
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) closeFn();
      });

      document.getElementById('mitraRatingForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var code = document.getElementById('mRatePoCode').value;
        var star = parseInt(document.getElementById('mRateStarValue').value, 10) || 5;
        var comment = document.getElementById('mRateCommentInput').value.trim() || ('Rating ' + star + ' bintang untuk pasokan grosir.');

        var item = state.poList.find(function (x) { return x.id === code; });
        if (item) {
          item.rating = star;
          item.reviewComment = comment;
          item.status = 'Selesai';
          saveState();
          renderAll();
        }

        var reviewerName = (state.profile && state.profile.company)
          ? (state.profile.pic ? (state.profile.pic + ' — ' + state.profile.company) : state.profile.company)
          : 'Mitra Grosir UGM';
        var varietyName = (item && item.variety) ? item.variety : 'Mangga Gedong Gincu Grade A';

        try {
          var pubRevs = JSON.parse(localStorage.getItem('ugm_public_reviews_v1') || '[]');
          if (!Array.isArray(pubRevs)) pubRevs = [];
          pubRevs = pubRevs.filter(function (r) { return r && r.orderCode !== code; });
          pubRevs.unshift({
            orderCode: code,
            nama_pengulas: reviewerName,
            role_pengulas: 'Mitra Grosir',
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
            pesanan_id: (item && item.dbId) ? item.dbId : 0,
            produk_id: (item && item.produkId) ? item.produkId : 1,
            varietas: varietyName,
            rating: star,
            komentar: comment,
            nama_pengulas: reviewerName,
            role_pengulas: 'Mitra Grosir'
          })
        }).catch(function () {});

        closeFn();
        showToast('Rating <strong>' + star + '/5</strong> &amp; ulasan berhasil dikirim ke Testimoni Publik!');
      });
    }

    var initStar = Number(po.rating || 4);
    document.getElementById('mRatePoCode').value = po.id;
    document.getElementById('mRateProductNameInput').value = po.variety + ' (' + po.id + ')';
    document.getElementById('mRateCommentInput').value = po.reviewComment || '';
    document.getElementById('mRateCharCounter').textContent = (po.reviewComment || '').length + '/200';
    if (typeof modal._paintStars === 'function') modal._paintStars(initStar);
    modal.classList.add('is-open');
  }

  function loadMitraProductsForDropdown() {
    fetch(API_BASE + '/produk', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        var list = (res && Array.isArray(res.varieties)) ? res.varieties : [];
        var sel = document.getElementById('poVariety');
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

  function loadMitraProfileFromDatabase() {
    fetch(API_BASE + '/profile', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !res.user) return;
        var u = res.user;
        var m = res.mitra || {};
        state.profile = {
          company: m.nama_usaha || u.nama || 'Mitra Grosir',
          pic: m.pic || u.nama || '',
          contact: m.no_hp || u.no_wa || u.email || '',
          city: m.kota || u.kota || '',
          quota: m.kuota_mingguan || '-',
          nib: m.dokumen || '-'
        };
        renderKPIs();
        renderProfileForm();
      })
      .catch(function () {});
  }

  function loadMitraStokFromDatabase() {
    fetch(API_BASE + '/stok', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (res) {
        if (!res || !Array.isArray(res.stok)) return;
        state.stokList = res.stok.map(function (s) {
          return {
            id: s.kode_batch || ('STK-' + s.id),
            dbId: Number(s.id),
            variety: s.varietas || '-',
            origin: s.asal_kebun || '-',
            grade: s.grade || 'Grade A',
            brix: s.brix || '-',
            price: Number(s.harga_per_peti || 0),
            crates: Number(s.jumlah_peti || 0),
            status: s.status || 'Siap Kirim'
          };
        });
        renderAll();
      })
      .catch(function () {});
  }

  function syncMitraOrdersFromDatabase() {
    Promise.all([
      fetch(API_BASE + '/po', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : { po: [] }; }).catch(function () { return { po: [] }; }),
      fetch(API_BASE + '/orders/history', { credentials: 'include' }).then(function (r) { return r.ok ? r.json() : { orders: [] }; }).catch(function () { return { orders: [] }; })
    ]).then(function (results) {
      var poRows = (results[0] && Array.isArray(results[0].po)) ? results[0].po : [];
      var ordRows = (results[1] && Array.isArray(results[1].orders)) ? results[1].orders : [];
      var merged = [];
      var seen = {};

      ordRows.forEach(function (dbOrd) {
        var code = dbOrd.kode_pesanan || ('INV-' + dbOrd.id);
        seen[code] = true;
        var crates = Math.max(1, Number(dbOrd.jumlah_peti) || Math.round((Number(dbOrd.jumlah_kg) || 10) / 10));
        var total = Number(dbOrd.total_harga || dbOrd.total_bayar || 0);
        merged.push({
          id: code,
          dbId: Number(dbOrd.id),
          source: 'order',
          produkId: Number(dbOrd.produk_id) || 0,
          destination: dbOrd.alamat_kirim || '-',
          schedule: dbOrd.created_at || '-',
          variety: dbOrd.varietas || '-',
          crates: crates,
          unitPrice: crates > 0 ? Math.round(total / crates) : 0,
          totalPrice: total,
          fleet: (dbOrd.ekspedisi_nama || 'Armada Cold-Chain') + (dbOrd.resi_pengiriman ? ' • Resi: ' + dbOrd.resi_pengiriman : ''),
          status: dbOrd.status_pesanan === 'Menunggu Pembayaran' ? 'Terjadwal' : (dbOrd.status_pesanan || 'Terjadwal'),
          rating: dbOrd.rating_ulasan ? Number(dbOrd.rating_ulasan) : null,
          reviewComment: dbOrd.komentar_ulasan || ''
        });
      });

      poRows.forEach(function (p) {
        var code = p.no_po || ('PO-' + p.id);
        var existing = merged.find(function (x) { return x.id === code; });
        if (existing) {
          existing.poDbId = Number(p.id);
          return;
        }
        var crates = Math.max(1, Number(p.jumlah_peti) || 1);
        var total = Number(p.total_nilai) || 0;
        merged.push({
          id: code,
          poDbId: Number(p.id),
          source: 'po',
          destination: p.tujuan || '-',
          schedule: p.jadwal_kirim || '-',
          variety: p.varietas || '-',
          crates: crates,
          unitPrice: crates > 0 ? Math.round(total / crates) : 0,
          totalPrice: total,
          fleet: p.armada || 'Truk Reefer Cold-Chain (12°C)',
          status: p.status || 'Terjadwal'
        });
      });

      state.poList = merged;
      renderAll();
    });
  }

  var printQueueItems = [];
  var combinedMitraTransactions = [];

  function escapeHtmlSafe(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var mitraPrinterBound = false;
  function checkMitraPrinterBridge() {
    var badge = document.getElementById('mitraPrinterBridgeBadge');
    if (!badge) return;

    var updateBadgeFromBrowser = function (st) {
      if (st && st.connected) {
        badge.style.background = '#dcfce7';
        badge.style.color = '#15803d';
        badge.textContent = '' + (st.name || st.transport.toUpperCase()) + ' (Siap)';
        return true;
      }
      return false;
    };

    if (window.UGMThermalPrinter && !mitraPrinterBound) {
      mitraPrinterBound = true;
      window.UGMThermalPrinter.onStatusChange(function (st) {
        if (!updateBadgeFromBrowser(st)) {
          badge.style.background = '#fef3c7';
          badge.style.color = '#92400e';
          badge.textContent = 'Printer: Belum Terhubung';
        }
      });
      var bindBtn = function (id, methodName, label) {
        var b = document.getElementById(id);
        if (!b) return;
        b.addEventListener('click', function () {
          window.UGMThermalPrinter[methodName]()
            .then(function (info) {
              showToast('Printer ' + label + ' terhubung: <strong>' + escapeHtmlSafe(info.name || label) + '</strong>');
            })
            .catch(function (err) {
              if (err && err.name === 'NotFoundError') return;
              showToast((err && err.message) ? err.message : ('Gagal menghubungkan printer ' + label));
            });
        });
      };
      bindBtn('btnMitraConnectUsb', 'connectUsb', 'USB');
      bindBtn('btnMitraConnectBt', 'connectBluetooth', 'Bluetooth');
      bindBtn('btnMitraConnectSerial', 'connectSerial', 'Serial/COM');
    }

    if (window.UGMThermalPrinter && updateBadgeFromBrowser(window.UGMThermalPrinter.getStatus())) {
      return;
    }

    fetch(API_BASE + '/printers', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var list = (d && Array.isArray(d.printers)) ? d.printers : [];
        if (list.length > 0) {
          badge.style.background = '#dcfce7';
          badge.style.color = '#15803d';
          badge.textContent = list[0].name + ' — Siap Cetak';
        } else {
          badge.style.background = '#fef3c7';
          badge.style.color = '#92400e';
          badge.textContent = 'Printer: Klik USB / BT';
        }
      })
      .catch(function () {});
  }

  function buildCombinedMitraTransactions() {
    var list = [];
    var seen = {};

    (printQueueItems || []).forEach(function (it) {
      var code = it.no_invoice || ('INV-' + it.id);
      if (seen[code]) return;
      seen[code] = true;
      var gross = Number(it.total_harga || 0) + Number(it.ongkir || 0);
      var adminCut = Math.round(gross * 0.10);
      var netMitra = gross - adminCut;
      var kg = Number(it.jumlah_kg || 10);
      var crates = Math.max(1, Number(it.jumlah_peti || Math.ceil(kg / 10)));
      var kurir = ((it.kurir_company || '') + ' ' + (it.kurir_type || '')).toUpperCase().trim() || 'Truk Reefer Cold-Chain';
      list.push({
        invoiceNo: code,
        dbId: Number(it.id || 0),
        date: it.dibuat_pada || 'Hari Ini',
        buyerName: it.nama_pembeli || 'Pelanggan UGM',
        buyerPhone: it.no_wa || '-',
        destination: it.alamat_tujuan || state.profile.city || 'Jakarta',
        variety: it.varietas || 'Mangga Grade A',
        crates: crates,
        kg: kg,
        unitPrice: Math.round(gross / crates),
        grossTotal: gross,
        adminFee: adminCut,
        mitraNet: netMitra,
        fleet: kurir + (it.resi ? ' • Resi: ' + it.resi : ''),
        resi: it.resi || '-',
        status: (it.status_bayar === 'lunas' || it.status_bayar === 'Lunas') ? 'Lunas' : 'Terjadwal'
      });
    });

    (state.poList || []).forEach(function (po) {
      var code = po.id;
      if (seen[code]) return;
      seen[code] = true;
      var crates = Number(po.crates || 10);
      var gross = Number(po.totalPrice || (crates * Number(po.unitPrice || 275000)));
      var adminCut = Math.round(gross * 0.10);
      var netMitra = gross - adminCut;
      list.push({
        invoiceNo: code,
        dbId: Number(po.dbId || 0),
        date: po.schedule || 'Hari Ini',
        buyerName: po.buyerName || state.profile.company || 'Mitra Grosir B2B',
        buyerPhone: state.profile.contact || '-',
        destination: po.destination || 'Gudang Distribusi',
        variety: po.variety || 'Mangga Grade A',
        crates: crates,
        kg: crates * 10,
        unitPrice: Number(po.unitPrice || Math.round(gross / crates)),
        grossTotal: gross,
        adminFee: adminCut,
        mitraNet: netMitra,
        fleet: po.fleet || 'Truk Reefer Cold-Chain (12°C)',
        resi: po.resi || '-',
        status: po.status || 'Selesai'
      });
    });

    combinedMitraTransactions = list;
    return list;
  }

  function renderMitraTransactionsTable() {
    var tbody = document.getElementById('mitraPrintQueueBody');
    if (!tbody) return;

    var list = buildCombinedMitraTransactions();
    var totalGross = 0;
    var totalAdmin = 0;
    var totalNet = 0;
    list.forEach(function (t) {
      totalGross += t.grossTotal;
      totalAdmin += t.adminFee;
      totalNet += t.mitraNet;
    });

    var gText = document.getElementById('mitraGrossTotalText');
    var aText = document.getElementById('mitraAdminFeeTotalText');
    var nText = document.getElementById('mitraNetProfitTotalText');
    var kpiNet = document.getElementById('kpiMitraNetProfit');
    var kpiCut = document.getElementById('kpiMitraAdminCutInfo');
    if (gText) gText.textContent = formatRupiah(totalGross);
    if (aText) aText.textContent = '- ' + formatRupiah(totalAdmin);
    if (nText) nText.textContent = formatRupiah(totalNet);
    if (kpiNet) kpiNet.textContent = formatRupiah(totalNet);
    if (kpiCut) kpiCut.textContent = 'Potongan Admin (10%): -' + formatRupiah(totalAdmin);

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:1.25rem; color:var(--text-muted);">Belum ada riwayat transaksi.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (t, idx) {
      var stBadge = (t.status === 'Selesai' || t.status === 'Lunas')
        ? '<span class="badge badge-green"><span class="badge-dot"></span>' + escapeHtmlSafe(t.status) + '</span>'
        : '<span class="badge badge-blue"><span class="badge-dot"></span>' + escapeHtmlSafe(t.status) + '</span>';

      return (
        '<tr>' +
          '<td>' +
            '<span class="ledger-code">' + escapeHtmlSafe(t.invoiceNo) + '</span>' +
            '<div class="user-info-sub" style="margin-top:3px;">' + escapeHtmlSafe(t.date) + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + escapeHtmlSafe(t.buyerName) + '</div>' +
            '<div class="user-info-sub">' + escapeHtmlSafe(t.destination) + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="user-info-main">' + escapeHtmlSafe(t.variety) + '</div>' +
            '<div class="user-info-sub"><strong>' + t.crates + ' Peti</strong> (' + t.kg.toLocaleString('id-ID') + ' Kg)</div>' +
          '</td>' +
          '<td><span style="font-weight:700;color:#0f172a;">' + formatRupiah(t.grossTotal) + '</span></td>' +
          '<td><span style="font-weight:700;color:#e11d48;">- ' + formatRupiah(t.adminFee) + '</span></td>' +
          '<td><span class="amount-positive" style="font-size:0.92rem;">' + formatRupiah(t.mitraNet) + '</span></td>' +
          '<td>' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
              stBadge +
              '<button type="button" class="btn btn-primary btn-xs" data-mitra-invoice-idx="' + idx + '">Lihat Invoice</button>' +
              '<button type="button" class="btn btn-outline btn-xs" data-print-queue-idx="' + idx + '">Cetak Struk</button>' +
              '<button type="button" class="btn btn-outline btn-xs" data-mitra-track-idx="' + idx + '" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;">Perjalanan Paket</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
    renderMitraPackageJourney(currentMitraTrackedInv);
  }

  function renderMitraPackageJourney(selectedInvoiceNo) {
    var selectEl = document.getElementById('mitraTrackOrderSelect');
    var container = document.getElementById('mitraPackageJourneyContainer');
    if (!container) return;

    var list = combinedMitraTransactions && combinedMitraTransactions.length
      ? combinedMitraTransactions
      : buildCombinedMitraTransactions();

    if (!list.length) {
      if (selectEl) selectEl.innerHTML = '<option value="">Belum ada pengiriman online</option>';
      container.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--text-muted);">Belum ada paket pengiriman online Mitra.</div>';
      return;
    }

    if (selectedInvoiceNo) {
      currentMitraTrackedInv = selectedInvoiceNo;
    }
    var trx = list.find(function (t) { return t.invoiceNo === currentMitraTrackedInv; }) || list[0];
    currentMitraTrackedInv = trx.invoiceNo;

    if (selectEl) {
      selectEl.innerHTML = list.map(function (t) {
        var rCode = t.resi && t.resi !== '-' ? t.resi : ('WYB-MTR-' + String(t.invoiceNo).replace(/[^A-Z0-9]/gi, '').slice(-6));
        return '<option value="' + escapeHtmlSafe(t.invoiceNo) + '"' + (t.invoiceNo === trx.invoiceNo ? ' selected' : '') + '>' +
          escapeHtmlSafe(t.invoiceNo) + ' — ' + escapeHtmlSafe(t.variety) + ' (Resi: ' + escapeHtmlSafe(rCode) + ')' +
        '</option>';
      }).join('');
    }

    var resiCode = (trx.resi && trx.resi !== '-') ? trx.resi : ('WYB-MTR-' + String(trx.invoiceNo).replace(/[^A-Z0-9]/gi, '').slice(-6));
    var stage = (trx.status === 'Selesai') ? 5 : ((trx.status === 'Dikirim' || trx.status === 'Lunas') ? 4 : 3);

    var steps = [
      {
        num: 1,
        title: 'Pesanan & Invoice Grosir Terverifikasi',
        time: trx.date || 'Hari H • 08:00 WIB',
        loc: 'Sistem B2B & Checkout Online UGM Gajah Madu',
        desc: 'Transaksi #' + trx.invoiceNo + ' tercatat resmi. Nilai Kotor ' + formatRupiah(trx.grossTotal) + ' (Keuntungan Bersih Mitra 90%: ' + formatRupiah(trx.mitraNet) + ').'
      },
      {
        num: 2,
        title: 'Sortir Mutu Grade A & Muat Gudang Cold-Storage',
        time: 'Hari H • 10:15 WIB',
        loc: 'Gudang Utama Cold-Chain UGM Gajah Madu',
        desc: 'Volume ' + trx.crates + ' Peti (' + trx.kg + ' Kg) ' + trx.variety + ' telah disortir dan dimuat ke armada/kemasan berpendingin.'
      },
      {
        num: 3,
        title: 'Diserahkan ke Ekspedisi / Armada Cold-Chain',
        time: 'Hari H • 13:40 WIB',
        loc: 'Hub Logistik (' + (trx.fleet || 'JNE / Armada Reefer Cold-Chain') + ')',
        desc: 'Paket telah diberangkatkan dengan Nomor Resi ' + resiCode + ' menuju lokasi tujuan.'
      },
      {
        num: 4,
        title: 'Dalam Perjalanan / Transit Kota Tujuan',
        time: 'H+1 • 06:30 WIB',
        loc: 'Hub Distribusi Kota Tujuan',
        desc: 'Paket sedang dalam pengantaran menuju ' + trx.buyerName + ' (' + trx.destination + ').'
      },
      {
        num: 5,
        title: 'Paket Tiba & Diterima di Tujuan',
        time: stage === 5 ? 'Selesai Diterima • Terverifikasi' : 'Estimasi Tiba 1–2 Hari Kerja',
        loc: trx.destination,
        desc: stage === 5
          ? 'Seluruh peti mangga telah diterima dalam kondisi segar oleh ' + trx.buyerName + '.'
          : 'Menunggu konfirmasi serah terima di lokasi tujuan.'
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
              '<div style="font-weight:800;font-size:0.9rem;color:#0f172a;">' + escapeHtmlSafe(st.title) + '</div>' +
              '<span style="font-size:0.75rem;font-weight:700;padding:3px 9px;border-radius:99px;background:' + (done ? '#dcfce7' : '#e2e8f0') + ';color:' + (done ? '#15803d' : '#64748b') + ';">' + escapeHtmlSafe(st.time) + '</span>' +
            '</div>' +
            '<div style="font-size:0.78rem;font-weight:700;color:#1d4ed8;margin-top:3px;"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>' + escapeHtmlSafe(st.loc) + '</div>' +
            '<div style="font-size:0.82rem;color:#475569;margin-top:4px;line-height:1.45;">' + escapeHtmlSafe(st.desc) + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:18px;">' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">Nomor Resi &amp; Armada</div>' +
          '<div style="font-size:1.05rem;font-weight:800;color:#1d4ed8;margin-top:4px;">' + escapeHtmlSafe(resiCode) + '</div>' +
          '<div style="font-size:0.78rem;color:#334155;margin-top:2px;">' + escapeHtmlSafe(trx.fleet || 'Ekspedisi Cold-Chain') + '</div>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">No. Invoice &amp; Volume</div>' +
          '<div style="font-size:0.98rem;font-weight:800;color:#0f172a;margin-top:4px;">' + escapeHtmlSafe(trx.invoiceNo) + '</div>' +
          '<div style="font-size:0.78rem;color:#334155;margin-top:2px;">' + escapeHtmlSafe(trx.variety) + ' (' + trx.crates + ' Peti / ' + trx.kg + ' Kg)</div>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;">' +
          '<div style="font-size:0.73rem;font-weight:700;color:#64748b;text-transform:uppercase;">Penerima &amp; Tujuan</div>' +
          '<div style="font-size:0.86rem;font-weight:700;color:#0f172a;margin-top:4px;">' + escapeHtmlSafe(trx.buyerName) + '</div>' +
          '<div style="font-size:0.77rem;color:#475569;margin-top:2px;">' + escapeHtmlSafe(trx.destination) + '</div>' +
        '</div>' +
        '<div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;">' +
          '<div>' +
            '<div style="font-size:0.73rem;font-weight:700;color:#15803d;text-transform:uppercase;">Keuntungan Bersih Mitra (90%)</div>' +
            '<div style="font-size:1.05rem;font-weight:800;color:#16a34a;margin-top:4px;">' + formatRupiah(trx.mitraNet) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-xs" data-action="invoice-po" data-id="' + escapeHtmlSafe(trx.invoiceNo) + '">Lihat Invoice</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        stepperHtml +
      '</div>';
  }

  function jumpToMitraPackageJourney(invoiceNo) {
    currentMitraTrackedInv = invoiceNo;
    renderMitraPackageJourney(invoiceNo);
    if (typeof switchMitraViewRef === 'function') {
      switchMitraViewRef('lacak');
    }
  }

  function loadMitraPrintQueue() {
    renderMitraTransactionsTable();
    fetch(API_BASE + '/print-queue', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        printQueueItems = (res && Array.isArray(res.items)) ? res.items : [];
        renderMitraTransactionsTable();
      })
      .catch(function () {
        renderMitraTransactionsTable();
      });
  }

  function openMitraInvoiceById(poId) {
    buildCombinedMitraTransactions();
    var found = combinedMitraTransactions.find(function (t) { return t.invoiceNo === poId; });
    if (found) openMitraInvoiceModal(found);
  }

  function openMitraInvoiceModal(trx) {
    if (!trx) return;
    var modal = document.getElementById('mitraInvoiceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'mitraInvoiceModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
    }

    modal.innerHTML =
      '<div class="modal-card" style="max-width:620px;width:100%;border-radius:20px;background:#ffffff;border:1px solid #e2e8f0;box-shadow:0 24px 48px rgba(15,23,42,0.16);overflow:hidden;padding:0;">' +
        '<div style="padding:18px 24px;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
            '<img src="../halaman-utama/gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" style="height:42px;width:auto;object-fit:contain;" />' +
            '<div>' +
              '<h3 style="margin:0;font-size:1.05rem;font-weight:800;color:#0f172a;">INVOICE RESMI &amp; RINCIAN BAGI HASIL MITRA</h3>' +
              '<p style="margin:2px 0 0;font-size:0.78rem;color:#64748b;">UGM Gajah Madu Indonesia • #' + escapeHtmlSafe(trx.invoiceNo) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" id="closeMitraInvoiceModalBtn" style="background:transparent;border:none;color:#64748b;cursor:pointer;padding:6px;">✕</button>' +
        '</div>' +

        '<div style="padding:22px 24px;" id="mitraInvoicePrintableArea">' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;font-size:0.83rem;">' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Informasi Invoice</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">No: ' + escapeHtmlSafe(trx.invoiceNo) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">Tanggal: ' + escapeHtmlSafe(trx.date) + '</div>' +
              '<div style="color:#15803d;font-weight:700;margin-top:2px;">Status: ' + escapeHtmlSafe(trx.status) + '</div>' +
            '</div>' +
            '<div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0;">' +
              '<div style="font-size:0.72rem;font-weight:700;color:#64748b;text-transform:uppercase;">Penerima &amp; Logistik</div>' +
              '<div style="font-weight:800;color:#0f172a;margin-top:4px;">' + escapeHtmlSafe(trx.buyerName) + '</div>' +
              '<div style="color:#475569;margin-top:2px;">' + escapeHtmlSafe(trx.destination) + '</div>' +
              '<div style="color:#475569;margin-top:2px;font-size:0.77rem;">' + escapeHtmlSafe(trx.fleet) + '</div>' +
            '</div>' +
          '</div>' +

          '<table style="width:100%;border-collapse:collapse;font-size:0.84rem;margin-bottom:18px;">' +
            '<thead>' +
              '<tr style="background:#f0fdf4;color:#14532d;border-bottom:2px solid #bbf7d0;">' +
                '<th style="text-align:left;padding:10px;">Deskripsi Produk Mangga</th>' +
                '<th style="text-align:center;padding:10px;">Volume</th>' +
                '<th style="text-align:right;padding:10px;">Harga / Peti</th>' +
                '<th style="text-align:right;padding:10px;">Subtotal Kotor</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              '<tr style="border-bottom:1px solid #e2e8f0;">' +
                '<td style="padding:12px 10px;font-weight:700;color:#0f172a;">' + escapeHtmlSafe(trx.variety) + '</td>' +
                '<td style="padding:12px 10px;text-align:center;">' + trx.crates + ' Peti (' + trx.kg + ' Kg)</td>' +
                '<td style="padding:12px 10px;text-align:right;">' + formatRupiah(trx.unitPrice) + '</td>' +
                '<td style="padding:12px 10px;text-align:right;font-weight:700;">' + formatRupiah(trx.grossTotal) + '</td>' +
              '</tr>' +
            '</tbody>' +
          '</table>' +

          '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">' +
            '<div style="display:flex;justify-content:space-between;color:#334155;">' +
              '<span>Total Nilai Transaksi Kotor (100%)</span>' +
              '<strong>' + formatRupiah(trx.grossTotal) + '</strong>' +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;color:#e11d48;">' +
              '<span>Potongan Komisi Layanan Admin Platform (10%)</span>' +
              '<strong>- ' + formatRupiah(trx.adminFee) + '</strong>' +
            '</div>' +
            '<div style="border-top:1.5px dashed #cbd5e1;padding-top:10px;margin-top:2px;display:flex;justify-content:space-between;font-size:1.02rem;color:#15803d;font-weight:800;">' +
              '<span>Keuntungan Bersih Mitra (90%)</span>' +
              '<span>' + formatRupiah(trx.mitraNet) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="padding:14px 24px;border-top:1px solid #f1f5f9;display:flex;justify-content:flex-end;gap:10px;background:#ffffff;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnCancelMitraInvoice">Tutup</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnPrintMitraInvoicePdf">Cetak Invoice (PDF)</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnPrintMitraThermalStruk" style="background:#16a34a;">Cetak Struk Thermal (POS58)</button>' +
        '</div>' +
      '</div>';

    var closeFn = function () { modal.classList.remove('is-open'); };
    document.getElementById('closeMitraInvoiceModalBtn').onclick = closeFn;
    document.getElementById('btnCancelMitraInvoice').onclick = closeFn;
    modal.onclick = function (ev) { if (ev.target === modal) closeFn(); };

    document.getElementById('btnPrintMitraInvoicePdf').onclick = function () {
      window.print();
    };
    document.getElementById('btnPrintMitraThermalStruk').onclick = function () {
      printMitraTransactionToThermal(trx);
    };

    modal.classList.add('is-open');
  }

  function printMitraTransactionToThermal(trx) {
    if (!trx) return;
    var payload = {
      invoiceNo: trx.invoiceNo,
      createdAt: trx.date,
      orderId: trx.invoiceNo,
      buyerName: trx.buyerName,
      buyerAddress: trx.destination,
      buyerCity: '',
      statusText: 'LUNAS (MITRA B2B)',
      resi: trx.resi || '-',
      items: [{
        name: trx.variety,
        packLabel: '10 Kg/Peti',
        qty: trx.crates,
        unitPrice: trx.unitPrice
      }],
      totalKg: trx.kg,
      subtotalProducts: trx.grossTotal,
      wholesaleDisc: 0,
      shippingCost: 0,
      serviceFee: 0,
      grandTotal: trx.grossTotal
    };

    showToast('Mengirim struk <strong>' + escapeHtmlSafe(trx.invoiceNo) + '</strong> ke Printer Thermal 58mm...');

    var markPrintedIfNeeded = function () {
      if (trx && trx.dbId) {
        fetch(API_BASE + '/print-queue/mark-printed', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pesanan_id: trx.dbId })
        }).catch(function () {});
      }
    };

    if (window.UGMThermalPrinter && window.UGMThermalPrinter.getStatus().connected) {
      window.UGMThermalPrinter.printReceipt(payload)
        .then(function (res) {
          markPrintedIfNeeded();
          showToast('Struk <strong>' + escapeHtmlSafe(trx.invoiceNo) + '</strong> berhasil dicetak ke ' + escapeHtmlSafe(res.printer || 'Printer Thermal') + '!');
        })
        .catch(function (err) {
          showToast((err && err.message) || 'Gagal mencetak langsung, membuka modal invoice...');
          openMitraInvoiceModal(trx);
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
          markPrintedIfNeeded();
          showToast('Struk <strong>' + escapeHtmlSafe(trx.invoiceNo) + '</strong> berhasil dicetak ke ' + (res.printer || 'POS58 Printer') + '!');
        } else {
          showToast('Membuka dialog cetak struk...');
          openMitraInvoiceModal(trx);
        }
      })
      .catch(function () {
        openMitraInvoiceModal(trx);
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btnRef = document.getElementById('btnRefreshPrintQueue');
    if (btnRef) btnRef.addEventListener('click', loadMitraPrintQueue);

    var mTrackSel = document.getElementById('mitraTrackOrderSelect');
    if (mTrackSel) {
      mTrackSel.addEventListener('change', function () {
        renderMitraPackageJourney(mTrackSel.value);
      });
    }

    document.addEventListener('click', function (e) {
      var invBtn = e.target.closest('button[data-mitra-invoice-idx]');
      if (invBtn) {
        var idx1 = parseInt(invBtn.getAttribute('data-mitra-invoice-idx'), 10);
        openMitraInvoiceModal(combinedMitraTransactions[idx1]);
        return;
      }
      var pBtn = e.target.closest('button[data-print-queue-idx]');
      if (pBtn) {
        var idx2 = parseInt(pBtn.getAttribute('data-print-queue-idx'), 10);
        printMitraTransactionToThermal(combinedMitraTransactions[idx2]);
        return;
      }
      var tBtn = e.target.closest('button[data-mitra-track-idx]');
      if (tBtn) {
        var idx3 = parseInt(tBtn.getAttribute('data-mitra-track-idx'), 10);
        var trxItem = combinedMitraTransactions[idx3];
        if (trxItem) jumpToMitraPackageJourney(trxItem.invoiceNo);
      }
    });

    initEvents();
    renderAll();
    loadMitraProductsForDropdown();
    loadMitraProfileFromDatabase();
    loadMitraStokFromDatabase();
    syncMitraOrdersFromDatabase();
    checkMitraPrinterBridge();
    loadMitraPrintQueue();
  });
})();
