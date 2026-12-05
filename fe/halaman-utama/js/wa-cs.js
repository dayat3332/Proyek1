/* ========================================
   Widget Chat CS WhatsApp (Bot WA-AKG)
   - Ambil nomor CS dari API PHP: GET /api/wa/config (dari WA_CS_NUMBER di .env)
   - Samakan semua link wa.me di halaman ke nomor bot tersebut
   - Tampilkan tombol chat melayang + topik cepat
   Dipakai di semua halaman-utama: <script src="../js/wa-cs.js"></script>
   ======================================== */
(function () {
  'use strict';

  var API_BASE = API + '/api';

  // Diisi dari API. Jika API gagal, nomorCs tetap null → link wa.me lama tidak diubah
  var nomorCs = null;

  var TOPIK = [
    { label: '[/nota] Minta AI Kirim Nota Pembelian Otomatis', teks: '/nota' },
    { label: '[/resi] Minta AI Kirim Nomor Resi Biteship Otomatis', teks: '/resi' },
    { label: '[/harga] Cek Stok & Harga Mangga (User vs Reseller)', teks: '/harga' },
    { label: '[/admin] Ngobrol Langsung dengan Admin CS', teks: '/admin' }
  ];

  function buatUrl(teks) {
    return 'https://wa.me/' + nomorCs + (teks ? '?text=' + encodeURIComponent(teks) : '');
  }

  // Ganti nomor di link wa.me lama (yang masih hardcode) ke nomor bot CS
  function samakanLink(a) {
    if (!nomorCs || !a || !a.href || a.href.indexOf('wa.me/') === -1) return;
    a.href = a.href.replace(/wa\.me\/\d+/, 'wa.me/' + nomorCs);
  }

  function samakanSemuaLink() {
    var links = document.querySelectorAll('a[href*="wa.me/"]');
    for (var i = 0; i < links.length; i++) samakanLink(links[i]);
  }

  var IKON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.81-1.32l-.34-.2-3.58.94.96-3.49-.23-.36a9.41 9.41 0 0 1-1.44-5.02c0-5.21 4.24-9.45 9.46-9.45 2.52 0 4.9.99 6.68 2.77a9.4 9.4 0 0 1 2.77 6.69c0 5.21-4.25 9.44-9.46 9.44zm8.05-17.5A11.32 11.32 0 0 0 12.04.67C5.77.67.66 5.77.66 12.05c0 2 .52 3.96 1.52 5.69L.57 23.33l5.72-1.5a11.36 11.36 0 0 0 5.75 1.47h.01c6.27 0 11.38-5.11 11.38-11.38 0-3.04-1.18-5.9-3.33-8.05z"/></svg>';

  function buatWidget() {
    if (document.querySelector('.wa-cs')) return;

    var topikHtml = '';
    for (var i = 0; i < TOPIK.length; i++) {
      topikHtml += '<a class="wa-cs-topic" target="_blank" rel="noopener" href="' + buatUrl(TOPIK[i].teks) + '">' + TOPIK[i].label + '</a>';
    }

    var wrap = document.createElement('div');
    wrap.className = 'wa-cs';
    wrap.innerHTML =
      '<div class="wa-cs-panel" role="dialog" aria-label="Chat CS WhatsApp">' +
        '<div class="wa-cs-head">' +
          '<div class="wa-cs-avatar">AI</div>' +
          '<div><strong>AI Bot CS Gajah Madu</strong><small>AI Otomatis 24 Jam • Ketik /admin untuk CS</small></div>' +
          '<button type="button" class="wa-cs-close" aria-label="Tutup">&times;</button>' +
        '</div>' +
        '<div class="wa-cs-body">' +
          '<div class="wa-cs-bubble">Halo! Saya AI Bot Otomatis UGM Gajah Madu. Awal chat akan dilayani oleh AI. Ketik <b>/nota</b> untuk kirim nota otomatis, <b>/resi</b> untuk kirim resi otomatis, atau <b>/admin</b> untuk ngobrol langsung dengan Admin.</div>' +
          '<div class="wa-cs-topics">' + topikHtml + '</div>' +
        '</div>' +
        '<div class="wa-cs-foot">+' + nomorCs + ' • WhatsApp</div>' +
      '</div>' +
      '<button type="button" class="wa-cs-toggle" aria-label="Chat CS via WhatsApp">' + IKON_WA + '<span>Chat CS</span></button>';

    document.body.appendChild(wrap);

    wrap.querySelector('.wa-cs-toggle').addEventListener('click', function () {
      wrap.classList.toggle('is-open');
    });
    wrap.querySelector('.wa-cs-close').addEventListener('click', function () {
      wrap.classList.remove('is-open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') wrap.classList.remove('is-open');
    });
  }

  // Link wa.me yang dibuat dinamis (mis. di ecommerce.js) ikut disamakan saat diklik
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="wa.me/"]') : null;
    if (a) samakanLink(a);
  }, true);

  function sinkronProfilNavbarGlobal() {
    var navActions = document.querySelector('.navbar-actions');
    var navCta = document.querySelector('.navbar-actions .navbar-cta');
    var navMobile = document.querySelector('.navbar-mobile');
    if ((!navActions || !navCta) && !navMobile) return;

    function renderMobileProfile(prof, fullName, dashUrl, dashLabel) {
      if (!navMobile || document.getElementById('navMobileProfileBox')) return;

      navMobile.querySelectorAll('.navbar-cta, .navbar-cta-daftar, .navbar-btn-register').forEach(function (el) {
        el.style.display = 'none';
      });

      var safeName = String(fullName || 'Profil').replace(/[&<>"']/g, '');
      var safeEmail = (prof && prof.email) ? String(prof.email).replace(/[&<>"']/g, '') : '';

      var mobileBox = document.createElement('div');
      mobileBox.id = 'navMobileProfileBox';
      mobileBox.style.cssText = 'margin-top:0.75rem; padding-top:0.75rem; border-top:1px solid #e2e8f0; display:flex; flex-direction:column; gap:0.5rem;';
      mobileBox.innerHTML =
        '<div style="padding:0.5rem 0.65rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:0.6rem;">' +
          '<div style="font-size:0.84rem; font-weight:800; color:#0f172a; line-height:1.3;">' + safeName + '</div>' +
          (safeEmail ? '<div style="font-size:0.74rem; color:#64748b; word-break:break-all;">' + safeEmail + '</div>' : '') +
        '</div>' +
        '<div style="display:flex; gap:0.5rem; flex-wrap:wrap;">' +
          '<a href="' + dashUrl + '" class="btn btn-primary" style="flex:1 1 auto; min-width:140px; height:2.5rem; justify-content:center; text-decoration:none; gap:0.4rem;">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>' +
            '<span>' + dashLabel + '</span>' +
          '</a>' +
          '<button type="button" id="btnNavMobileLogout" style="flex:0 0 auto; height:2.5rem; padding:0 0.95rem; display:inline-flex; align-items:center; justify-content:center; gap:0.4rem; border-radius:0.5rem; border:1.5px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:0.85rem; font-weight:700; cursor:pointer; font-family:inherit;">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>' +
            '<span>Keluar</span>' +
          '</button>' +
        '</div>';

      navMobile.appendChild(mobileBox);

      var mobileLogoutBtn = mobileBox.querySelector('#btnNavMobileLogout');
      if (mobileLogoutBtn) {
        mobileLogoutBtn.addEventListener('click', function (e) {
          e.preventDefault();
          localStorage.removeItem('ugm_logged_user');
          localStorage.removeItem('ugm_logged_profile');
          localStorage.removeItem('ugm_registered_user');
          fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(function () {});
          window.location.reload();
        });
      }
    }

    fetch(API_BASE + '/auth/me', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.loggedIn && d.user) {
          localStorage.setItem('ugm_logged_user', d.user.email || d.user.nama || 'user');
          localStorage.setItem('ugm_logged_profile', JSON.stringify(d.user));
        }
      })
      .catch(function () {})
      .finally(function () {
        var logged = localStorage.getItem('ugm_logged_user') || localStorage.getItem('ugm_logged_profile');
        if (!logged) return;
        var prof = null;
        try { prof = JSON.parse(localStorage.getItem('ugm_logged_profile') || '{}'); } catch (e) {}
        var role = (prof && prof.role) ? String(prof.role).toLowerCase() : 'user';
        var fullName = (prof && (prof.nama || prof.name)) ? (prof.nama || prof.name) : 'Profil';
        var firstName = String(fullName).split(' ')[0];
        var dashUrl = role === 'mitra' ? '../../dashboard-mitra/index.html' : (role === 'admin' ? '../../dashboard-admin/index.html' : '../../dashboard-user/index.html');
        var dashLabel = role === 'mitra' ? 'Dashboard Mitra' : (role === 'admin' ? 'Dashboard Admin' : 'Dashboard User');

        document.querySelectorAll('.navbar-cta-daftar, .navbar-btn-register').forEach(function (el) {
          el.style.display = 'none';
        });

        renderMobileProfile(prof, fullName, dashUrl, dashLabel);

        if (!navActions || !navCta || document.getElementById('navProfileDropdownMenu')) return;

        navActions.style.position = 'relative';
        navCta.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
          ' <span style="margin:0 0.25rem;">' + firstName.replace(/[&<>"']/g, '') + '</span>' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="m6 9 6 6 6-6"/></svg>';
        navCta.href = '#profil';

        var dropMenu = document.createElement('div');
        dropMenu.id = 'navProfileDropdownMenu';
        dropMenu.style.cssText = 'display:none; position:absolute; top:calc(100% + 8px); right:0; min-width:210px; background:#ffffff; border:1px solid #e2e8f0; border-radius:0.75rem; box-shadow:0 12px 28px rgba(15,23,42,0.12); padding:0.45rem; z-index:9999;';
        dropMenu.innerHTML =
          '<div style="padding:0.5rem 0.7rem; border-bottom:1px solid #f1f5f9; margin-bottom:0.3rem;">' +
            '<div style="font-size:0.82rem; font-weight:800; color:#0f172a;">' + fullName.replace(/[&<>"']/g, '') + '</div>' +
            '<div style="font-size:0.72rem; color:#64748b;">' + ((prof && prof.email) ? String(prof.email).replace(/[&<>"']/g, '') : '') + '</div>' +
          '</div>' +
          '<a href="' + dashUrl + '" style="display:flex; align-items:center; gap:0.5rem; padding:0.55rem 0.7rem; border-radius:0.5rem; font-size:0.82rem; font-weight:700; color:#1e293b; text-decoration:none;" onmouseover="this.style.background=\'#f0fdf4\'" onmouseout="this.style.background=\'transparent\'">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>' +
            '<span>Ke ' + dashLabel + '</span>' +
          '</a>' +
          '<button type="button" id="btnNavDropdownLogout" style="width:100%; display:flex; align-items:center; gap:0.5rem; padding:0.55rem 0.7rem; border:none; background:transparent; border-radius:0.5rem; font-size:0.82rem; font-weight:700; color:#dc2626; cursor:pointer; text-align:left;" onmouseover="this.style.background=\'#fef2f2\'" onmouseout="this.style.background=\'transparent\'">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>' +
            '<span>Keluar</span>' +
          '</button>';
        navActions.appendChild(dropMenu);

        navCta.onclick = function (e) {
          e.preventDefault();
          e.stopPropagation();
          dropMenu.style.display = dropMenu.style.display === 'block' ? 'none' : 'block';
        };

        var logoutBtn = dropMenu.querySelector('#btnNavDropdownLogout');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', function (e) {
            e.preventDefault();
            localStorage.removeItem('ugm_logged_user');
            localStorage.removeItem('ugm_logged_profile');
            localStorage.removeItem('ugm_registered_user');
            fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(function () {});
            window.location.reload();
          });
        }

        document.addEventListener('click', function (ev) {
          if (dropMenu.style.display === 'block' && !navActions.contains(ev.target)) {
            dropMenu.style.display = 'none';
          }
        });
      });
  }

  function mulai() {
    sinkronProfilNavbarGlobal();
    fetch(API_BASE + '/wa/config', { credentials: 'include' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data || !data.aktif || !data.cs_number) return;
        nomorCs = String(data.cs_number).replace(/\D/g, '');
        window.WA_CS_NUMBER = nomorCs; // dipakai ecommerce.js & hubungi-kami/js/main.js
        samakanSemuaLink();
      })
      .catch(function () { /* API mati → link wa.me lama tetap jalan */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulai);
  } else {
    mulai();
  }
})();
