/**
 * ecommerce.js — Sistem E-Commerce Katalog Mangga, Detail "Pesan Sekarang",
 * Fitur Keranjang Belanja (Shopping Cart), Booking WhatsApp, & Halaman Transaksi
 * UGM Gajah Madu Indonesia
 */

(function () {
  'use strict';

  // Nomor cadangan; nomor bot CS asli diambil wa-cs.js dari .env (window.WA_CS_NUMBER)
  var WA_NUMBER = '6281234567890';
  var CART_STORAGE_KEY = 'ugm_ecom_cart_v1';
  var DIRECT_CHECKOUT_KEY = 'ugm_ecom_direct_item_v1';
  var CHECKOUT_MODE_KEY = 'ugm_ecom_checkout_mode_v1';

  var API_BASE = API + '/api';

  function isUserLoggedIn() {
    var logged = localStorage.getItem('ugm_logged_user') || localStorage.getItem('ugm_logged_profile') || localStorage.getItem('ugm_registered_user');
    return !!(logged && String(logged).trim() !== '');
  }

  function getLoggedProfile() {
    try {
      var raw = localStorage.getItem('ugm_logged_profile') || localStorage.getItem('ugm_registered_user');
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var email = localStorage.getItem('ugm_logged_user') || '';
    return email ? { nama: email.split('@')[0], email: email, no_wa: '', kota: '' } : null;
  }

  var SVG_ICONS = {
    user: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    building: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/></svg>',
    history: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/></svg>',
    eye: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:0.35rem;flex-shrink:0;"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    alert: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;flex-shrink:0;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    lock: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    tag: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>',
    star: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" style="vertical-align:-2px;flex-shrink:0;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>',
    receipt: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/></svg>',
    box: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
    clock: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    printer: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>',
    truck: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0;"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>'
  };

  function redirectToLogin() {
    var returnUrl = window.location.pathname + window.location.search;
    window.location.href = '../auth/login.html?return_to=' + encodeURIComponent(returnUrl);
  }

  function showUnregisteredWarningModal() {
    showToast('Akun belum terdaftar. Segera daftar akun terlebih dahulu untuk memesan dan booking.');
    var modal = document.getElementById('ecomUnregisteredModal');
    var returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ecomUnregisteredModal';
      modal.style.cssText = 'display:flex; position:fixed; inset:0; z-index:10000; background:rgba(15,23,42,0.65); backdrop-filter:blur(3px); align-items:center; justify-content:center; padding:1rem;';
      modal.innerHTML =
        '<div style="background:#fff; width:100%; max-width:460px; border-radius:1rem; box-shadow:0 25px 50px -12px rgba(0,0,0,0.25); overflow:hidden; border:1.5px solid #fde68a;">' +
          '<div style="padding:1.15rem 1.35rem; background:#fffbeb; border-bottom:1px solid #fde68a; display:flex; align-items:center; gap:0.7rem;">' +
            '<div style="width:38px; height:38px; border-radius:0.65rem; background:#fef3c7; color:#d97706; display:flex; align-items:center; justify-content:center; flex-shrink:0;">' +
              SVG_ICONS.alert +
            '</div>' +
            '<div style="flex:1;">' +
              '<h3 style="margin:0; font-size:0.98rem; font-weight:800; color:#92400e;">Peringatan: Akun Belum Terdaftar</h3>' +
              '<p style="margin:0.1rem 0 0; font-size:0.75rem; color:#b45309;">Akses Pesan Sekarang, Beli &amp; Booking Terkunci</p>' +
            '</div>' +
            '<button type="button" id="closeUnregisteredModalBtn" style="background:transparent; border:none; color:#92400e; width:30px; height:30px; border-radius:50%; cursor:pointer; font-size:1.1rem; font-weight:700;">&times;</button>' +
          '</div>' +
          '<div style="padding:1.25rem 1.35rem;">' +
            '<p style="margin:0 0 1.1rem; font-size:0.86rem; color:#334155; line-height:1.55;">' +
              'Akun Anda <strong>belum terdaftar</strong> atau belum masuk. Segera daftar akun terlebih dahulu agar Anda dapat menggunakan fitur <strong>Pesan Sekarang</strong>, <strong>Beli</strong>, dan <strong>Booking</strong> pasokan mangga.' +
            '</p>' +
            '<div style="display:flex; flex-direction:column; gap:0.55rem;">' +
              '<a href="../auth/register.html" class="btn btn-primary btn-block" style="height:2.7rem; font-weight:700; display:inline-flex; align-items:center; justify-content:center; gap:0.45rem;">' +
                SVG_ICONS.user + ' <span>Daftar Akun Sekarang</span>' +
              '</a>' +
              '<a href="../auth/login.html?return_to=' + returnUrl + '" class="btn btn-outline btn-block" style="height:2.6rem; font-weight:700; display:inline-flex; align-items:center; justify-content:center; gap:0.45rem;">' +
                SVG_ICONS.lock + ' <span>Sudah Punya Akun? Masuk</span>' +
              '</a>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);
      var closeBtn = document.getElementById('closeUnregisteredModalBtn');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () { modal.style.display = 'none'; });
      }
      modal.addEventListener('click', function (e) {
        if (e.target === modal) modal.style.display = 'none';
      });
    } else {
      modal.style.display = 'flex';
    }
  }

  function applyGuestCatalogGuards() {
    var loggedIn = isUserLoggedIn();
    var role = getUserRole();

    // Update tombol Masuk / Profil di Navbar:
    // Jika sudah login (user/mitra/admin), sembunyikan CTA "Daftar" dan hanya tampilkan tombol Profil
    // yang ketika diklik memunculkan dropdown opsi "Ke Halaman Dashboard" atau "Keluar".
    var oldHistBtn = document.getElementById('openOrderHistoryBtn');
    if (oldHistBtn && oldHistBtn.parentNode) {
      oldHistBtn.parentNode.removeChild(oldHistBtn);
    }

    document.querySelectorAll('.navbar-cta-daftar, .navbar-btn-register').forEach(function (regBtn) {
      regBtn.style.display = loggedIn ? 'none' : '';
    });

    var navActions = document.querySelector('.navbar-actions');
    var navCta = document.querySelector('.navbar-actions .navbar-cta');
    var navMobile = document.querySelector('.navbar-mobile');

    if (navMobile) {
      var oldMobileBox = document.getElementById('navMobileProfileBox');
      if (oldMobileBox && oldMobileBox.parentNode) oldMobileBox.parentNode.removeChild(oldMobileBox);

      if (loggedIn) {
        var mProf = getLoggedProfile();
        var mFullName = (mProf && (mProf.nama || mProf.name)) ? (mProf.nama || mProf.name) : 'Profil';
        var mEmail = (mProf && mProf.email) ? mProf.email : '';
        var mDashUrl = role === 'mitra'
          ? '../../dashboard-mitra/index.html'
          : (role === 'admin' ? '../../dashboard-admin/index.html' : '../../dashboard-user/index.html');
        var mDashLabel = role === 'mitra' ? 'Dashboard Mitra' : (role === 'admin' ? 'Dashboard Admin' : 'Dashboard User');

        navMobile.querySelectorAll('.navbar-cta, .navbar-cta-daftar, .navbar-btn-register').forEach(function (el) {
          el.style.display = 'none';
        });

        var mobileBox = document.createElement('div');
        mobileBox.id = 'navMobileProfileBox';
        mobileBox.style.cssText = 'margin-top:0.75rem; padding-top:0.75rem; border-top:1px solid #e2e8f0; display:flex; flex-direction:column; gap:0.5rem;';
        mobileBox.innerHTML =
          '<div style="padding:0.5rem 0.65rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:0.6rem;">' +
            '<div style="font-size:0.84rem; font-weight:800; color:#0f172a; line-height:1.3;">' + escapeHtmlSafe(mFullName) + '</div>' +
            (mEmail ? '<div style="font-size:0.74rem; color:#64748b; word-break:break-all;">' + escapeHtmlSafe(mEmail) + '</div>' : '') +
          '</div>' +
          '<div style="display:flex; gap:0.5rem; flex-wrap:wrap;">' +
            '<a href="' + mDashUrl + '" class="btn btn-primary" style="flex:1 1 auto; min-width:140px; height:2.5rem; justify-content:center; text-decoration:none; gap:0.4rem;">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>' +
              '<span>' + mDashLabel + '</span>' +
            '</a>' +
            '<button type="button" id="btnNavMobileLogout" style="flex:0 0 auto; height:2.5rem; padding:0 0.95rem; display:inline-flex; align-items:center; justify-content:center; gap:0.4rem; border-radius:0.5rem; border:1.5px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:0.85rem; font-weight:700; cursor:pointer; font-family:inherit;">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>' +
              '<span>Keluar</span>' +
            '</button>' +
          '</div>';
        navMobile.appendChild(mobileBox);

        var mLogoutBtn = mobileBox.querySelector('#btnNavMobileLogout');
        if (mLogoutBtn) {
          mLogoutBtn.addEventListener('click', function (e) {
            e.preventDefault();
            localStorage.removeItem('ugm_logged_user');
            localStorage.removeItem('ugm_logged_profile');
            localStorage.removeItem('ugm_registered_user');
            fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(function () {});
            window.location.reload();
          });
        }
      } else {
        navMobile.querySelectorAll('.navbar-cta').forEach(function (el) {
          el.style.display = '';
          el.textContent = 'Masuk';
          el.href = '../auth/login.html?return_to=' + encodeURIComponent(window.location.pathname + window.location.search);
        });
      }
    }

    if (navCta && navActions) {
      var oldDrop = document.getElementById('navProfileDropdownMenu');
      if (oldDrop && oldDrop.parentNode) oldDrop.parentNode.removeChild(oldDrop);

      if (loggedIn) {
        var prof = getLoggedProfile();
        var displayName = ((prof && (prof.nama || prof.name)) ? (prof.nama || prof.name) : 'Profil').split(' ')[0];
        var dashUrl = role === 'mitra'
          ? '../../dashboard-mitra/index.html'
          : (role === 'admin' ? '../../dashboard-admin/index.html' : '../../dashboard-user/index.html');
        var dashLabel = role === 'mitra' ? 'Dashboard Mitra' : (role === 'admin' ? 'Dashboard Admin' : 'Dashboard User');

        navActions.style.position = 'relative';
        navCta.innerHTML =
          SVG_ICONS.user +
          ' <span style="margin:0 0.25rem;">' + escapeHtmlSafe(displayName) + '</span>' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="m6 9 6 6 6-6"/></svg>';
        navCta.href = '#profil';

        var dropMenu = document.createElement('div');
        dropMenu.id = 'navProfileDropdownMenu';
        dropMenu.style.cssText = 'display:none; position:absolute; top:calc(100% + 8px); right:0; min-width:210px; background:#ffffff; border:1px solid #e2e8f0; border-radius:0.75rem; box-shadow:0 12px 28px rgba(15,23,42,0.12); padding:0.45rem; z-index:9999;';
        dropMenu.innerHTML =
          '<div style="padding:0.5rem 0.7rem; border-bottom:1px solid #f1f5f9; margin-bottom:0.3rem;">' +
            '<div style="font-size:0.82rem; font-weight:800; color:#0f172a;">' + escapeHtmlSafe((prof && (prof.nama || prof.name)) || displayName) + '</div>' +
            '<div style="font-size:0.72rem; color:#64748b;">' + escapeHtmlSafe((prof && prof.email) || '') + '</div>' +
          '</div>' +
          '<a href="' + dashUrl + '" style="display:flex; align-items:center; gap:0.5rem; padding:0.55rem 0.7rem; border-radius:0.5rem; font-size:0.82rem; font-weight:700; color:#1e293b; text-decoration:none; transition:background 0.15s;" onmouseover="this.style.background=\'#f0fdf4\'" onmouseout="this.style.background=\'transparent\'">' +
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
      } else {
        navCta.textContent = 'Masuk';
        navCta.href = '../auth/login.html?return_to=' + encodeURIComponent(window.location.pathname + window.location.search);
        navCta.onclick = null;
      }
    }

    // Jika BELUM LOGIN: tombol tambah keranjang disembunyikan & tombol "Pesan Sekarang" diganti "Lihat Produk"
    document.querySelectorAll('[data-add-cart], [data-rel-cart]').forEach(function (btn) {
      btn.style.display = loggedIn ? '' : 'none';
    });
    document.querySelectorAll('.catalog-card-actions .btn-booking').forEach(function (a) {
      if (loggedIn) {
        a.textContent = 'Pesan Sekarang';
      } else {
        a.innerHTML = SVG_ICONS.eye + '<span>Lihat Produk</span>';
      }
    });

    // Render harga sesuai role pada kartu katalog (tanpa teks perbandingan panjang di card)
    renderCatalogPriceDifferentiation();
  }

  // =========================================================================
  // 1. MASTER DATA PRODUK KATALOG MANGGA (100% LIVE DARI DATABASE MYSQL)
  // =========================================================================
  var PRODUCTS_DB = {};
  var PRODUCTS_LIST = [];

  function loadProductsFromDatabase() {
    return fetch(API_BASE + '/produk', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var rows = (data && Array.isArray(data.varieties)) ? data.varieties : [];
        PRODUCTS_DB = {};
        PRODUCTS_LIST = [];
        var totalStokKg = 0;

        rows.forEach(function (v) {
          var berat = Math.max(1, Number(v.berat_per_peti || 10));
          var stokKg = Math.max(0, Number(v.stok_kg || 0));
          totalStokKg += stokKg;
          var eceranPerKg = Number(v.harga_eceran || 0);
          var grosirPerKg = Number(v.harga_grosir || 0);
          var petiPrice = Number(v.pricePerCrate || 0);
          var retailCrate = eceranPerKg > 0 ? Math.round(eceranPerKg * berat) : petiPrice;
          var resellerCrate = petiPrice > 0 ? petiPrice : Math.round(grosirPerKg * berat);
          var slug = v.slug || ('produk-' + v.id_produk);
          var rawImg = (v.gambar && String(v.gambar).trim() !== '') ? String(v.gambar).trim() : '../gallery/logo-gajah-madu.png';
          var imgSrc = rawImg;
          if (rawImg.indexOf('/halaman-utama/gallery/') === 0) {
            imgSrc = '../gallery/' + rawImg.slice('/halaman-utama/gallery/'.length);
          } else if (rawImg.indexOf('/storage/uploads/') === 0) {
            imgSrc = API + rawImg;
          }
          var gradeLabel = v.grade || 'Grade A';
          var catLower = String(v.kategori || 'premium').toLowerCase();
          var filterCat = gradeLabel.indexOf('B') !== -1 ? 'grade-b tradisional' : 'grade-a supermarket industri';
          if (catLower === 'ekonomis') filterCat = 'grade-b tradisional';

          var prodObj = {
            id: slug,
            produk_id: Number(v.id_produk),
            name: v.name || 'Produk Mangga',
            grade: gradeLabel,
            shortGrade: gradeLabel,
            categoryAttr: filterCat + ' ' + catLower,
            price: retailCrate,
            retailPrice: retailCrate,
            resellerPrice: resellerCrate,
            strikePrice: Math.round(retailCrate * 1.1),
            unit: 'Peti (' + berat + ' kg)',
            kgPerUnit: berat,
            minOrder: 1,
            stock: Math.floor(stokKg / berat),
            stok_kg: stokKg,
            sold: Number(v.cratesSold || 0),
            rating: v.rata_rating ? Number(v.rata_rating).toFixed(1) : '5.0',
            reviews: Number(v.jumlah_ulasan || 0),
            origin: v.origin || 'Sentra Kebun Binaan UGM',
            brix: v.brix || '16° – 18° Brix',
            caliber: 'Standar Sortir ' + gradeLabel,
            harvestBatch: 'Panen Segar Harian (FIFO)',
            shelfLife: '7 – 10 Hari (Suhu Ruang) / 21 Hari (Cold-Chain 12°C)',
            images: [imgSrc],
            description: v.deskripsi || ((v.name || 'Mangga') + ' kualitas ' + gradeLabel + ' langsung dari sentra kebun ' + (v.origin || 'binaan UGM') + '.')
          };

          PRODUCTS_DB[slug] = prodObj;
          PRODUCTS_DB['produk-' + v.id_produk] = prodObj;
          PRODUCTS_DB[String(v.id_produk)] = prodObj;
          PRODUCTS_LIST.push(prodObj);
        });

        var tickerEl = document.getElementById('catalogLiveStockTicker');
        if (tickerEl) {
          var tons = (totalStokKg / 1000).toFixed(2).replace('.', ',');
          tickerEl.textContent = totalStokKg > 0
            ? (tons + ' Ton (' + totalStokKg.toLocaleString('id-ID') + ' Kg) Siap Kirim')
            : 'Stok Produk Sedang Diperbarui';
        }

        renderLiveCatalogGrid();
      })
      .catch(function () {
        renderLiveCatalogGrid();
      });
  }

  function renderLiveCatalogGrid() {
    var grid = document.getElementById('productsGrid');
    if (!grid) return;

    // Hapus kartu lama sebelum render ulang
    grid.querySelectorAll('.catalog-card').forEach(function (c) { c.remove(); });
    var emptyBox = document.getElementById('catalogEmpty');
    var emptyTitle = document.getElementById('catalogEmptyTitle');
    var emptyDesc = document.getElementById('catalogEmptyDesc');

    if (!PRODUCTS_LIST.length) {
      if (emptyTitle) emptyTitle.textContent = 'Belum Ada Produk di Katalog';
      if (emptyDesc) emptyDesc.textContent = 'Admin belum menambahkan produk mangga ke database. Silakan tambahkan produk melalui Dashboard Admin.';
      if (emptyBox) emptyBox.style.display = 'block';
      return;
    }

    if (emptyBox) emptyBox.style.display = 'none';
    if (emptyTitle) emptyTitle.textContent = 'Varian Mangga Tidak Ditemukan';
    if (emptyDesc) emptyDesc.textContent = 'Coba gunakan kata kunci pencarian lain atau pilih opsi "Semua Pasokan".';

    var frag = document.createDocumentFragment();
    PRODUCTS_LIST.forEach(function (prod) {
      var effectivePrice = getEffectiveCratePrice(prod);
      var card = document.createElement('div');
      card.className = 'catalog-card animate-up is-visible';
      card.setAttribute('data-category', prod.categoryAttr || 'grade-a supermarket');
      card.setAttribute('data-product-id', prod.id);
      card.innerHTML =
        '<div class="catalog-img-wrap">' +
          '<span class="catalog-grade-badge">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> ' +
            escapeHtmlSafe(prod.shortGrade) +
          '</span>' +
          '<img src="' + escapeHtmlSafe(prod.images[0]) + '" alt="' + escapeHtmlSafe(prod.name) + '" />' +
        '</div>' +
        '<div class="catalog-card-body">' +
          '<h3 class="catalog-product-title">' + escapeHtmlSafe(prod.name) + '</h3>' +
          '<div class="catalog-price-row">' +
            '<span class="catalog-price">' + formatRupiah(effectivePrice) + '</span>' +
            '<span class="catalog-unit">/ ' + escapeHtmlSafe(prod.unit) + '</span>' +
          '</div>' +
          '<p class="catalog-min-order">Asal: ' + escapeHtmlSafe(prod.origin) + ' • Stok: ' + prod.stok_kg.toLocaleString('id-ID') + ' Kg</p>' +
          '<div class="catalog-card-actions">' +
            '<button type="button" class="btn-add-cart-icon" data-add-cart="' + escapeHtmlSafe(prod.id) + '" title="Tambah ke Keranjang" aria-label="Tambah ke Keranjang">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="9" y1="9" x2="15" y2="9"/></svg>' +
            '</button>' +
            '<a href="pesan-sekarang.html?id=' + encodeURIComponent(prod.id) + '" class="btn btn-primary btn-block btn-booking">Pesan Sekarang</a>' +
          '</div>' +
        '</div>';
      frag.appendChild(card);
    });

    if (emptyBox) {
      grid.insertBefore(frag, emptyBox);
    } else {
      grid.appendChild(frag);
    }
  }

  // Packaging Variants
  var PACKAGING_VARIANTS = [
    { id: 'peti-10kg', label: 'Peti Kayu Kokoh (10 Kg)', kg: 10, priceMultiplier: 1.0 },
    { id: 'box-10kg', label: 'Master Box Karton Ekspor (10 Kg)', kg: 10, priceMultiplier: 1.0 },
    { id: 'box-5kg', label: 'Box Retail Kecil (5 Kg)', kg: 5, priceMultiplier: 0.52 }
  ];

  var PICKUP_MITRA_OPTION = {
    id: 'pickup|mitra',
    company: 'pickup',
    type: 'mitra',
    name: 'Ambil di Lokasi Mitra (Desa Krasak, Jatibarang)',
    badge: 'Gratis Ongkir • COD',
    eta: 'Siap Ambil Hari Ini (07.00 – 17.00 WIB) • Tanpa Resi',
    exactPrice: 0,
    ratePer10Kg: 0
  };

  // Expedition Options for Checkout
  var EXPEDITIONS = [
    {
      id: 'reefer-ugm',
      company: 'ugm',
      type: 'reefer',
      name: 'UGM Cold-Chain Reefer Truck (10°C–13°C)',
      badge: 'Rekomendasi Segar',
      eta: 'Estimasi Tiba 1 Hari Kerja (Jawa & Jabodetabek)',
      ratePer10Kg: 35000
    },
    PICKUP_MITRA_OPTION,
    {
      id: 'kalog-express',
      company: 'kalog',
      type: 'express',
      name: 'KALOG Express (Kereta Api Logistik Berpendingin)',
      badge: 'Cepat & Stabil',
      eta: 'Estimasi Tiba 1 – 2 Hari Kerja',
      ratePer10Kg: 28000
    },
    {
      id: 'jne-jtr',
      company: 'jne',
      type: 'jtr',
      name: 'JNE Trucking (JTR Kargo)',
      badge: 'Ekonomis',
      eta: 'Estimasi Tiba 2 – 3 Hari Kerja',
      ratePer10Kg: 22000
    },
    {
      id: 'indah-cargo',
      company: 'indah',
      type: 'cargo',
      name: 'Indah Logistik / Pahala Express Kargo',
      badge: 'Antar Kota',
      eta: 'Estimasi Tiba 2 – 4 Hari Kerja',
      ratePer10Kg: 20000
    }
  ];

  // Payment Methods for Checkout (6 Metode)
  var PAYMENT_METHODS = [
    {
      id: 'qris',
      name: 'QRIS Instan (GoPay, OVO, DANA, ShopeePay, M-Banking)',
      badge: 'Otomatis',
      desc: 'Scan kode QRIS resmi UGM Gajah Madu, verifikasi instan detik itu juga.'
    },
    {
      id: 'va-bca',
      name: 'BCA Virtual Account',
      badge: 'Populer',
      desc: 'Pembayaran otomatis via BCA Mobile, myBCA, KlikBCA, atau ATM BCA.'
    },
    {
      id: 'va-mandiri',
      name: 'Mandiri Virtual Account (Livin\' by Mandiri)',
      badge: 'Otomatis',
      desc: 'Verifikasi otomatis 24 jam melalui aplikasi Livin\' atau ATM Mandiri.'
    },
    {
      id: 'va-bri',
      name: 'BRI Virtual Account (BRImo)',
      badge: 'Otomatis',
      desc: 'Mendukung pembayaran instan via aplikasi BRImo dan jaringan ATM BRI.'
    },
    {
      id: 'va-bni',
      name: 'BNI Virtual Account (wondr by BNI)',
      badge: 'Otomatis',
      desc: 'Pembayaran praktis melalui wondr by BNI, BNI Mobile Banking, & ATM BNI.'
    },
    {
      id: 'cod-tempo',
      name: 'Bayar Tunai / Cash di Lokasi Mitra (COD)',
      badge: 'User & Mitra',
      desc: 'Bayar tunai langsung saat mengambil mangga di Lokasi Mitra (Desa Krasak, Jatibarang). Uang kembalian dicetak pada nota oleh Admin.'
    }
  ];

  // =========================================================================
  // 2. HELPER FUNCTIONS
  // =========================================================================
  function formatRupiah(num) {
    var n = Math.round(Number(num) || 0);
    return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function getQueryParam(key) {
    var params = new URLSearchParams(window.location.search);
    return params.get(key);
  }

  function getProduct(id) {
    if (id && PRODUCTS_DB[id]) return PRODUCTS_DB[id];
    return PRODUCTS_LIST.length > 0 ? PRODUCTS_LIST[0] : null;
  }

  function getUserRole() {
    var prof = getLoggedProfile();
    if (!prof || !prof.role) return 'user';
    var r = String(prof.role).toLowerCase();
    if (r === 'mitra' || r === 'reseller') return 'mitra';
    if (r === 'admin' || r === 'super_admin') return 'admin';
    return 'user';
  }

  function getEffectiveCratePrice(prod) {
    if (!prod) return 0;
    return getUserRole() === 'mitra'
      ? (prod.resellerPrice || prod.price)
      : (prod.retailPrice || prod.price);
  }

  function escapeHtmlSafe(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Render Harga Reseller (Mitra Grosir) vs User (Pelanggan Umum) pada Kartu Katalog
  // (Tanpa kotak teks perbandingan panjang di dalam card katalog sesuai permintaan)
  function renderCatalogPriceDifferentiation() {
    var role = getUserRole();
    var isMitra = (role === 'mitra');

    // Hapus banner top lama jika ada
    var oldBanner = document.getElementById('priceDiffBannerTop');
    if (oldBanner && oldBanner.parentNode) {
      oldBanner.parentNode.removeChild(oldBanner);
    }

    document.querySelectorAll('.catalog-card').forEach(function (card) {
      var addBtn = card.querySelector('[data-add-cart], [data-rel-cart]');
      var bookLink = card.querySelector('.btn-booking');
      var pid = '';
      if (addBtn) {
        pid = addBtn.getAttribute('data-add-cart') || addBtn.getAttribute('data-rel-cart') || '';
      }
      if (!pid && bookLink && bookLink.getAttribute('href')) {
        var m = bookLink.getAttribute('href').match(/[?&]id=([^&]+)/);
        if (m) pid = decodeURIComponent(m[1]);
      }
      if (!pid || !PRODUCTS_DB[pid]) return;

      var prod = PRODUCTS_DB[pid];
      var activePrice = getEffectiveCratePrice(prod);

      var priceRow = card.querySelector('.catalog-price-row');
      if (priceRow) {
        priceRow.innerHTML =
          '<span class="catalog-price" style="color:' + (isMitra ? '#1d4ed8' : '#15803d') + ';">' + formatRupiah(activePrice) + '</span>' +
          '<span class="catalog-unit">/ ' + prod.unit + '</span>';
      }

      // Pastikan kotak perbandingan harga di card katalog dihapus agar tampilan card tetap bersih
      var existingTierBox = card.querySelector('.catalog-tier-price-box');
      if (existingTierBox && existingTierBox.parentNode) {
        existingTierBox.parentNode.removeChild(existingTierBox);
      }
    });
  }

  // =========================================================================
  // 2B. FITUR RIWAYAT PESANAN & RATING MODAL (TERHUBUNG KE MYSQL)
  // =========================================================================
  function ensureOrderHistoryModal() {
    if (document.getElementById('ecomOrderHistoryModal')) return;
    var modalWrap = document.createElement('div');
    modalWrap.id = 'ecomOrderHistoryModal';
    modalWrap.style.cssText = 'display:none; position:fixed; inset:0; z-index:9999; background:rgba(15,23,42,0.65); backdrop-filter:blur(3px); align-items:center; justify-content:center; padding:1rem;';
    modalWrap.innerHTML =
      '<div style="background:#fff; width:100%; max-width:740px; max-height:88vh; border-radius:1.1rem; box-shadow:0 25px 50px -12px rgba(0,0,0,0.25); display:flex; flex-direction:column; overflow:hidden;">' +
        '<div style="padding:1.1rem 1.35rem; background:#052e16; color:#fff; display:flex; align-items:center; justify-content:space-between;">' +
          '<div style="display:flex; align-items:center; gap:0.65rem;">' +
            '<span style="display:inline-flex; align-items:center; justify-content:center; width:34px; height:34px; border-radius:0.55rem; background:rgba(255,255,255,0.12);">' + SVG_ICONS.history + '</span>' +
            '<div>' +
              '<h3 style="margin:0; font-size:1.02rem; font-weight:800;">Riwayat Pesanan, Pelacakan Resi &amp; Rating Produk</h3>' +
              '<p style="margin:0.15rem 0 0; font-size:0.76rem; color:#a7f3d0;">Data real-time dari transaksi Midtrans, kurir Biteship, serta ulasan bintang 1–5 Anda</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" id="closeOrderHistoryModalBtn" style="background:rgba(255,255,255,0.12); border:none; color:#fff; width:34px; height:34px; border-radius:50%; cursor:pointer; font-size:1.1rem; font-weight:700;">&times;</button>' +
        '</div>' +
        '<div id="ecomOrderHistoryBody" style="padding:1.15rem 1.35rem; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:0.9rem; background:#f8fafc;">' +
          '<p style="text-align:center; color:#64748b; padding:2rem 0;">Memuat riwayat pesanan...</p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modalWrap);

    var closeBtn = document.getElementById('closeOrderHistoryModalBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        modalWrap.style.display = 'none';
      });
    }
    modalWrap.addEventListener('click', function (e) {
      if (e.target === modalWrap) modalWrap.style.display = 'none';
    });
  }

  function openOrderHistoryModal() {
    ensureOrderHistoryModal();
    var modal = document.getElementById('ecomOrderHistoryModal');
    var body = document.getElementById('ecomOrderHistoryBody');
    if (!modal || !body) return;
    modal.style.display = 'flex';
    body.innerHTML = '<p style="text-align:center; color:#64748b; padding:2rem 0;">Memuat riwayat transaksi dari server...</p>';

    var prof = getLoggedProfile();
    var qEmail = (prof && prof.email) ? ('?email=' + encodeURIComponent(prof.email)) : '';

    fetch(API_BASE + '/orders/history' + qEmail, { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        var list = (res && Array.isArray(res.orders)) ? res.orders : [];
        if (!list.length) {
          body.innerHTML =
            '<div style="text-align:center; padding:2.2rem 1rem; background:#fff; border-radius:0.85rem; border:1px dashed #cbd5e1;">' +
              '<div style="margin-bottom:0.5rem; display:flex; justify-content:center;">' + SVG_ICONS.box + '</div>' +
              '<div style="font-weight:800; color:#1e293b; margin-bottom:0.25rem;">Belum Ada Riwayat Pesanan</div>' +
              '<p style="font-size:0.82rem; color:#64748b; margin-bottom:1rem;">Pesanan yang Anda buat melalui katalog &amp; Midtrans Snap akan tercatat otomatis di sini.</p>' +
            '</div>';
          return;
        }

        body.innerHTML = list.map(function (o) {
          var statusColors = {
            'Selesai': { bg: '#dcfce7', text: '#166534' },
            'Dikirim': { bg: '#dbeafe', text: '#1e40af' },
            'Diproses': { bg: '#fef3c7', text: '#92400e' },
            'Menunggu Pembayaran': { bg: '#fee2e2', text: '#991b1b' }
          };
          var st = statusColors[o.status_pesanan] || { bg: '#f1f5f9', text: '#334155' };
          var sudahUlas = parseInt(o.sudah_diulas, 10) === 1;
          var curRating = parseInt(o.rating_ulasan, 10) || 5;

          return (
            '<div style="background:#fff; border:1.5px solid #e2e8f0; border-radius:0.9rem; padding:1rem 1.15rem; box-shadow:0 2px 6px rgba(15,23,42,0.03);">' +
              '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:0.5rem; border-bottom:1px solid #f1f5f9; padding-bottom:0.65rem; margin-bottom:0.7rem;">' +
                '<div>' +
                  '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
                    '<span style="font-weight:800; color:#0f172a; font-size:0.92rem;">#' + escapeHtmlSafe(o.kode_pesanan) + '</span>' +
                    '<span style="font-size:0.72rem; font-weight:800; padding:0.18rem 0.55rem; border-radius:999px; background:' + st.bg + '; color:' + st.text + ';">' + escapeHtmlSafe(o.status_pesanan) + '</span>' +
                    (o.status_bayar === 'Lunas'
                      ? '<span style="font-size:0.7rem; font-weight:700; padding:0.15rem 0.5rem; border-radius:999px; background:#dcfce7; color:#15803d; display:inline-flex; align-items:center; gap:0.25rem;">' + SVG_ICONS.check + ' Midtrans Lunas</span>'
                      : '') +
                  '</div>' +
                  '<div style="font-size:0.75rem; color:#64748b; margin-top:0.2rem;">Tanggal: ' + escapeHtmlSafe(o.created_at || '-') + '</div>' +
                '</div>' +
                '<div style="text-align:right;">' +
                  '<div style="font-size:0.74rem; color:#64748b;">Total Pembayaran</div>' +
                  '<div style="font-size:0.98rem; font-weight:800; color:#15803d;">' + formatRupiah(o.total_harga) + '</div>' +
                '</div>' +
              '</div>' +

              '<div style="display:grid; grid-template-columns:1fr auto; gap:0.75rem; align-items:center; margin-bottom:0.75rem;">' +
                '<div style="font-size:0.82rem; color:#334155; line-height:1.5;">' +
                  '<div><strong>Produk:</strong> ' + escapeHtmlSafe(o.varietas || 'Mangga Segar UGM') + ' (' + (o.jumlah_kg || 10) + ' Kg)</div>' +
                  '<div><strong>Ekspedisi &amp; Resi:</strong> ' + escapeHtmlSafe(o.ekspedisi_nama || 'Armada UGM') +
                    (o.resi_pengiriman ? ' • Resi: <code style="background:#f1f5f9; padding:0.1rem 0.35rem; border-radius:0.3rem; font-weight:700;">' + escapeHtmlSafe(o.resi_pengiriman) + '</code>' : '') +
                  '</div>' +
                  '<div><strong>Printer Thermal Mitra:</strong> ' +
                    (o.status_cetak_mitra === 'tercetak'
                      ? '<span style="color:#15803d; font-weight:700; display:inline-flex; align-items:center; gap:0.25rem;">' + SVG_ICONS.check + ' Sudah Dicetak di Device Mitra</span>'
                      : '<span style="color:#d97706; font-weight:700; display:inline-flex; align-items:center; gap:0.25rem;">' + SVG_ICONS.clock + ' Antrean Cetak di Device Mitra</span>') +
                  '</div>' +
                '</div>' +
                '<div style="display:flex; flex-direction:column; gap:0.4rem;">' +
                  '<a href="' + API + '/struk.php?id=' + encodeURIComponent(o.id) + '" target="_blank" class="btn btn-outline" style="font-size:0.75rem; padding:0.35rem 0.7rem; height:auto; text-align:center; display:inline-flex; align-items:center; gap:0.35rem;">' + SVG_ICONS.receipt + ' <span>Lihat Struk Digital</span></a>' +
                  (o.status_pesanan !== 'Selesai'
                    ? '<button type="button" class="btn btn-primary js-complete-order-btn" data-order-id="' + o.id + '" style="font-size:0.75rem; padding:0.38rem 0.7rem; height:auto; display:inline-flex; align-items:center; gap:0.35rem;">' + SVG_ICONS.check + ' <span>Pesanan Diterima / Selesai</span></button>'
                    : '') +
                '</div>' +
              '</div>' +

              // Box Rating & Ulasan
              '<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:0.7rem; padding:0.75rem 0.9rem;">' +
                (sudahUlas
                  ? '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem;">' +
                      '<div>' +
                        '<span style="font-size:0.76rem; font-weight:800; color:#15803d; display:inline-flex; align-items:center; gap:0.25rem;">' + SVG_ICONS.star + ' Rating &amp; Ulasan Anda:</span> ' +
                        '<span style="color:#f59e0b; font-weight:800;">Rating ' + curRating + '/5</span>' +
                        '<p style="margin:0.25rem 0 0; font-size:0.8rem; color:#334155; font-style:italic;">"' + escapeHtmlSafe(o.komentar_ulasan || '') + '"</p>' +
                      '</div>' +
                    '</div>'
                  : '<div class="js-inline-rating-form" data-order-id="' + o.id + '" data-produk-id="' + (o.produk_id || 1) + '">' +
                      '<div style="font-size:0.78rem; font-weight:800; color:#1e293b; margin-bottom:0.4rem; display:flex; align-items:center; gap:0.35rem;"><span style="color:#f59e0b;">' + SVG_ICONS.star + '</span> <span>Beri Rating &amp; Ulasan untuk Pesanan Ini:</span></div>' +
                      '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.5rem;">' +
                        '<select class="js-rating-select" style="padding:0.35rem 0.6rem; border:1px solid #cbd5e1; border-radius:0.45rem; font-size:0.8rem; font-weight:700; color:#b45309; background:#fffbeb;">' +
                          '<option value="5">Bintang 5/5 - Sangat Puas</option>' +
                          '<option value="4">Bintang 4/5 - Puas</option>' +
                          '<option value="3">Bintang 3/5 - Cukup</option>' +
                          '<option value="2">Bintang 2/5 - Kurang</option>' +
                          '<option value="1">Bintang 1/5 - Buruk</option>' +
                        '</select>' +
                        '<input type="text" class="js-rating-comment" placeholder="Tulis ulasan kualitas mangga, kemanisan, & pengiriman..." style="flex:1; min-width:200px; padding:0.38rem 0.65rem; border:1px solid #cbd5e1; border-radius:0.45rem; font-size:0.8rem;" />' +
                        '<button type="button" class="btn btn-primary js-submit-rating-btn" style="font-size:0.76rem; padding:0.4rem 0.85rem; height:auto;">Kirim Rating</button>' +
                      '</div>' +
                    '</div>') +
              '</div>' +
            '</div>'
          );
        }).join('');

        // Bind tombol "Pesanan Diterima / Selesai"
        body.querySelectorAll('.js-complete-order-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var oid = parseInt(btn.getAttribute('data-order-id'), 10);
            btn.disabled = true;
            btn.textContent = 'Memproses...';
            fetch(API_BASE + '/orders/complete', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pesanan_id: oid })
            })
              .then(function (r) { return r.json(); })
              .then(function () {
                showToast('Status pesanan diperbarui menjadi Selesai! Silakan beri rating.');
                openOrderHistoryModal();
              });
          });
        });

        // Bind tombol "Kirim Rating"
        body.querySelectorAll('.js-submit-rating-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var formBox = btn.closest('.js-inline-rating-form');
            if (!formBox) return;
            var oid = parseInt(formBox.getAttribute('data-order-id'), 10);
            var pid = parseInt(formBox.getAttribute('data-produk-id'), 10) || 1;
            var ratingVal = parseInt(formBox.querySelector('.js-rating-select').value, 10) || 5;
            var commentVal = (formBox.querySelector('.js-rating-comment').value || '').trim();
            if (commentVal.length < 3) {
              showToast('Mohon tulis komentar ulasan minimal 3 karakter.');
              return;
            }
            var prof = getLoggedProfile();
            btn.disabled = true;
            btn.textContent = 'Mengirim...';
            fetch(API_BASE + '/reviews', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pesanan_id: oid,
                produk_id: pid,
                rating: ratingVal,
                komentar: commentVal,
                email: (prof && prof.email) ? prof.email : ''
              })
            })
              .then(function (r) { return r.json(); })
              .then(function (res) {
                if (res && res.ok) {
                  showToast('Terima kasih! Rating & ulasan Anda berhasil disimpan.');
                  openOrderHistoryModal();
                } else {
                  showToast((res && res.error) || 'Gagal menyimpan ulasan');
                  btn.disabled = false;
                  btn.textContent = 'Kirim Rating';
                }
              });
          });
        });
      })
      .catch(function () {
        body.innerHTML = '<p style="text-align:center; color:#dc2626; padding:1.5rem;">Gagal memuat riwayat pesanan.</p>';
      });
  }

  // =========================================================================
  // 3. SHOPPING CART STATE & DRAWER UI
  // =========================================================================
  function getCart() {
    try {
      var raw = localStorage.getItem(CART_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {}
    updateCartBadges();
    renderCartDrawerItems();
  }

  function showUserMaxWeightModal(attemptedKg) {
    var modal = document.getElementById('ecomMaxWeightModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'ecomMaxWeightModal';
      modal.style.cssText = 'position:fixed; inset:0; z-index:99999; background:rgba(15,23,42,0.65); backdrop-filter:blur(4px); display:flex; align-items:center; justify-content:center; padding:1rem;';
      modal.innerHTML =
        '<div style="background:#ffffff; width:100%; max-width:440px; border-radius:1rem; overflow:hidden; box-shadow:0 25px 50px -12px rgba(0,0,0,0.28); border:1px solid #fde68a;">' +
          '<div style="background:linear-gradient(135deg,#b45309,#d97706); color:#ffffff; padding:1rem 1.25rem; display:flex; align-items:center; justify-content:space-between;">' +
            '<div style="display:flex; align-items:center; gap:0.55rem; font-weight:800; font-size:0.96rem;">' +
              '<span><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>Melebihi Batas Pesanan (Maks. 19 Kg)</span>' +
            '</div>' +
            '<button type="button" id="closeMaxWeightModalBtn" style="background:none; border:none; color:#ffffff; font-size:1.4rem; cursor:pointer; line-height:1;">&times;</button>' +
          '</div>' +
          '<div style="padding:1.25rem;">' +
            '<p id="maxWeightModalDesc" style="font-size:0.87rem; color:#334155; line-height:1.6; margin:0 0 1rem;"></p>' +
            '<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:0.65rem; padding:0.8rem; margin-bottom:1.1rem; font-size:0.8rem; color:#166534; line-height:1.5;">' +
              '<strong>Keuntungan Mitra Grosir UGM:</strong><br/>' +
              '• Bebas pesan mulai <strong>20 Kg hingga ribuan Kg</strong><br/>' +
              '• <strong>Harga Khusus Grosir</strong> jauh lebih hemat per peti' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:0.55rem;">' +
              '<a href="../auth/register.html" class="btn btn-primary" style="width:100%; text-align:center; justify-content:center; height:2.75rem; font-weight:700;">Daftar Jadi Mitra Grosir UGM &rarr;</a>' +
              '<button type="button" id="okMaxWeightModalBtn" class="btn btn-outline" style="width:100%; height:2.5rem; font-weight:600;">Mengerti, Kembali ke Pesanan (&le; 19 Kg)</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);
      var closeFn = function () { modal.style.display = 'none'; };
      document.getElementById('closeMaxWeightModalBtn').addEventListener('click', closeFn);
      document.getElementById('okMaxWeightModalBtn').addEventListener('click', closeFn);
      modal.addEventListener('click', function (e) { if (e.target === modal) closeFn(); });
    }
    var descEl = document.getElementById('maxWeightModalDesc');
    if (descEl) {
      descEl.innerHTML =
        'Pesanan Anda mencapai <strong>' + attemptedKg + ' Kg</strong>, melebihi batas maksimal <strong>19 Kg</strong> untuk akun <strong>Pelanggan Umum (User)</strong>.<br/><br/>' +
        'Jika ingin memesan <strong>20 Kg atau lebih</strong>, silakan daftar menjadi <strong>Mitra Grosir UGM Gajah Madu</strong>.';
    }
    modal.style.display = 'flex';
  }

  function addToCart(productId, qty, packObj) {
    var prod = getProduct(productId);
    if (!prod) return false;
    var pack = packObj || PACKAGING_VARIANTS[0];
    var role = getUserRole();
    var isMitra = (role === 'mitra');
    var minDefaultQty = isMitra ? (pack.kg === 5 ? 4 : 2) : 1;
    var quantity = Math.max(minDefaultQty, parseInt(qty, 10) || minDefaultQty);
    var baseCratePrice = getEffectiveCratePrice(prod);
    var unitPrice = Math.round(baseCratePrice * (pack.priceMultiplier || 1));

    var cart = getCart();
    if (role === 'user') {
      var currentCartKg = cart.reduce(function (acc, item) {
        return acc + ((parseInt(item.qty, 10) || 0) * (Number(item.kgPerUnit) || 10));
      }, 0);
      var nextTotalKg = currentCartKg + (quantity * (Number(pack.kg) || 10));
      if (nextTotalKg > 19) {
        showUserMaxWeightModal(nextTotalKg);
        return false;
      }
    }
    var existingIndex = -1;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].productId === prod.id && cart[i].packId === pack.id) {
        existingIndex = i;
        break;
      }
    }

    if (existingIndex !== -1) {
      cart[existingIndex].qty += quantity;
      cart[existingIndex].unitPrice = unitPrice;
    } else {
      cart.push({
        productId: prod.id,
        produk_id: prod.produk_id,
        name: prod.name,
        grade: prod.shortGrade,
        origin: prod.origin,
        brix: prod.brix,
        image: prod.images[0],
        packId: pack.id,
        packLabel: pack.label,
        kgPerUnit: pack.kg,
        unitPrice: unitPrice,
        qty: quantity
      });
    }

    saveCart(cart);
    showToast('✓ ' + quantity + 'x ' + prod.name + ' (' + (isMitra ? 'Harga Mitra Grosir' : 'Harga User Eceran') + ') ditambahkan ke Keranjang!');
  }

  function updateCartBadges() {
    var cart = getCart();
    var totalQty = cart.reduce(function (acc, item) {
      return acc + (parseInt(item.qty, 10) || 0);
    }, 0);

    var badges = document.querySelectorAll('#navCartCount, .cart-badge-count');
    badges.forEach(function (el) {
      el.textContent = totalQty;
    });
  }

  function injectCartDrawerAndToast() {
    if (!document.getElementById('ecomCartDrawer')) {
      var drawerHtml =
        '<div class="cart-drawer-backdrop" id="ecomCartBackdrop"></div>' +
        '<aside class="cart-drawer" id="ecomCartDrawer" aria-label="Keranjang Belanja">' +
          '<div class="cart-drawer-header">' +
            '<div class="cart-drawer-title">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>' +
              '<span>Keranjang Pasokan Mangga</span>' +
            '</div>' +
            '<button type="button" class="cart-drawer-close" id="closeCartDrawerBtn" aria-label="Tutup Keranjang">' +
              '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="cart-drawer-body" id="ecomCartBody"></div>' +
          '<div class="cart-drawer-footer" id="ecomCartFooter">' +
            '<div class="cart-total-row">' +
              '<span>Total Estimasi</span>' +
              '<span id="ecomCartTotalText">Rp 0</span>' +
            '</div>' +
            '<div class="cart-footer-actions">' +
              '<button type="button" class="btn btn-primary btn-block" id="btnCartToCheckout" style="height:2.75rem;">' +
                'Pesan Sekarang (Ke Halaman Transaksi) →' +
              '</button>' +
              '<button type="button" class="btn btn-outline btn-block" id="btnCartToWa" style="height:2.6rem;">' +
                'Booking Keranjang via WhatsApp' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</aside>';

      var wrap = document.createElement('div');
      wrap.innerHTML = drawerHtml;
      while (wrap.firstChild) {
        document.body.appendChild(wrap.firstChild);
      }
    }

    if (!document.getElementById('ecomToast')) {
      var toast = document.createElement('div');
      toast.id = 'ecomToast';
      toast.className = 'ecom-toast';
      toast.innerHTML = '<span id="ecomToastText">Produk ditambahkan ke keranjang</span>';
      document.body.appendChild(toast);
    }

    // Bind open/close events
    var openBtns = document.querySelectorAll('#openCartDrawerBtn, .js-open-cart');
    openBtns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (!isUserLoggedIn()) {
          showUnregisteredWarningModal();
          return;
        }
        openCartDrawer();
      });
    });

    var closeBtn = document.getElementById('closeCartDrawerBtn');
    var backdrop = document.getElementById('ecomCartBackdrop');
    if (closeBtn) closeBtn.addEventListener('click', closeCartDrawer);
    if (backdrop) backdrop.addEventListener('click', closeCartDrawer);

    var checkoutBtn = document.getElementById('btnCartToCheckout');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', function () {
        if (!isUserLoggedIn()) {
          showUnregisteredWarningModal();
          return;
        }
        var cart = getCart();
        if (!cart.length) {
          showToast('Keranjang Anda masih kosong. Pilih varian mangga terlebih dahulu.');
          return;
        }
        localStorage.setItem(CHECKOUT_MODE_KEY, 'cart');
        window.location.href = 'transaksi.html?source=cart';
      });
    }

    var waBtn = document.getElementById('btnCartToWa');
    if (waBtn) {
      waBtn.addEventListener('click', function () {
        if (!isUserLoggedIn()) {
          showUnregisteredWarningModal();
          return;
        }
        var cart = getCart();
        if (!cart.length) {
          showToast('Keranjang Anda masih kosong.');
          return;
        }
        var prof = getLoggedProfile() || {};
        var buyerName = prof.nama || prof.name || 'Pelanggan UGM';
        var buyerRole = getUserRole() === 'mitra' ? 'Mitra Grosir / Reseller' : 'Pelanggan Eceran';
        var firstItem = cart[0];
        var grandTotal = 0;
        var totalKg = 0;
        var totalCrates = 0;
        var prodNames = [];
        cart.forEach(function (item) {
          var sub = item.unitPrice * item.qty;
          var kg = (item.kgPerUnit || 10) * item.qty;
          grandTotal += sub;
          totalKg += kg;
          totalCrates += item.qty;
          prodNames.push(item.name);
        });

        var msg =
          '/po\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>*PENGAJUAN PRE-ORDER (PO) MANGGA* 🛒\n' +
          '*UGM UMKM Gajah Madu* 🍯\n\n' +
          'Halo Bot CS Gajah Madu! Saya ingin mengajukan *Pre-Order (PO)* dari Katalog Website:\n\n' +
          '*Produk*: ' + prodNames.join(', ') + '\n' +
          '⭐ *Klasifikasi*: ' + (firstItem.grade || 'Grade A') + '\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>*Kemasan*: ' + (firstItem.packLabel || 'Peti Kayu Kokoh (10 Kg)') + '\n' +
          '*Jumlah PO*: *' + totalCrates + ' Peti (' + totalKg + ' Kg)*\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>*Harga Satuan*: ' + formatRupiah(firstItem.unitPrice || 320000) + '/Peti\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>*Estimasi Total*: *' + formatRupiah(grandTotal) + '*\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>*Asal Sentra*: ' + (firstItem.origin || 'Sentra Kebun Binaan UGM') + '\n' +
          '👤 *Pemesan*: ' + buyerName + ' (' + buyerRole + ')\n\n' +
          'Mohon diproses pencatatan Pre-Order (PO) dan informasi jadwal panen/pengirimannya ya. Terima kasih! 🙏✨';

        fetch(API_BASE + '/wa/send-po', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            no_wa: prof.no_wa || prof.no_hp || '',
            nama_pemesan: buyerName,
            role_pemesan: buyerRole,
            nama_produk: prodNames.join(', '),
            grade_produk: firstItem.grade || 'Grade A',
            kemasan: firstItem.packLabel || 'Peti Kayu Kokoh (10 Kg)',
            jumlah_peti: totalCrates,
            total_kg: totalKg,
            harga_satuan: formatRupiah(firstItem.unitPrice || 320000) + '/Peti',
            estimasi_total: formatRupiah(grandTotal),
            asal_sentra: firstItem.origin || 'Sentra Kebun Binaan UGM',
            pesan_po: msg
          })
        }).catch(function () {});

        var url = 'https://wa.me/' + (window.WA_CS_NUMBER || WA_NUMBER) + '?text=' + encodeURIComponent(msg);
        window.open(url, '_blank', 'noopener');
      });
    }

    // Bind quick "+ Keranjang" buttons on Catalog cards
    var quickAddBtns = document.querySelectorAll('[data-add-cart]');
    quickAddBtns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!isUserLoggedIn()) {
          showUnregisteredWarningModal();
          return;
        }
        var pid = btn.getAttribute('data-add-cart');
        addToCart(pid, 1, PACKAGING_VARIANTS[0]);
        openCartDrawer();
      });
    });

    updateCartBadges();
    renderCartDrawerItems();
  }

  function openCartDrawer() {
    renderCartDrawerItems();
    var drawer = document.getElementById('ecomCartDrawer');
    var backdrop = document.getElementById('ecomCartBackdrop');
    if (drawer) drawer.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
  }

  function closeCartDrawer() {
    var drawer = document.getElementById('ecomCartDrawer');
    var backdrop = document.getElementById('ecomCartBackdrop');
    if (drawer) drawer.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
  }

  function renderCartDrawerItems() {
    var bodyEl = document.getElementById('ecomCartBody');
    var totalEl = document.getElementById('ecomCartTotalText');
    if (!bodyEl) return;

    var cart = getCart();
    if (!cart.length) {
      bodyEl.innerHTML =
        '<div class="cart-empty-state">' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.6" style="margin:0 auto 0.75rem;"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>' +
          '<p style="font-weight:700; color:#334155; margin-bottom:0.25rem;">Keranjang Masih Kosong</p>' +
          '<p style="font-size:0.8rem;">Tambahkan varian mangga segar pilihan Anda ke keranjang.</p>' +
        '</div>';
      if (totalEl) totalEl.textContent = 'Rp 0';
      return;
    }

    var total = 0;
    var html = '';
    cart.forEach(function (item, idx) {
      var sub = item.unitPrice * item.qty;
      total += sub;
      html +=
        '<div class="cart-item-card">' +
          '<img src="' + item.image + '" alt="' + item.name + '" class="cart-item-img" />' +
          '<div class="cart-item-info">' +
            '<div class="cart-item-title">' + item.name + '</div>' +
            '<div class="cart-item-pack">' + item.packLabel + ' • ' + formatRupiah(item.unitPrice) + '</div>' +
            '<div class="cart-item-controls">' +
              '<div class="checkout-mini-qty">' +
                '<button type="button" class="checkout-mini-btn" data-cart-dec="' + idx + '">−</button>' +
                '<span style="font-size:0.825rem; font-weight:700; min-width:1.4rem; text-align:center;">' + item.qty + '</span>' +
                '<button type="button" class="checkout-mini-btn" data-cart-inc="' + idx + '">+</button>' +
              '</div>' +
              '<span class="cart-item-price">' + formatRupiah(sub) + '</span>' +
              '<button type="button" class="cart-remove-btn" data-cart-del="' + idx + '">Hapus</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    });

    bodyEl.innerHTML = html;
    if (totalEl) totalEl.textContent = formatRupiah(total);

    // Bind +/-/delete inside cart drawer
    bodyEl.querySelectorAll('[data-cart-dec]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-dec'), 10);
        var c = getCart();
        if (c[i]) {
          c[i].qty -= 1;
          if (c[i].qty <= 0) c.splice(i, 1);
          saveCart(c);
        }
      });
    });

    bodyEl.querySelectorAll('[data-cart-inc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-inc'), 10);
        var c = getCart();
        if (c[i]) {
          if (getUserRole() === 'user') {
            var totalKgNow = c.reduce(function (acc, it) {
              return acc + ((parseInt(it.qty, 10) || 0) * (Number(it.kgPerUnit) || 10));
            }, 0);
            var nextKg = totalKgNow + (Number(c[i].kgPerUnit) || 10);
            if (nextKg > 19) {
              showUserMaxWeightModal(nextKg);
              return;
            }
          }
          c[i].qty += 1;
          saveCart(c);
        }
      });
    });

    bodyEl.querySelectorAll('[data-cart-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-cart-del'), 10);
        var c = getCart();
        c.splice(i, 1);
        saveCart(c);
      });
    });
  }

  var toastTimer = null;
  function showToast(msg) {
    var toast = document.getElementById('ecomToast');
    var text = document.getElementById('ecomToastText');
    if (!toast || !text) return;
    text.textContent = msg;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 3200);
  }

  // =========================================================================
  // 4. PAGE 1 CONTROLLER: HALAMAN "PESAN SEKARANG" (pesan-sekarang.html)
  // =========================================================================
  function initProductOrderPage() {
    var pageRoot = document.getElementById('ecomProductDetailRoot');
    if (!pageRoot) return;

    var productId = getQueryParam('id') || '';
    var product = getProduct(productId);
    if (!product) {
      pageRoot.innerHTML = '<div style="text-align:center;padding:4rem 1rem;"><h2>Produk Belum Tersedia</h2><p style="color:#64748b;margin:0.75rem 0 1.5rem;">Belum ada produk di database. Silakan kembali ke katalog atau tambahkan produk di Dashboard Admin.</p><a href="index.html" class="btn btn-primary">Kembali ke Katalog</a></div>';
      return;
    }
    var selectedPack = PACKAGING_VARIANTS[0];
    var isMitraUser = (getUserRole() === 'mitra');
    var currentQty = isMitraUser ? 2 : 1;

    // Populate Breadcrumb & Title
    document.title = 'Pesan Sekarang: ' + product.name + ' — UGM Gajah Madu';
    var bcName = document.getElementById('bcProductName');
    if (bcName) bcName.textContent = product.name;

    // Gallery
    var mainImg = document.getElementById('detailMainImage');
    var badgeGrade = document.getElementById('detailGradeBadge');
    var thumbsWrap = document.getElementById('detailThumbsRow');

    if (mainImg) {
      mainImg.src = product.images[0];
      mainImg.alt = product.name;
    }
    if (badgeGrade) badgeGrade.textContent = product.shortGrade;

    if (thumbsWrap) {
      thumbsWrap.innerHTML = product.images.map(function (imgSrc, i) {
        return (
          '<button type="button" class="ecom-thumb-btn ' + (i === 0 ? 'active' : '') + '" data-img="' + imgSrc + '">' +
            '<img src="' + imgSrc + '" alt="Foto ' + (i + 1) + '" />' +
          '</button>'
        );
      }).join('');

      thumbsWrap.querySelectorAll('.ecom-thumb-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          thumbsWrap.querySelectorAll('.ecom-thumb-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          if (mainImg) mainImg.src = btn.getAttribute('data-img');
        });
      });
    }

    // Text & Specs
    var setText = function (id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('detailTitle', product.name);
    setText('detailGradeTag', product.grade);
    setText('detailRating', product.rating);
    setText('detailReviewsCount', product.reviews + ' Ulasan Terverifikasi');
    setText('detailSoldCount', product.sold + '+ Peti Terjual');
    setText('detailStockText', 'Stok Siap Kirim: ' + product.stock + ' Peti');
    setText('detailOrigin', product.origin);
    setText('detailBrix', product.brix);
    setText('detailCaliber', product.caliber);
    setText('detailBatch', product.harvestBatch);
    setText('detailDescription', product.description);

    // Spec Table in Tab
    setText('specTableName', product.name);
    setText('specTableGrade', product.grade);
    setText('specTableOrigin', product.origin);
    setText('specTableBrix', product.brix);
    setText('specTableCaliber', product.caliber);
    setText('specTableShelfLife', product.shelfLife);
    setText('specTableBatch', product.harvestBatch);

    // Packaging Options
    var packContainer = document.getElementById('detailVariantOptions');
    if (packContainer) {
      packContainer.innerHTML = PACKAGING_VARIANTS.map(function (p, i) {
        return (
          '<button type="button" class="ecom-variant-btn ' + (i === 0 ? 'active' : '') + '" data-pack-id="' + p.id + '">' +
            p.label +
          '</button>'
        );
      }).join('');

      packContainer.querySelectorAll('.ecom-variant-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          packContainer.querySelectorAll('.ecom-variant-btn').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var pid = btn.getAttribute('data-pack-id');
          selectedPack = PACKAGING_VARIANTS.find(function (x) { return x.id === pid; }) || PACKAGING_VARIANTS[0];
          if (getUserRole() === 'user' && (currentQty * selectedPack.kg) > 19) {
            var attempted = currentQty * selectedPack.kg;
            currentQty = Math.max(1, Math.floor(19 / selectedPack.kg));
            showUserMaxWeightModal(attempted);
          }
          updatePriceAndSubtotal();
        });
      });
    }

    // Price & Subtotal Updater (Dengan Pembeda Harga Reseller/Mitra vs User)
    var qtyInput = document.getElementById('detailQtyInput');
    var qtyMinus = document.getElementById('detailQtyMinus');
    var qtyPlus = document.getElementById('detailQtyPlus');

    function getMinAllowedQty() {
      if (getUserRole() === 'mitra') {
        return selectedPack.kg === 5 ? 4 : 2; // Min 20 Kg untuk Mitra Grosir
      }
      return 1;
    }

    function updatePriceAndSubtotal() {
      var role = getUserRole();
      var isMitra = (role === 'mitra');
      var minQ = getMinAllowedQty();
      if (currentQty < minQ) currentQty = minQ;

      var baseCratePrice = getEffectiveCratePrice(product);
      var unitPrice = Math.round(baseCratePrice * selectedPack.priceMultiplier);
      var strikePrice = Math.round(product.strikePrice * selectedPack.priceMultiplier);
      var totalWeight = currentQty * selectedPack.kg;
      var subtotal = unitPrice * currentQty;

      // Grosir discount if >= 5 crates
      var wholesaleDiscount = currentQty >= 5 ? (15000 * currentQty) : 0;
      var finalSubtotal = subtotal - wholesaleDiscount;

      setText('detailPriceValue', formatRupiah(unitPrice));
      setText('detailPriceUnit', '/ ' + selectedPack.label + (isMitra ? ' (Harga Mitra Grosir)' : ' (Harga User Eceran)'));
      setText('detailPriceStrike', formatRupiah(strikePrice));
      setText('detailWeightTotal', 'Total Berat: ' + totalWeight + ' Kg (' + currentQty + 'x ' + selectedPack.label + ')');
      setText('detailSubtotalValue', formatRupiah(finalSubtotal));

      if (qtyInput) qtyInput.value = currentQty;

      // Inject / Update Tabel Perbandingan Harga User vs Reseller/Mitra
      var priceBox = document.querySelector('.ecom-price-box');
      if (priceBox) {
        var cmpBox = document.getElementById('priceTierComparisonBox');
        if (!cmpBox) {
          cmpBox = document.createElement('div');
          cmpBox.id = 'priceTierComparisonBox';
          cmpBox.style.cssText = 'margin-top:0.85rem; padding-top:0.8rem; border-top:1px dashed #cbd5e1; display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:0.65rem;';
          priceBox.appendChild(cmpBox);
        }
        var retailUnit = Math.round(product.retailPrice * selectedPack.priceMultiplier);
        var resellerUnit = Math.round(product.resellerPrice * selectedPack.priceMultiplier);
        var retailKg = Math.round(product.retailPrice / 10);
        var resellerKg = Math.round(product.resellerPrice / 10);

        cmpBox.innerHTML =
          '<div style="padding:0.65rem 0.8rem; border-radius:0.65rem; border:1.5px solid ' + (!isMitra ? '#16a34a' : '#e2e8f0') + '; background:' + (!isMitra ? '#f0fdf4' : '#ffffff') + ';">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">' +
              '<span style="font-size:0.74rem; font-weight:800; color:#166534; display:inline-flex; align-items:center; gap:0.35rem;">' + SVG_ICONS.user + ' <span>HARGA USER (ECERAN)</span></span>' +
              (!isMitra ? '<span style="font-size:0.66rem; font-weight:800; background:#16a34a; color:#fff; padding:0.1rem 0.45rem; border-radius:999px;">AKTIF</span>' : '') +
            '</div>' +
            '<div style="font-size:0.92rem; font-weight:800; color:#0f172a;">' + formatRupiah(retailUnit) + ' <span style="font-size:0.72rem; font-weight:600; color:#64748b;">/ ' + selectedPack.label + '</span></div>' +
            '<div style="font-size:0.73rem; color:#475569; margin-top:0.15rem;">Setara <strong>' + formatRupiah(retailKg) + '/Kg</strong> • Pembelian 1 – 19 Kg</div>' +
          '</div>' +
          '<div style="padding:0.65rem 0.8rem; border-radius:0.65rem; border:1.5px solid ' + (isMitra ? '#1d4ed8' : '#bfdbfe') + '; background:' + (isMitra ? '#eff6ff' : '#f8fafc') + ';">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">' +
              '<span style="font-size:0.74rem; font-weight:800; color:#1e40af; display:inline-flex; align-items:center; gap:0.35rem;">' + SVG_ICONS.building + ' <span>HARGA RESELLER / MITRA</span></span>' +
              (isMitra ? '<span style="font-size:0.66rem; font-weight:800; background:#1d4ed8; color:#fff; padding:0.1rem 0.45rem; border-radius:999px;">AKTIF</span>' : '<span style="font-size:0.66rem; font-weight:700; color:#d97706;">Hemat ' + formatRupiah(retailUnit - resellerUnit) + '</span>') +
            '</div>' +
            '<div style="font-size:0.92rem; font-weight:800; color:#1d4ed8;">' + formatRupiah(resellerUnit) + ' <span style="font-size:0.72rem; font-weight:600; color:#64748b;">/ ' + selectedPack.label + '</span></div>' +
            '<div style="font-size:0.73rem; color:#475569; margin-top:0.15rem;">Setara <strong>' + formatRupiah(resellerKg) + '/Kg</strong> • Min. Order 20 Kg (2 Peti)</div>' +
          '</div>';
      }
    }

    if (qtyMinus) {
      qtyMinus.addEventListener('click', function () {
        var minQ = getMinAllowedQty();
        if (currentQty > minQ) {
          currentQty--;
          updatePriceAndSubtotal();
        } else if (getUserRole() === 'mitra') {
          showToast('Akun Reseller / Mitra Grosir memiliki batas minimal pembelian 20 Kg (2 Peti).');
        }
      });
    }

    if (qtyPlus) {
      qtyPlus.addEventListener('click', function () {
        if (getUserRole() === 'user' && ((currentQty + 1) * selectedPack.kg) > 19) {
          showUserMaxWeightModal((currentQty + 1) * selectedPack.kg);
          return;
        }
        if (currentQty < product.stock) {
          currentQty++;
          updatePriceAndSubtotal();
        }
      });
    }

    if (qtyInput) {
      qtyInput.addEventListener('input', function () {
        var v = parseInt(qtyInput.value, 10);
        var minQ = getMinAllowedQty();
        if (!isNaN(v) && v >= minQ) {
          if (getUserRole() === 'user' && (v * selectedPack.kg) > 19) {
            showUserMaxWeightModal(v * selectedPack.kg);
            currentQty = Math.max(1, Math.floor(19 / selectedPack.kg));
            updatePriceAndSubtotal();
            return;
          }
          currentQty = Math.min(product.stock, v);
          updatePriceAndSubtotal();
        }
      });
    }

    updatePriceAndSubtotal();

    // Proteksi Halaman Detail Produk: Jika user BELUM LOGIN / BELUM TERDAFTAR, tampilkan peringatan & kunci tombol Pesan, Beli, dan Booking
    var ctaGroupEl = document.querySelector('.ecom-cta-group');
    var controlGroups = document.querySelectorAll('.ecom-control-group');
    if (!isUserLoggedIn()) {
      controlGroups.forEach(function (cg) {
        cg.style.opacity = '0.55';
        cg.style.pointerEvents = 'none';
      });
      if (ctaGroupEl && !document.getElementById('guestDetailLockBox')) {
        var loginReturnUrl = '../auth/login.html?return_to=' + encodeURIComponent(window.location.pathname + window.location.search);
        var lockBox = document.createElement('div');
        lockBox.id = 'guestDetailLockBox';
        lockBox.style.cssText = 'background:#fffbeb; border:1.5px solid #fde68a; border-radius:0.9rem; padding:1.1rem 1.25rem; margin:1.1rem 0;';
        lockBox.innerHTML =
          '<div style="display:flex; align-items:center; gap:0.55rem; font-weight:800; color:#92400e; font-size:0.94rem; margin-bottom:0.35rem;">' +
            '<span style="color:#d97706; display:inline-flex;">' + SVG_ICONS.alert + '</span>' +
            '<span>Peringatan: Akun Belum Terdaftar — Segera Daftar Terlebih Dahulu</span>' +
          '</div>' +
          '<p style="font-size:0.83rem; color:#78350f; line-height:1.55; margin-bottom:0.9rem;">' +
            'Anda belum terdaftar atau belum masuk ke akun. Fitur <strong>Pesan Sekarang</strong>, <strong>Beli</strong>, dan <strong>Booking</strong> hanya aktif setelah akun terdaftar. Segera daftar akun terlebih dahulu untuk melanjutkan transaksi.' +
          '</p>' +
          '<div style="display:flex; gap:0.65rem; flex-wrap:wrap;">' +
            '<a href="../auth/register.html" class="btn btn-primary" style="height:2.7rem; padding:0 1.25rem; font-weight:700; display:inline-flex; align-items:center; gap:0.4rem;">' +
              SVG_ICONS.user + ' <span>Daftar Akun Sekarang</span>' +
            '</a>' +
            '<a href="' + loginReturnUrl + '" class="btn btn-outline" style="height:2.7rem; padding:0 1.15rem; font-weight:700; display:inline-flex; align-items:center; gap:0.4rem;">' +
              SVG_ICONS.lock + ' <span>Sudah Punya Akun? Masuk</span>' +
            '</a>' +
          '</div>';
        ctaGroupEl.parentNode.insertBefore(lockBox, ctaGroupEl);
      }
    } else {
      controlGroups.forEach(function (cg) {
        cg.style.opacity = '1';
        cg.style.pointerEvents = 'auto';
        cg.style.display = '';
      });
      var oldLock = document.getElementById('guestDetailLockBox');
      if (oldLock && oldLock.parentNode) oldLock.parentNode.removeChild(oldLock);
    }

    // Action 1: Tambah ke Keranjang
    var btnAddCart = document.getElementById('btnAddToCartDetail');
    if (btnAddCart) {
      btnAddCart.addEventListener('click', function () {
        if (!isUserLoggedIn()) { showUnregisteredWarningModal(); return; }
        if (getUserRole() === 'user' && (currentQty * selectedPack.kg) > 19) {
          showUserMaxWeightModal(currentQty * selectedPack.kg);
          return;
        }
        var added = addToCart(product.id, currentQty, selectedPack);
        if (added !== false) openCartDrawer();
      });
    }

    // Action 2: CTA "Beli Sekarang / Pesan Sekarang" -> Ke Halaman Transaksi
    var btnBuyNow = document.getElementById('btnBuyNowDetail');
    if (btnBuyNow) {
      btnBuyNow.addEventListener('click', function () {
        if (!isUserLoggedIn()) { showUnregisteredWarningModal(); return; }
        if (getUserRole() === 'user' && (currentQty * selectedPack.kg) > 19) {
          showUserMaxWeightModal(currentQty * selectedPack.kg);
          return;
        }
        var baseCratePrice = getEffectiveCratePrice(product);
        var unitPrice = Math.round(baseCratePrice * selectedPack.priceMultiplier);
        var directItem = {
          productId: product.id,
          produk_id: product.produk_id,
          name: product.name,
          grade: product.shortGrade,
          origin: product.origin,
          brix: product.brix,
          caliber: product.caliber,
          harvestBatch: product.harvestBatch,
          image: product.images[0],
          packId: selectedPack.id,
          packLabel: selectedPack.label,
          kgPerUnit: selectedPack.kg,
          unitPrice: unitPrice,
          qty: currentQty
        };
        try {
          localStorage.setItem(DIRECT_CHECKOUT_KEY, JSON.stringify([directItem]));
          localStorage.setItem(CHECKOUT_MODE_KEY, 'direct');
        } catch (e) {}

        window.location.href = 'transaksi.html?id=' + encodeURIComponent(product.id) + '&qty=' + currentQty + '&pack=' + encodeURIComponent(selectedPack.id);
      });
    }

    // Action 3: CTA "Pre-Order / PO (via Bot CS)" -> Otomatis ke Bot CS WhatsApp (Wajib sudah daftar / login)
    var btnBookingWa = document.getElementById('btnBookingWaDetail');
    if (btnBookingWa) {
      btnBookingWa.addEventListener('click', function () {
        if (!isUserLoggedIn()) { showUnregisteredWarningModal(); return; }
        var baseCratePrice = getEffectiveCratePrice(product);
        var unitPrice = Math.round(baseCratePrice * selectedPack.priceMultiplier);
        var subtotal = unitPrice * currentQty;
        var totalWeight = currentQty * selectedPack.kg;
        var prof = getLoggedProfile() || {};
        var buyerName = prof.nama || prof.name || 'Pelanggan UGM';
        var buyerRole = getUserRole() === 'mitra' ? 'Mitra Grosir / Reseller' : 'Pelanggan Eceran';

        var msg =
          '/po\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>*PENGAJUAN PRE-ORDER (PO) MANGGA* 🛒\n' +
          '*UGM UMKM Gajah Madu* 🍯\n\n' +
          'Halo Bot CS Gajah Madu! Saya ingin mengajukan *Pre-Order (PO)* dari Katalog Website:\n\n' +
          '*Produk*: ' + product.name + '\n' +
          '⭐ *Klasifikasi*: ' + product.grade + '\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>*Kemasan*: ' + selectedPack.label + '\n' +
          '*Jumlah PO*: *' + currentQty + ' Peti (' + totalWeight + ' Kg)*\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>*Harga Satuan*: ' + formatRupiah(unitPrice) + '/Peti\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>*Estimasi Total*: *' + formatRupiah(subtotal) + '*\n' +
          '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>*Asal Sentra*: ' + product.origin + '\n' +
          '👤 *Pemesan*: ' + buyerName + ' (' + buyerRole + ')\n\n' +
          'Mohon diproses pencatatan Pre-Order (PO) dan informasi jadwal panen/pengirimannya ya. Terima kasih! 🙏✨';

        showToast('Mengirim pengajuan Pre-Order (PO) ke Bot CS WhatsApp...');
        fetch(API_BASE + '/wa/send-po', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            no_wa: prof.no_wa || prof.no_hp || '',
            nama_pemesan: buyerName,
            role_pemesan: buyerRole,
            nama_produk: product.name,
            grade_produk: product.grade,
            kemasan: selectedPack.label,
            jumlah_peti: currentQty,
            total_kg: totalWeight,
            harga_satuan: formatRupiah(unitPrice) + '/Peti',
            estimasi_total: formatRupiah(subtotal),
            asal_sentra: product.origin,
            pesan_po: msg
          })
        }).catch(function () {});

        var waUrl = 'https://wa.me/' + (window.WA_CS_NUMBER || WA_NUMBER) + '?text=' + encodeURIComponent(msg);
        window.open(waUrl, '_blank', 'noopener');
      });
    }

    // Tabs switching
    var tabBtns = document.querySelectorAll('.ecom-tab-btn');
    var tabContents = document.querySelectorAll('.ecom-tab-content');
    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-tab');
        tabBtns.forEach(function (b) { b.classList.remove('active'); });
        tabContents.forEach(function (c) { c.classList.remove('active'); });
        btn.classList.add('active');
        var targetEl = document.getElementById(targetId);
        if (targetEl) targetEl.classList.add('active');
      });
    });

    // Fitur Ulasan & Rating (1-5 Bintang) Dinamis di Tab #tabReviews
    initProductReviewsSection(product);

    // Related Products Grid
    var relatedGrid = document.getElementById('relatedProductsGrid');
    if (relatedGrid) {
      var relatedIds = ['gedong-gincu', 'harum-manis', 'manalagi', 'cengkir'].filter(function (id) {
        return id !== product.id;
      });
      if (relatedIds.length < 4) {
        ['gedong-gincu-2', 'harum-manis-2'].forEach(function (id) {
          if (relatedIds.length < 4 && id !== product.id) relatedIds.push(id);
        });
      }

      relatedGrid.innerHTML = relatedIds.map(function (rid) {
        var rp = PRODUCTS_DB[rid];
        return (
          '<div class="catalog-card is-visible">' +
            '<div class="catalog-img-wrap" style="cursor:pointer;" onclick="window.location.href=\'pesan-sekarang.html?id=' + rp.id + '\'">' +
              '<span class="catalog-grade-badge">' +
                '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' +
                rp.shortGrade +
              '</span>' +
              '<img src="' + rp.images[0] + '" alt="' + rp.name + '" />' +
            '</div>' +
            '<div class="catalog-card-body">' +
              '<h3 class="catalog-product-title" style="cursor:pointer;" onclick="window.location.href=\'pesan-sekarang.html?id=' + rp.id + '\'">' + rp.name + '</h3>' +
              '<div class="catalog-price-row">' +
                '<span class="catalog-price">' + formatRupiah(getEffectiveCratePrice(rp)) + '</span>' +
                '<span class="catalog-unit">/ ' + rp.unit + '</span>' +
              '</div>' +
              '<p class="catalog-min-order">Asal: ' + rp.origin + '</p>' +
              '<div class="catalog-card-actions">' +
                '<button type="button" class="btn-add-cart-icon" data-rel-cart="' + rp.id + '" title="Tambah ke Keranjang">' +
                  '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="9" y1="9" x2="15" y2="9"/></svg>' +
                '</button>' +
                '<a href="pesan-sekarang.html?id=' + rp.id + '" class="btn btn-primary btn-block btn-booking">Pesan Sekarang</a>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      relatedGrid.querySelectorAll('[data-rel-cart]').forEach(function (btn) {
        if (!isUserLoggedIn()) {
          btn.style.display = 'none';
          return;
        }
        btn.addEventListener('click', function () {
          addToCart(btn.getAttribute('data-rel-cart'), 1, PACKAGING_VARIANTS[0]);
          openCartDrawer();
        });
      });
      if (!isUserLoggedIn()) {
        relatedGrid.querySelectorAll('.btn-booking').forEach(function (a) {
          a.innerHTML = SVG_ICONS.eye + '<span>Lihat Produk</span>';
        });
      }
      renderCatalogPriceDifferentiation();
    }
  }

  // =========================================================================
  // 4B. FITUR RATING (1-5 BINTANG) & ULASAN PRODUK DI HALAMAN DETAIL
  // =========================================================================
  function initProductReviewsSection(product) {
    var tabReviews = document.getElementById('tabReviews');
    if (!tabReviews) return;

    var formContainer = document.getElementById('productReviewFormBox');
    if (!formContainer) {
      formContainer = document.createElement('div');
      formContainer.id = 'productReviewFormBox';
      formContainer.style.cssText = 'background:#f0fdf4; border:1.5px solid #86efac; border-radius:0.9rem; padding:1.1rem 1.25rem; margin-bottom:1.25rem;';
      tabReviews.insertBefore(formContainer, tabReviews.firstChild);
    }

    var liveListContainer = document.getElementById('liveDatabaseReviewsGrid');
    if (!liveListContainer) {
      liveListContainer = document.createElement('div');
      liveListContainer.id = 'liveDatabaseReviewsGrid';
      liveListContainer.className = 'ecom-review-grid';
      liveListContainer.style.marginBottom = '1rem';
      tabReviews.insertBefore(liveListContainer, formContainer.nextSibling);
    }

    var selectedStars = 5;

    function renderReviewForm() {
      if (!isUserLoggedIn()) {
        formContainer.innerHTML =
          '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">' +
            '<div>' +
              '<div style="font-weight:800; color:#14532d; font-size:0.92rem; display:flex; align-items:center; gap:0.4rem;"><span style="color:#f59e0b;">' + SVG_ICONS.star + '</span> <span>Sudah Pernah Membeli ' + escapeHtmlSafe(product.name) + '?</span></div>' +
              '<div style="font-size:0.8rem; color:#166534;">Daftar atau masuk ke akun Anda untuk memberikan rating bintang (1–5) dan ulasan produk.</div>' +
            '</div>' +
            '<a href="../auth/register.html" class="btn btn-primary" style="height:2.4rem; font-size:0.8rem; padding:0 1rem;">Daftar &amp; Beri Ulasan</a>' +
          '</div>';
        return;
      }

      var prof = getLoggedProfile();
      var roleLabel = getUserRole() === 'mitra' ? 'Mitra Grosir / Reseller' : 'Pelanggan Terverifikasi';
      formContainer.innerHTML =
        '<div style="font-weight:800; color:#14532d; font-size:0.95rem; margin-bottom:0.25rem; display:flex; align-items:center; gap:0.4rem;"><span style="color:#f59e0b;">' + SVG_ICONS.star + '</span> <span>Beri Rating &amp; Tulis Ulasan untuk ' + escapeHtmlSafe(product.name) + '</span></div>' +
        '<div style="font-size:0.78rem; color:#166534; margin-bottom:0.75rem;">Mengulas sebagai: <strong>' + escapeHtmlSafe((prof && (prof.nama || prof.name)) || 'Pembeli') + '</strong> (' + roleLabel + ')</div>' +
        '<div style="display:flex; align-items:center; gap:0.45rem; margin-bottom:0.7rem; flex-wrap:wrap;">' +
          '<span style="font-size:0.8rem; font-weight:700; color:#1e293b;">Pilih Rating Bintang:</span>' +
          '<div id="starPickerGroup" style="display:inline-flex; gap:0.25rem;">' +
            [1, 2, 3, 4, 5].map(function (st) {
              return '<button type="button" class="js-star-pick-btn" data-star="' + st + '" style="background:#fff; border:1.5px solid #fcd34d; border-radius:0.45rem; padding:0.25rem 0.55rem; cursor:pointer; font-size:0.88rem; color:' + (st <= selectedStars ? '#f59e0b' : '#cbd5e1') + '; font-weight:800; display:inline-flex; align-items:center; gap:0.25rem;">' + SVG_ICONS.star + ' <span>' + st + '</span></button>';
            }).join('') +
          '</div>' +
          '<span id="starPickerLabel" style="font-size:0.78rem; font-weight:800; color:#b45309; margin-left:0.25rem;">(5/5 - Sangat Memuaskan)</span>' +
        '</div>' +
        '<div style="display:flex; gap:0.6rem; flex-wrap:wrap;">' +
          '<input type="text" id="detailReviewCommentInput" placeholder="Bagikan pengalaman Anda tentang kesegaran mangga, tingkat kemanisan Brix, & kemasan..." style="flex:1; min-width:240px; padding:0.55rem 0.8rem; border:1.5px solid #86efac; border-radius:0.6rem; font-size:0.83rem; background:#fff;" />' +
          '<button type="button" id="btnSubmitDetailReview" class="btn btn-primary" style="height:2.55rem; padding:0 1.2rem; font-size:0.82rem; font-weight:700;">Kirim Rating &amp; Ulasan</button>' +
        '</div>';

      var starLabels = {
        1: '(1/5 - Kurang Memuaskan)',
        2: '(2/5 - Cukup)',
        3: '(3/5 - Lumayan Bagus)',
        4: '(4/5 - Puas & Segar)',
        5: '(5/5 - Sangat Memuaskan)'
      };

      formContainer.querySelectorAll('.js-star-pick-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedStars = parseInt(btn.getAttribute('data-star'), 10) || 5;
          formContainer.querySelectorAll('.js-star-pick-btn').forEach(function (b) {
            var s = parseInt(b.getAttribute('data-star'), 10);
            b.style.color = s <= selectedStars ? '#f59e0b' : '#cbd5e1';
            b.style.background = s <= selectedStars ? '#fffbeb' : '#fff';
          });
          var lbl = document.getElementById('starPickerLabel');
          if (lbl) lbl.textContent = starLabels[selectedStars] || '';
        });
      });

      var submitBtn = document.getElementById('btnSubmitDetailReview');
      if (submitBtn) {
        submitBtn.addEventListener('click', function () {
          var commentEl = document.getElementById('detailReviewCommentInput');
          var commentVal = (commentEl && commentEl.value ? commentEl.value.trim() : '');
          if (commentVal.length < 3) {
            showToast('Mohon isi ulasan minimal 3 karakter.');
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = 'Menyimpan...';
          fetch(API_BASE + '/reviews', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              produk_id: product.produk_id || 1,
              rating: selectedStars,
              komentar: commentVal,
              email: (prof && prof.email) ? prof.email : ''
            })
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Kirim Rating & Ulasan';
              if (res && res.ok) {
                try {
                  var pubRevs = JSON.parse(localStorage.getItem('ugm_public_reviews_v1') || '[]');
                  if (!Array.isArray(pubRevs)) pubRevs = [];
                  pubRevs.unshift({
                    orderCode: 'REV-' + Date.now(),
                    nama_pengulas: (prof && (prof.nama || prof.name)) || 'Pelanggan UGM',
                    role_pengulas: getUserRole() === 'mitra' ? 'Mitra Grosir' : 'Pelanggan Umum',
                    varietas: product.name,
                    rating: selectedStars,
                    komentar: commentVal,
                    tanggal_ulasan: new Date().toISOString().slice(0, 10)
                  });
                  localStorage.setItem('ugm_public_reviews_v1', JSON.stringify(pubRevs.slice(0, 30)));
                } catch (err) {}
                if (commentEl) commentEl.value = '';
                showToast('Ulasan & rating bintang ' + selectedStars + '/5 berhasil ditambahkan ke Testimoni Publik!');
                loadReviewsFromServer();
              } else {
                showToast((res && res.error) || 'Gagal mengirim ulasan');
              }
            })
            .catch(function () {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Kirim Rating & Ulasan';
            });
        });
      }
    }

    function renderCombinedReviews(serverList) {
      var localList = [];
      try {
        var p = JSON.parse(localStorage.getItem('ugm_public_reviews_v1') || '[]');
        if (Array.isArray(p)) localList = p;
      } catch (e) {}

      var combined = [];
      var seen = {};
      localList.forEach(function (rv) {
        if (!rv || !rv.komentar) return;
        var k = (String(rv.nama_pengulas || rv.user_nama || '') + '|' + String(rv.komentar || '')).toLowerCase();
        if (seen[k]) return;
        seen[k] = true;
        combined.push(rv);
      });
      (serverList || []).forEach(function (rv) {
        if (!rv || !rv.komentar) return;
        var k = (String(rv.user_nama || rv.nama_pengulas || '') + '|' + String(rv.komentar || '')).toLowerCase();
        if (seen[k]) return;
        seen[k] = true;
        combined.push(rv);
      });

      if (!combined.length) {
        liveListContainer.innerHTML = '';
        return;
      }
      liveListContainer.innerHTML = combined.map(function (rv) {
        var rNum = Math.max(1, Math.min(5, parseInt(rv.rating, 10) || 5));
        var stars = '★★★★★'.slice(0, rNum) + '☆☆☆☆☆'.slice(0, 5 - rNum);
        var isMitraRev = (rv.user_role === 'mitra') || (String(rv.role_pengulas || '').toLowerCase().indexOf('mitra') !== -1);
        var roleTag = isMitraRev ? 'Mitra Grosir / Reseller' : 'Pelanggan Terverifikasi';
        var rName = rv.user_nama || rv.nama_pengulas || 'Pelanggan UGM';
        return (
          '<div class="ecom-review-card" style="border:1.5px solid #bbf7d0; background:#f0fdf4;">' +
            '<div class="ecom-review-top">' +
              '<div>' +
                '<div class="ecom-reviewer-name">' + escapeHtmlSafe(rName) + '</div>' +
                '<div class="ecom-reviewer-role">' + roleTag + ' • ' + escapeHtmlSafe(rv.varietas || product.name) + '</div>' +
              '</div>' +
              '<div class="ecom-review-stars" style="color:#f59e0b; font-weight:800;">' + stars + ' (' + rNum + '.0)</div>' +
            '</div>' +
            '<p class="ecom-review-text">"' + escapeHtmlSafe(rv.komentar || '') + '"</p>' +
          '</div>'
        );
      }).join('');
    }

    function loadReviewsFromServer() {
      renderCombinedReviews([]);
      fetch(API_BASE + '/reviews', { credentials: 'include' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          var list = (res && Array.isArray(res.reviews)) ? res.reviews : [];
          renderCombinedReviews(list);
        })
        .catch(function () {});
    }

    renderReviewForm();
    loadReviewsFromServer();
  }

  // =========================================================================
  // 5. PAGE 2 CONTROLLER: HALAMAN TRANSAKSI (transaksi.html)
  //    Sisi Kiri: Data Pemesan, Pilih Ekspedisi (Biteship Testing), Midtrans Snap Pop-up
  //    Sisi Kanan: Keterangan Produk & Ringkasan Pembayaran
  // =========================================================================
  function initCheckoutPage() {
    var checkoutRoot = document.getElementById('ecomCheckoutRoot');
    if (!checkoutRoot) return;

    // Wajib Login: jika user belum login, tidak boleh masuk halaman pembelian/transaksi
    if (!isUserLoggedIn()) {
      redirectToLogin();
      return;
    }

    // Isi otomatis profil pembeli dari akun yang sedang login
    var prof = getLoggedProfile();
    if (prof) {
      var nameInp = document.getElementById('buyerName');
      var phoneInp = document.getElementById('buyerPhone');
      var emailInp = document.getElementById('buyerEmail');
      var cityInp = document.getElementById('buyerCity');
      if (nameInp && (prof.nama || prof.name)) nameInp.value = prof.nama || prof.name;
      if (phoneInp && (prof.no_wa || prof.no_hp)) phoneInp.value = prof.no_wa || prof.no_hp;
      if (emailInp && prof.email) emailInp.value = prof.email;
      if (cityInp && prof.kota) cityInp.value = prof.kota;
    }

    var source = getQueryParam('source');
    var paramId = getQueryParam('id');
    var paramQty = parseInt(getQueryParam('qty'), 10) || 1;
    var paramPackId = getQueryParam('pack') || 'peti-10kg';

    var checkoutItems = [];

    if (source === 'cart') {
      checkoutItems = getCart();
    } else if (paramId) {
      var prod = getProduct(paramId);
      var pack = PACKAGING_VARIANTS.find(function (p) { return p.id === paramPackId; }) || PACKAGING_VARIANTS[0];
      var basePrice = getEffectiveCratePrice(prod);
      checkoutItems = [{
        productId: prod.id,
        produk_id: prod.produk_id,
        name: prod.name,
        grade: prod.shortGrade,
        origin: prod.origin,
        brix: prod.brix,
        caliber: prod.caliber,
        harvestBatch: prod.harvestBatch,
        image: prod.images[0],
        packId: pack.id,
        packLabel: pack.label,
        kgPerUnit: pack.kg,
        unitPrice: Math.round(basePrice * pack.priceMultiplier),
        qty: paramQty
      }];
    } else {
      try {
        var savedDirect = JSON.parse(localStorage.getItem(DIRECT_CHECKOUT_KEY) || '[]');
        if (savedDirect.length) {
          checkoutItems = savedDirect;
        } else {
          checkoutItems = getCart();
        }
      } catch (e) {}
    }

    // Auto-fill form pembeli dari profil yang sedang login (tanpa data dummy)
    var loggedProf = getLoggedProfile();
    if (loggedProf) {
      var fnEl = document.getElementById('buyerName');
      var fpEl = document.getElementById('buyerPhone');
      var feEl = document.getElementById('buyerEmail');
      var fcEl = document.getElementById('buyerCity');
      if (fnEl && !fnEl.value && (loggedProf.nama || loggedProf.name)) fnEl.value = loggedProf.nama || loggedProf.name;
      if (fpEl && !fpEl.value && (loggedProf.no_wa || loggedProf.phone)) fpEl.value = loggedProf.no_wa || loggedProf.phone;
      if (feEl && !feEl.value && loggedProf.email) feEl.value = loggedProf.email;
      if (fcEl && !fcEl.value && (loggedProf.kota || loggedProf.city)) fcEl.value = loggedProf.kota || loggedProf.city;
    }

    if (!checkoutItems.length) {
      var listEl = document.getElementById('checkoutItemsList');
      if (listEl) {
        listEl.innerHTML = '<div style="padding:1.5rem;text-align:center;color:#64748b;">Keranjang belanja masih kosong. <a href="index.html" style="color:#16a34a;font-weight:700;">Pilih produk di Katalog →</a></div>';
      }
      return;
    }

    var selectedExpedition = EXPEDITIONS[0];
    var tempModalExpedition = EXPEDITIONS[0];
    var selectedPayment = PAYMENT_METHODS[0];
    var tempModalPayment = PAYMENT_METHODS[0];
    var selectedCategory = 'Grade A (Supermarket & Ritel Modern)';
    var isDropshipper = false;

    // Helper: Ambil 2 item saja untuk ditampilkan di halaman utama (pastikan item terpilih selalu tampil)
    function getTwoPreviewItems(fullList, currentSelected) {
      if (fullList.length <= 2) return fullList;
      var firstTwo = [fullList[0], fullList[1]];
      var inFirstTwo = firstTwo.some(function (x) { return x.id === currentSelected.id; });
      if (inFirstTwo) {
        return firstTwo;
      }
      return [currentSelected, fullList[0]];
    }

    // 1. Opsi Dropshipper Toggle
    var dropshipCheckbox = document.getElementById('isDropshipperCheckbox');
    var dropshipBox = document.getElementById('dropshipBox');
    if (dropshipCheckbox && dropshipBox) {
      dropshipCheckbox.addEventListener('change', function () {
        isDropshipper = !!dropshipCheckbox.checked;
        dropshipBox.classList.toggle('active', isDropshipper);
        renderCheckoutSummary();
      });
    }

    // 2. Kategori Produk Chips & Pesan untuk Penjual
    var catChips = document.querySelectorAll('#checkoutCategoryChips .checkout-cat-btn');
    catChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        catChips.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        selectedCategory = btn.getAttribute('data-cat-val') || 'Grade A (Supermarket & Ritel Modern)';
        renderCheckoutSummary();
      });
    });

    var sellerNotesInput = document.getElementById('buyerNotes');
    if (sellerNotesInput) {
      sellerNotesInput.addEventListener('input', function () {
        renderCheckoutSummary();
      });
    }

    // 3. Render 2 Expedition Options di Halaman Utama + Live Tarif Biteship Testing API
    var expListEl = document.getElementById('checkoutExpeditionList');
    var biteshipSubEl = document.getElementById('biteshipRouteSubtitle');
    var postalInputEl = document.getElementById('buyerPostalCode');
    var cityInputEl = document.getElementById('buyerCity');

    function getShippingCostForExp(exp, units10Kg) {
      if (typeof exp.exactPrice === 'number') return exp.exactPrice;
      return (exp.ratePer10Kg || 0) * units10Kg;
    }

    function loadBiteshipLiveRates() {
      var kodePos = (postalInputEl && postalInputEl.value ? postalInputEl.value.trim() : '12710').replace(/\D/g, '');
      if (kodePos.length !== 5) return;

      var totalKg = 0;
      var subtotalProd = 0;
      checkoutItems.forEach(function (item) {
        totalKg += (item.kgPerUnit || 10) * item.qty;
        subtotalProd += item.unitPrice * item.qty;
      });

      if (biteshipSubEl) {
        biteshipSubEl.textContent = '🔄 Mengambil tarif live Biteship Testing Mode untuk kode pos ' + kodePos + ' (' + totalKg + ' Kg)...';
      }

      fetch(API_BASE + '/biteship/rates', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination_postal_code: kodePos,
          weight_kg: totalKg,
          total_value: subtotalProd,
          couriers: 'jne,sicepat,jnt'
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.ok || !Array.isArray(res.tarif) || !res.tarif.length) {
            if (biteshipSubEl) {
              biteshipSubEl.textContent = 'Tarif estimasi armada (Kode Pos: ' + kodePos + ')';
            }
            return;
          }
          EXPEDITIONS = res.tarif.map(function (t) {
            return {
              id: t.id,
              company: t.company,
              type: t.type,
              name: t.name,
              badge: t.badge,
              eta: t.eta,
              exactPrice: Number(t.price || 0),
              ratePer10Kg: Number(t.price || 0)
            };
          });
          // Selalu sertakan opsi Ambil di Lokasi Mitra (Gratis Ongkir • COD) di posisi ke-2 untuk User & Mitra
          EXPEDITIONS.splice(Math.min(1, EXPEDITIONS.length), 0, PICKUP_MITRA_OPTION);
          var stillExists = EXPEDITIONS.find(function (x) { return x.id === selectedExpedition.id; });
          selectedExpedition = stillExists || EXPEDITIONS[0];
          tempModalExpedition = selectedExpedition;

          if (biteshipSubEl) {
            biteshipSubEl.textContent = '🟢 Live Biteship Testing Mode: Indramayu (45216) → ' + (res.destination || ('Kode Pos ' + kodePos)) + ' • ' + EXPEDITIONS.length + ' layanan kurir tersedia.';
          }
          var openBtn = document.getElementById('openExpeditionModalBtn');
          if (openBtn) {
            openBtn.textContent = 'Lihat Semua (' + EXPEDITIONS.length + ' Kurir Biteship) →';
          }
          renderExpeditionOptions();
          renderCheckoutSummary();
        })
        .catch(function () {});
    }

    if (postalInputEl) {
      postalInputEl.addEventListener('change', loadBiteshipLiveRates);
      postalInputEl.addEventListener('keyup', function () {
        if ((postalInputEl.value || '').replace(/\D/g, '').length === 5) {
          loadBiteshipLiveRates();
        }
      });
    }

    document.querySelectorAll('.js-postal-preset').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kp = btn.getAttribute('data-postal') || '12710';
        var ct = btn.getAttribute('data-city') || '';
        if (postalInputEl) postalInputEl.value = kp;
        if (cityInputEl && ct) cityInputEl.value = ct;
        loadBiteshipLiveRates();
        showToast('<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:-2px;margin-right:4px;"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>Kode pos testing diubah ke ' + kp + ' (' + ct + ')');
      });
    });

    function renderExpeditionOptions() {
      if (!expListEl) return;
      var totalKg = checkoutItems.reduce(function (sum, item) {
        return sum + ((item.kgPerUnit || 10) * item.qty);
      }, 0);
      var units10Kg = Math.max(1, Math.ceil(totalKg / 10));

      var visibleExps = getTwoPreviewItems(EXPEDITIONS, selectedExpedition);

      expListEl.innerHTML = visibleExps.map(function (exp) {
        var isSelected = exp.id === selectedExpedition.id;
        var cost = getShippingCostForExp(exp, units10Kg);
        return (
          '<label class="option-radio-card ' + (isSelected ? 'selected' : '') + '" data-exp-id="' + exp.id + '">' +
            '<div class="option-radio-left">' +
              '<input type="radio" name="expedition" value="' + exp.id + '" ' + (isSelected ? 'checked' : '') + ' />' +
              '<div>' +
                '<div class="option-title">' +
                  '<span>' + exp.name + '</span>' +
                  '<span class="badge badge-green" style="font-size:0.68rem; padding:0.1rem 0.5rem;">' + exp.badge + '</span>' +
                '</div>' +
                '<div class="option-desc">' + exp.eta + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="option-price-tag">' + (cost === 0 ? 'GRATIS' : formatRupiah(cost)) + '</div>' +
          '</label>'
        );
      }).join('');

      expListEl.querySelectorAll('.option-radio-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var eid = card.getAttribute('data-exp-id');
          selectedExpedition = EXPEDITIONS.find(function (x) { return x.id === eid; }) || EXPEDITIONS[0];
          renderExpeditionOptions();
          renderCheckoutSummary();
        });
      });
    }

    // Pop-up Modal Pilih Ekspedisi Lengkap
    var expModal = document.getElementById('expeditionPickerModal');
    var expModalList = document.getElementById('modalExpeditionFullList');
    var openExpModalBtn = document.getElementById('openExpeditionModalBtn');
    var closeExpModalBtn = document.getElementById('closeExpeditionModalBtn');
    var cancelExpModalBtn = document.getElementById('cancelExpeditionModalBtn');
    var applyExpModalBtn = document.getElementById('applyExpeditionModalBtn');

    function renderModalExpeditionList() {
      if (!expModalList) return;
      var totalKg = checkoutItems.reduce(function (sum, item) {
        return sum + ((item.kgPerUnit || 10) * item.qty);
      }, 0);
      var units10Kg = Math.max(1, Math.ceil(totalKg / 10));

      expModalList.innerHTML = EXPEDITIONS.map(function (exp) {
        var isSelected = exp.id === tempModalExpedition.id;
        var cost = getShippingCostForExp(exp, units10Kg);
        return (
          '<label class="option-radio-card ' + (isSelected ? 'selected' : '') + '" data-modal-exp-id="' + exp.id + '">' +
            '<div class="option-radio-left">' +
              '<input type="radio" name="modal_expedition" value="' + exp.id + '" ' + (isSelected ? 'checked' : '') + ' />' +
              '<div>' +
                '<div class="option-title">' +
                  '<span>' + exp.name + '</span>' +
                  '<span class="badge badge-green" style="font-size:0.68rem; padding:0.1rem 0.5rem;">' + exp.badge + '</span>' +
                '</div>' +
                '<div class="option-desc">' + exp.eta + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="option-price-tag">' + (cost === 0 ? 'GRATIS' : formatRupiah(cost)) + '</div>' +
          '</label>'
        );
      }).join('');

      expModalList.querySelectorAll('.option-radio-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var eid = card.getAttribute('data-modal-exp-id');
          tempModalExpedition = EXPEDITIONS.find(function (x) { return x.id === eid; }) || EXPEDITIONS[0];
          renderModalExpeditionList();
        });
      });
    }

    function closeExpModal() {
      if (expModal) expModal.classList.remove('is-open');
    }

    if (openExpModalBtn && expModal) {
      openExpModalBtn.addEventListener('click', function () {
        tempModalExpedition = selectedExpedition;
        renderModalExpeditionList();
        expModal.classList.add('is-open');
      });
    }
    if (closeExpModalBtn) closeExpModalBtn.addEventListener('click', closeExpModal);
    if (cancelExpModalBtn) cancelExpModalBtn.addEventListener('click', closeExpModal);
    if (expModal) {
      expModal.addEventListener('click', function (e) {
        if (e.target === expModal) closeExpModal();
      });
    }
    if (applyExpModalBtn) {
      applyExpModalBtn.addEventListener('click', function () {
        selectedExpedition = tempModalExpedition;
        renderExpeditionOptions();
        renderCheckoutSummary();
        closeExpModal();
        showToast('✓ Opsi pengiriman diubah ke: ' + selectedExpedition.name);
      });
    }

    // 4. Render 2 Payment Methods di Halaman Utama + Pop-up Modal "Lihat Semua"
    var payListEl = document.getElementById('checkoutPaymentList');
    function renderPaymentOptions() {
      if (!payListEl) return;
      var visiblePays = getTwoPreviewItems(PAYMENT_METHODS, selectedPayment);

      payListEl.innerHTML = visiblePays.map(function (pay) {
        var isSelected = pay.id === selectedPayment.id;
        return (
          '<label class="option-radio-card ' + (isSelected ? 'selected' : '') + '" data-pay-id="' + pay.id + '">' +
            '<div class="option-radio-left">' +
              '<input type="radio" name="payment_method" value="' + pay.id + '" ' + (isSelected ? 'checked' : '') + ' />' +
              '<div>' +
                '<div class="option-title">' +
                  '<span>' + pay.name + '</span>' +
                  '<span class="badge badge-green" style="font-size:0.68rem; padding:0.1rem 0.5rem;">' + pay.badge + '</span>' +
                '</div>' +
                '<div class="option-desc">' + pay.desc + '</div>' +
              '</div>' +
            '</div>' +
          '</label>'
        );
      }).join('');

      payListEl.querySelectorAll('.option-radio-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var pid = card.getAttribute('data-pay-id');
          selectedPayment = PAYMENT_METHODS.find(function (x) { return x.id === pid; }) || PAYMENT_METHODS[0];
          renderPaymentOptions();
        });
      });
    }

    // Pop-up Modal Pilih Metode Pembayaran Lengkap
    var payModal = document.getElementById('paymentPickerModal');
    var payModalList = document.getElementById('modalPaymentFullList');
    var openPayModalBtn = document.getElementById('openPaymentModalBtn');
    var closePayModalBtn = document.getElementById('closePaymentModalBtn');
    var cancelPayModalBtn = document.getElementById('cancelPaymentModalBtn');
    var applyPayModalBtn = document.getElementById('applyPaymentModalBtn');

    function renderModalPaymentList() {
      if (!payModalList) return;
      payModalList.innerHTML = PAYMENT_METHODS.map(function (pay) {
        var isSelected = pay.id === tempModalPayment.id;
        return (
          '<label class="option-radio-card ' + (isSelected ? 'selected' : '') + '" data-modal-pay-id="' + pay.id + '">' +
            '<div class="option-radio-left">' +
              '<input type="radio" name="modal_payment" value="' + pay.id + '" ' + (isSelected ? 'checked' : '') + ' />' +
              '<div>' +
                '<div class="option-title">' +
                  '<span>' + pay.name + '</span>' +
                  '<span class="badge badge-green" style="font-size:0.68rem; padding:0.1rem 0.5rem;">' + pay.badge + '</span>' +
                '</div>' +
                '<div class="option-desc">' + pay.desc + '</div>' +
              '</div>' +
            '</div>' +
          '</label>'
        );
      }).join('');

      payModalList.querySelectorAll('.option-radio-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var pid = card.getAttribute('data-modal-pay-id');
          tempModalPayment = PAYMENT_METHODS.find(function (x) { return x.id === pid; }) || PAYMENT_METHODS[0];
          renderModalPaymentList();
        });
      });
    }

    function closePayModal() {
      if (payModal) payModal.classList.remove('is-open');
    }

    if (openPayModalBtn && payModal) {
      openPayModalBtn.addEventListener('click', function () {
        tempModalPayment = selectedPayment;
        renderModalPaymentList();
        payModal.classList.add('is-open');
      });
    }
    if (closePayModalBtn) closePayModalBtn.addEventListener('click', closePayModal);
    if (cancelPayModalBtn) cancelPayModalBtn.addEventListener('click', closePayModal);
    if (payModal) {
      payModal.addEventListener('click', function (e) {
        if (e.target === payModal) closePayModal();
      });
    }
    if (applyPayModalBtn) {
      applyPayModalBtn.addEventListener('click', function () {
        selectedPayment = tempModalPayment;
        renderPaymentOptions();
        closePayModal();
        showToast('✓ Metode pembayaran diubah ke: ' + selectedPayment.name);
      });
    }

    // 5. Render Product Info & Cost Summary (Sisi Kanan)
    var prodListEl = document.getElementById('checkoutProductList');
    var specBoxEl = document.getElementById('checkoutProductSpecs');

    function renderCheckoutSummary() {
      if (!prodListEl) return;

      var subtotalProducts = 0;
      var totalQty = 0;
      var totalKg = 0;

      prodListEl.innerHTML = checkoutItems.map(function (item, idx) {
        var fullProd = getProduct(item.productId);
        var lineSubtotal = item.unitPrice * item.qty;
        var lineKg = (item.kgPerUnit || 10) * item.qty;
        subtotalProducts += lineSubtotal;
        totalQty += item.qty;
        totalKg += lineKg;

        return (
          '<div class="checkout-product-item">' +
            '<img src="' + item.image + '" alt="' + item.name + '" class="checkout-product-img" />' +
            '<div class="checkout-product-details">' +
              '<div class="checkout-product-name">' + item.name + '</div>' +
              '<div class="checkout-product-meta">' +
                '<span class="checkout-meta-pill">✓ ' + (item.grade || fullProd.shortGrade) + '</span>' +
                '<span class="checkout-meta-pill">' + item.packLabel + '</span>' +
                '<span class="checkout-meta-pill">' + lineKg + ' Kg</span>' +
              '</div>' +
              '<div class="checkout-product-bottom">' +
                '<div class="checkout-mini-qty">' +
                  '<button type="button" class="checkout-mini-btn" data-trx-dec="' + idx + '">−</button>' +
                  '<span style="font-size:0.85rem; font-weight:700; min-width:1.6rem; text-align:center;">' + item.qty + '</span>' +
                  '<button type="button" class="checkout-mini-btn" data-trx-inc="' + idx + '">+</button>' +
                '</div>' +
                '<div class="checkout-item-price">' + formatRupiah(lineSubtotal) + '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      // Bind qty buttons on right side
      prodListEl.querySelectorAll('[data-trx-dec]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = parseInt(btn.getAttribute('data-trx-dec'), 10);
          if (checkoutItems[i].qty > 1) {
            checkoutItems[i].qty--;
            if (source === 'cart') saveCart(checkoutItems);
            renderExpeditionOptions();
            renderCheckoutSummary();
          }
        });
      });

      prodListEl.querySelectorAll('[data-trx-inc]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = parseInt(btn.getAttribute('data-trx-inc'), 10);
          checkoutItems[i].qty++;
          if (source === 'cart') saveCart(checkoutItems);
          renderExpeditionOptions();
          renderCheckoutSummary();
        });
      });

      // Render Keterangan Spesifikasi Produk on Right Side
      var primaryProd = getProduct(checkoutItems[0].productId);
      var currentNotes = sellerNotesInput ? (sellerNotesInput.value || '').trim() : '';
      if (specBoxEl) {
        specBoxEl.innerHTML =
          '<div class="checkout-prod-spec-title">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>' +
            '<span>Keterangan & Spesifikasi Produk</span>' +
          '</div>' +
          '<div class="checkout-prod-spec-grid">' +
            '<div><strong>Kategori:</strong> ' + selectedCategory + '</div>' +
            '<div><strong>Asal Sentra:</strong> ' + primaryProd.origin + '</div>' +
            '<div><strong>Kadar Manis:</strong> ' + primaryProd.brix + '</div>' +
            '<div><strong>Total Berat:</strong> ' + totalKg + ' Kg (' + totalQty + ' Kemasan)</div>' +
            '<div><strong>Status Kirim:</strong> ' + (isDropshipper ? 'Dropshipper Aktif' : 'Reguler Resmi UGM') + '</div>' +
            '<div><strong>Pesan Penjual:</strong> ' + (currentNotes ? currentNotes : 'Standar QC Kebun') + '</div>' +
          '</div>';
      }

      // Cost Breakdown
      var units10Kg = Math.max(1, Math.ceil(totalKg / 10));
      var shippingCost = getShippingCostForExp(selectedExpedition, units10Kg);
      var wholesaleDisc = totalQty >= 5 ? (15000 * totalQty) : 0;
      var serviceFee = 5000;
      var grandTotal = subtotalProducts - wholesaleDisc + shippingCost + serviceFee;

      var setTxt = function (id, val) {
        var el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setTxt('summarySubtotalProd', formatRupiah(subtotalProducts));
      setTxt('summaryWeightLabel', '(' + totalQty + ' Item • ' + totalKg + ' Kg)');
      setTxt('summaryExpName', selectedExpedition.name.split('(')[0].trim());
      setTxt('summaryDiscountVal', wholesaleDisc > 0 ? ('- ' + formatRupiah(wholesaleDisc)) : 'Rp 0');
      setTxt('summaryShippingVal', shippingCost === 0 ? 'GRATIS' : formatRupiah(shippingCost));
      setTxt('summaryServiceVal', formatRupiah(serviceFee));
      setTxt('summaryDropshipVal', isDropshipper ? 'Rp 0 (Aktif - Gratis)' : 'Rp 0');
      setTxt('summaryGrandTotal', formatRupiah(grandTotal));
    }

    renderExpeditionOptions();
    renderPaymentOptions();
    renderCheckoutSummary();
    loadBiteshipLiveRates();

    // Form Submit Handler -> Process Transaction via Midtrans Snap Sandbox & Biteship Testing Mode
    var form = document.getElementById('checkoutOrderForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();

        if (!isUserLoggedIn()) {
          showToast('🔒 Silakan login terlebih dahulu untuk melakukan pembelian.');
          setTimeout(redirectToLogin, 700);
          return;
        }

        var buyerName = (document.getElementById('buyerName').value || '').trim();
        var buyerPhone = (document.getElementById('buyerPhone').value || '').trim();
        var buyerEmail = (document.getElementById('buyerEmail').value || '').trim();
        var buyerCity = (document.getElementById('buyerCity').value || '').trim();
        var buyerPostalCode = ((document.getElementById('buyerPostalCode') ? document.getElementById('buyerPostalCode').value : '12710') || '12710').replace(/\D/g, '') || '12710';
        var buyerAddress = (document.getElementById('buyerAddress').value || '').trim();
        var buyerNotes = (document.getElementById('buyerNotes').value || '').trim();

        var dropshipNameEl = document.getElementById('dropshipSenderName');
        var dropshipPhoneEl = document.getElementById('dropshipSenderPhone');
        var dropshipName = dropshipNameEl ? dropshipNameEl.value.trim() : '';
        var dropshipPhone = dropshipPhoneEl ? dropshipPhoneEl.value.trim() : '';

        if (!buyerName || !buyerPhone || !buyerCity || !buyerAddress) {
          showToast('Mohon lengkapi Nama, Nomor WhatsApp, Kota, dan Alamat Pengiriman.');
          return;
        }

        if (isDropshipper && (!dropshipName || !dropshipPhone)) {
          showToast('Mohon isi Nama Pengirim dan Nomor Telepon Dropshipper.');
          return;
        }

        // Calculate totals
        var subtotalProducts = 0;
        var totalQty = 0;
        var totalKg = 0;
        checkoutItems.forEach(function (item) {
          subtotalProducts += item.unitPrice * item.qty;
          totalQty += item.qty;
          totalKg += (item.kgPerUnit || 10) * item.qty;
        });

        if (getUserRole() === 'user' && totalKg > 19) {
          showUserMaxWeightModal(totalKg);
          return;
        }

        var units10Kg = Math.max(1, Math.ceil(totalKg / 10));
        var shippingCost = getShippingCostForExp(selectedExpedition, units10Kg);
        var wholesaleDisc = totalQty >= 5 ? (15000 * totalQty) : 0;
        var serviceFee = 5000;
        var grandTotal = subtotalProducts - wholesaleDisc + shippingCost + serviceFee;

        var invoiceNo = 'INV-UGM-' + new Date().getFullYear() + String(new Date().getMonth() + 1).padStart(2, '0') + '-' + Math.floor(10000 + Math.random() * 90000);
        var now = new Date();
        var pad2 = function (n) { return String(n).padStart(2, '0'); };
        var nowShort = pad2(now.getDate()) + '/' + pad2(now.getMonth() + 1) + '/' + now.getFullYear() + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());

        // Payload struk yang disimpan ke server agar dapat dicetak dari perangkat Mitra (beda device)
        var receiptPayload = {
          invoiceNo: invoiceNo,
          createdAt: nowShort,
          buyerName: buyerName,
          buyerPhone: buyerPhone,
          buyerEmail: buyerEmail,
          buyerCity: buyerCity + ' (' + buyerPostalCode + ')',
          buyerAddress: buyerAddress,
          category: selectedCategory,
          buyerNotes: buyerNotes,
          isDropshipper: isDropshipper,
          dropshipName: dropshipName,
          dropshipPhone: dropshipPhone,
          expedition: selectedExpedition.name,
          paymentMethod: 'Midtrans Snap Sandbox',
          items: checkoutItems,
          subtotalProducts: subtotalProducts,
          wholesaleDisc: wholesaleDisc,
          shippingCost: shippingCost,
          serviceFee: serviceFee,
          totalKg: totalKg,
          grandTotal: grandTotal
        };

        var currentSnapData = {
          token: '',
          order_id: '',
          pesanan_id: 0,
          pembayaran_id: 0,
          is_paid: false,
          resi: '',
          biteship_order_id: '',
          status_biteship: 'confirmed',
          status_pesanan: 'Menunggu Pembayaran',
          payment_channel: '',
          payment_account: ''
        };

        function getShortCourierLabel(exp) {
          var raw = String((exp && (exp.company || exp.name || exp.id)) || '').toLowerCase();
          if (raw.indexOf('jnt') !== -1 || raw.indexOf('j&t') !== -1) return 'J&T';
          if (raw.indexOf('jne') !== -1) return 'JNE';
          if (raw.indexOf('sicepat') !== -1) return 'SiCepat';
          if (raw.indexOf('anteraja') !== -1) return 'AnterAja';
          if (raw.indexOf('pos') !== -1) return 'POS';
          if (raw.indexOf('tiki') !== -1) return 'TIKI';
          if (raw.indexOf('ninja') !== -1) return 'Ninja';
          if (raw.indexOf('lion') !== -1) return 'Lion';
          if (raw.indexOf('ambil') !== -1 || raw.indexOf('pickup') !== -1 || raw.indexOf('mitra') !== -1) return 'Ambil di Mitra';
          if (raw.indexOf('reefer') !== -1 || raw.indexOf('ugm') !== -1) return 'UGM';
          return String((exp && exp.company) || (exp && exp.name) || 'Kurir').split(/[\s—-]+/)[0].toUpperCase();
        }

        function maskAccountShow3Digits(numStr) {
          var clean = String(numStr || '').replace(/\s+/g, '');
          if (!clean) return '';
          if (clean.length <= 3) return clean;
          return '*'.repeat(clean.length - 3) + clean.slice(-3);
        }

        function captureSnapPaymentInfo(result) {
          if (!result || typeof result !== 'object') return;
          var pType = String(result.payment_type || '').toLowerCase();
          var bank = '';
          var accNum = '';
          if (Array.isArray(result.va_numbers) && result.va_numbers.length > 0) {
            bank = String(result.va_numbers[0].bank || '').toUpperCase();
            accNum = String(result.va_numbers[0].va_number || '');
            currentSnapData.payment_channel = (bank ? (bank + ' VA') : 'Bank Transfer VA');
            currentSnapData.payment_account = accNum;
          } else if (result.permata_va_number) {
            currentSnapData.payment_channel = 'PERMATA VA';
            currentSnapData.payment_account = String(result.permata_va_number);
          } else if (result.bill_key) {
            currentSnapData.payment_channel = 'MANDIRI VA';
            currentSnapData.payment_account = String(result.bill_key);
          } else if (result.masked_card) {
            currentSnapData.payment_channel = 'Kartu Kredit/Debit';
            currentSnapData.payment_account = String(result.masked_card);
          } else if (pType === 'qris' || pType === 'gopay' || pType === 'shopeepay') {
            currentSnapData.payment_channel = pType.toUpperCase();
            currentSnapData.payment_account = '';
          } else if (pType === 'cstore') {
            currentSnapData.payment_channel = String(result.store || 'Gerai Retail').toUpperCase();
            currentSnapData.payment_account = String(result.payment_code || '');
          } else if (pType) {
            currentSnapData.payment_channel = pType.replace(/_/g, ' ').toUpperCase();
          }
        }

        function showInvoiceSuccessModal() {
          var modal = document.getElementById('trxSuccessModal');
          var modalBody = document.getElementById('trxModalContent');
          if (!modal || !modalBody) return;

          // Sinkronkan transaksi terbaru ke localStorage Admin, Mitra, & User agar langsung tampil real-time
          try {
            var varSummary = checkoutItems.map(function (it) { return it.name; }).join(', ') || 'Mangga Grade A';
            var cratesEst = Math.max(1, Math.ceil(totalKg / 10));
            var fleetLabel = selectedExpedition.name.split('(')[0].trim() + (currentSnapData.resi ? (' • Resi: ' + currentSnapData.resi) : '');

            // 1. Sync ke Dashboard Admin (ugm_gajah_madu_admin_v1)
            var admRaw = localStorage.getItem('ugm_gajah_madu_admin_v1');
            if (admRaw) {
              var admState = JSON.parse(admRaw);
              if (admState && Array.isArray(admState.shipments)) {
                admState.shipments = admState.shipments.filter(function (s) { return s && s.id !== invoiceNo; });
                admState.shipments.unshift({
                  id: invoiceNo,
                  no_invoice: invoiceNo,
                  pesanan_id: currentSnapData.pesanan_id || 0,
                  mitra: buyerName,
                  destination: buyerAddress + ', ' + buyerCity,
                  varietyName: varSummary,
                  crates: cratesEst,
                  jumlah_kg: totalKg,
                  fleet: fleetLabel,
                  resi: currentSnapData.resi || '',
                  totalValue: grandTotal,
                  potongan_admin: Math.round(grandTotal * 0.10),
                  keuntungan_mitra: Math.round(grandTotal * 0.90),
                  status: 'transit',
                  updatedAt: nowShort
                });
              }
              if (admState && Array.isArray(admState.autoLedger)) {
                admState.autoLedger = admState.autoLedger.filter(function (l) { return l && l.id !== ('AUTO-' + invoiceNo); });
                admState.autoLedger.unshift({
                  id: 'AUTO-' + invoiceNo,
                  timestamp: nowShort,
                  category: 'penjualan',
                  description: 'Transaksi baru #' + invoiceNo + ' dari ' + buyerName + ' (' + totalKg + ' Kg ' + varSummary + ')',
                  amountText: '+ ' + formatRupiah(grandTotal),
                  isPositive: true,
                  trigger: 'Checkout & MidtransAPI'
                });
              }
              localStorage.setItem('ugm_gajah_madu_admin_v1', JSON.stringify(admState));
            }

            // 2. Sync ke Dashboard Mitra (ugm_gajah_madu_mitra_crud_v1)
            var mtrRaw = localStorage.getItem('ugm_gajah_madu_mitra_crud_v1');
            if (mtrRaw) {
              var mtrState = JSON.parse(mtrRaw);
              if (mtrState && Array.isArray(mtrState.poList)) {
                mtrState.poList = mtrState.poList.filter(function (p) { return p && p.id !== invoiceNo; });
                mtrState.poList.unshift({
                  id: invoiceNo,
                  dbId: currentSnapData.pesanan_id || 0,
                  buyerName: buyerName,
                  destination: buyerAddress + ', ' + buyerCity,
                  variety: varSummary,
                  crates: cratesEst,
                  unitPrice: Math.round(grandTotal / cratesEst),
                  totalPrice: grandTotal,
                  schedule: nowShort,
                  fleet: fleetLabel,
                  resi: currentSnapData.resi || '',
                  status: 'Dikirim'
                });
                localStorage.setItem('ugm_gajah_madu_mitra_crud_v1', JSON.stringify(mtrState));
              }
            }
          } catch (syncErr) {}

          var formatNumOnly = function (n) {
            return Number(n || 0).toLocaleString('id-ID');
          };

          var strukItemsHtml = checkoutItems.map(function (it) {
            var itemSub = it.unitPrice * it.qty;
            return '<div class="alfa-item">' +
              '<div class="alfa-item-name">' + it.name + ' (' + it.packLabel + ')</div>' +
              '<div class="alfa-row">' +
                '<span>&nbsp;&nbsp;' + it.qty + ' x ' + formatNumOnly(it.unitPrice) + '</span>' +
                '<span>' + formatNumOnly(itemSub) + '</span>' +
              '</div>' +
            '</div>';
          }).join('');

          var wholesaleStrukRow = wholesaleDisc > 0
            ? '<div class="alfa-row"><span>Potongan Grosir</span><span>-' + formatNumOnly(wholesaleDisc) + '</span></div>'
            : '';

          var dropshipStrukRow = isDropshipper
            ? '<div class="alfa-meta-line">Drp : ' + dropshipName + ' (' + dropshipPhone + ')</div>'
            : '';

          var expShort = selectedExpedition.name.split('(')[0].trim();

          var expAbbr = getShortCourierLabel(selectedExpedition);
          var isPickupMode = (expAbbr === 'Ambil di Mitra' || (selectedExpedition && selectedExpedition.company === 'pickup'));
          var isCashCod = (
            String((selectedPayment && selectedPayment.id) || '').toLowerCase().indexOf('cod') !== -1 ||
            String((selectedPayment && selectedPayment.name) || '').toLowerCase().indexOf('tunai') !== -1
          );
          var payChannelLabel = currentSnapData.payment_channel || (selectedPayment ? selectedPayment.name : 'Transfer Online');
          var maskedAcc = maskAccountShow3Digits(currentSnapData.payment_account);

          var paymentDetailRowsHtml = '';
          if (isCashCod) {
            paymentDetailRowsHtml =
              '<div class="alfa-row"><span>Metode</span><span>Tunai (COD Mitra)</span></div>' +
              '<div class="alfa-row"><span>Kembalian</span><span>Diatur Admin saat ambil</span></div>';
          } else {
            paymentDetailRowsHtml =
              '<div class="alfa-row"><span>Via</span><span>' + escapeHtmlSafe(payChannelLabel) + '</span></div>' +
              (maskedAcc ? '<div class="alfa-row"><span>No. Rek/VA</span><span>' + escapeHtmlSafe(maskedAcc) + '</span></div>' : '');
          }

          var resiRowHtml = isPickupMode
            ? ''
            : '<div class="alfa-row"><span>No. Resi</span><span id="strukResiText">' + (currentSnapData.resi || 'Menunggu Lunas') + '</span></div>';

          var deliveryFooterHtml = isPickupMode
            ? '<div>Ambil : Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273</div>'
            : '<div>Kirim : ' + escapeHtmlSafe(buyerAddress) + ', ' + escapeHtmlSafe(buyerCity) + ' (' + escapeHtmlSafe(buyerPostalCode) + ')</div>';

          var statusStrukLabel = isCashCod
            ? 'BAYAR TUNAI DI MITRA'
            : (currentSnapData.is_paid ? 'LUNAS' : 'MENUNGGU BAYAR');

          // HTML Struk 58mm Ringkas & Rapi (Digital Preview untuk Pembeli)
          var receipt58mmHtml =
            '<div class="alfa-receipt-paper">' +
              '<div class="alfa-header">' +
                '<img src="../gallery/logo-gajah-madu.png" alt="Logo Gajah Madu" class="alfa-logo" />' +
                '<div class="alfa-brand">UGM GAJAH MADU</div>' +
                '<div class="alfa-sub">PUSAT MANGGA SEGAR &amp; GROSIR</div>' +
                '<div class="alfa-sub">WA: +62 812-3456-7890</div>' +
              '</div>' +
              '<div class="alfa-divider-double">================================</div>' +
              '<div class="alfa-meta">' +
                '<div class="alfa-meta-line">No  : ' + invoiceNo + '</div>' +
                '<div class="alfa-meta-line">Tgl : ' + nowShort + '</div>' +
                '<div class="alfa-meta-line">Plg : ' + escapeHtmlSafe(buyerName) + '</div>' +
                '<div class="alfa-meta-line">Sts : <b id="strukPayStatusText">' + statusStrukLabel + '</b></div>' +
                dropshipStrukRow +
              '</div>' +
              '<div class="alfa-divider-single">--------------------------------</div>' +
              '<div class="alfa-items-list">' +
                strukItemsHtml +
              '</div>' +
              '<div class="alfa-divider-single">--------------------------------</div>' +
              '<div class="alfa-totals">' +
                '<div class="alfa-row"><span>Subtotal (' + totalKg + ' Kg)</span><span>' + formatNumOnly(subtotalProducts) + '</span></div>' +
                wholesaleStrukRow +
                '<div class="alfa-row"><span>Ongkir (' + escapeHtmlSafe(expAbbr) + ')</span><span>' + (shippingCost === 0 ? 'GRATIS' : formatNumOnly(shippingCost)) + '</span></div>' +
                '<div class="alfa-row"><span>Layanan &amp; QC</span><span>' + formatNumOnly(serviceFee) + '</span></div>' +
              '</div>' +
              '<div class="alfa-divider-single">--------------------------------</div>' +
              '<div class="alfa-grand">' +
                '<div class="alfa-row alfa-bold"><span>TOTAL HARGA</span><span>Rp ' + formatNumOnly(grandTotal) + '</span></div>' +
                paymentDetailRowsHtml +
                resiRowHtml +
              '</div>' +
              '<div class="alfa-divider-double">================================</div>' +
              '<div class="alfa-footer-meta">' +
                deliveryFooterHtml +
                (buyerNotes ? '<div>Pesan : ' + escapeHtmlSafe(buyerNotes) + '</div>' : '') +
              '</div>' +
              '<div class="alfa-divider-single">--------------------------------</div>' +
              '<div class="alfa-footer">' +
                '<div>TERIMA KASIH ATAS KUNJUNGAN</div>' +
                '<div>SELAMAT BELANJA KEMBALI</div>' +
                '<div>GARANSI MUTU MANGGA 100%</div>' +
              '</div>' +
            '</div>';

          modalBody.innerHTML =
            '<div class="no-print" style="text-align:center; margin-bottom:0.75rem;">' +
              '<div id="modalTopStatusBadge" style="display:inline-flex; align-items:center; gap:0.45rem; background:' + ((currentSnapData.is_paid || isCashCod) ? '#dcfce7' : '#fef9c3') + '; color:' + ((currentSnapData.is_paid || isCashCod) ? '#15803d' : '#a16207') + '; padding:0.35rem 0.85rem; border-radius:999px; font-size:0.8rem; font-weight:700;">' +
                (isCashCod
                  ? (SVG_ICONS.check + ' <span>Pesanan COD Tercatat — Silakan Bayar Tunai di Lokasi Mitra</span>')
                  : (currentSnapData.is_paid
                    ? (SVG_ICONS.check + ' <span>' + (isPickupMode ? 'Pembayaran Lunas — Siap Diambil di Lokasi Mitra' : 'Pembayaran Lunas &amp; No. Resi Aktif') + '</span>')
                    : (SVG_ICONS.clock + ' <span>Menunggu Penyelesaian Pembayaran</span>'))) +
              '</div>' +
            '</div>' +

            /* Preview Nota Digital 58mm */
            '<div class="alfa-receipt-preview-wrap">' +
              receipt58mmHtml +
            '</div>' +

            /* Pilihan Perangkat Printer (USB Thermal POS58 / WebUSB / PDF) */
            '<div class="no-print" style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:0.75rem; padding:0.75rem 0.9rem; margin-top:0.85rem;">' +
              '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.45rem;">' +
                '<label for="receiptPrinterSelect" style="font-size:0.8rem; font-weight:700; color:#0f172a; display:flex; align-items:center; gap:0.35rem;">' +
                  SVG_ICONS.printer + ' <span>Pilih Perangkat Printer:</span>' +
                '</label>' +
                '<span id="printerDetectBadge" style="font-size:0.7rem; font-weight:700; padding:2px 8px; border-radius:999px; background:#dcfce7; color:#15803d;">Mendeteksi USB...</span>' +
              '</div>' +
              '<select id="receiptPrinterSelect" style="width:100%; height:2.45rem; padding:0 0.75rem; border-radius:0.55rem; border:1.5px solid #94a3b8; background:#ffffff; font-size:0.83rem; font-weight:600; color:#0f172a; outline:none; cursor:pointer;">' +
                '<option value="webusb">Printer USB Thermal via Browser (WebUSB — Win/Linux)</option>' +
                '<option value="webbluetooth">Printer Bluetooth BLE (Web Bluetooth — Win/Linux)</option>' +
                '<option value="webserial">Printer Bluetooth Classic / Serial COM Port</option>' +
                '<option value="auto-usb">POS58 Printer USB (Driver Server Lokal)</option>' +
                '<option value="browser-print">Save as PDF / Dialog Printer Sistem</option>' +
              '</select>' +
            '</div>' +

            '<div class="no-print" style="display:grid; gap:0.55rem; margin-top:0.75rem;">' +
              '<button type="button" class="btn btn-primary btn-block" id="btnPrintDigitalReceipt" style="height:2.75rem; display:inline-flex; align-items:center; justify-content:center; gap:0.5rem; font-weight:700;">' +
                SVG_ICONS.printer + ' <span id="btnPrintPrimaryText">Cetak Struk ke Printer Thermal (POS58)</span>' +
              '</button>' +
              '<div style="display:flex; gap:0.55rem;">' +
                '<button type="button" class="btn btn-outline btn-block" id="btnSaveReceiptPdf" style="height:2.5rem; font-size:0.82rem; font-weight:600;">' +
                  'Simpan PDF / Print Dialog' +
                '</button>' +
                '<a href="index.html" class="btn btn-outline btn-block" style="height:2.5rem; font-size:0.82rem; display:inline-flex; align-items:center; justify-content:center;">Kembali ke Katalog</a>' +
              '</div>' +
            '</div>';

          var printSheet = document.getElementById('invoicePrintSheet');
          if (!printSheet) {
            printSheet = document.createElement('div');
            printSheet.id = 'invoicePrintSheet';
            printSheet.className = 'invoice-print-sheet';
            printSheet.setAttribute('aria-hidden', 'true');
            document.body.appendChild(printSheet);
          }
          printSheet.innerHTML = receipt58mmHtml;

          var printerSelect = document.getElementById('receiptPrinterSelect');
          var printerBadge = document.getElementById('printerDetectBadge');
          var btnPrimaryText = document.getElementById('btnPrintPrimaryText');

          var syncCheckoutPrinterBadge = function (st) {
            if (!printerBadge) return;
            if (st && st.connected) {
              printerBadge.textContent = 'Terhubung: ' + (st.name || st.transport.toUpperCase());
              printerBadge.style.background = '#dcfce7';
              printerBadge.style.color = '#15803d';
              if (printerSelect) {
                if (st.transport === 'usb') printerSelect.value = 'webusb';
                else if (st.transport === 'bluetooth') printerSelect.value = 'webbluetooth';
                else if (st.transport === 'serial') printerSelect.value = 'webserial';
              }
            }
          };

          if (window.UGMThermalPrinter) {
            syncCheckoutPrinterBadge(window.UGMThermalPrinter.getStatus());
            window.UGMThermalPrinter.onStatusChange(syncCheckoutPrinterBadge);
          }

          // Deteksi otomatis printer thermal USB yang tercolok di server lokal (fallback)
          fetch(API_BASE + '/printers', { credentials: 'include' })
            .then(function (r) { return r.json(); })
            .then(function (data) {
              var list = (data && Array.isArray(data.printers)) ? data.printers : [];
              var browserConnected = window.UGMThermalPrinter && window.UGMThermalPrinter.getStatus().connected;
              if (list.length > 0 && printerSelect) {
                var optsHtml = list.map(function (p) {
                  return '<option value="' + escapeHtmlSafe(p.id) + '">' + escapeHtmlSafe(p.name) + ' — USB Server [Terhubung]</option>';
                }).join('');
                optsHtml += '<option value="webusb">Printer USB Thermal via Browser (WebUSB — Win/Linux)</option>';
                optsHtml += '<option value="webbluetooth">Printer Bluetooth BLE (Web Bluetooth — Win/Linux)</option>';
                optsHtml += '<option value="webserial">Printer Bluetooth Classic / Serial COM Port</option>';
                optsHtml += '<option value="browser-print">Save as PDF / Dialog Printer Sistem</option>';
                printerSelect.innerHTML = optsHtml;
                if (!browserConnected && printerBadge) {
                  printerBadge.textContent = list[0].name + ' Terhubung';
                  printerBadge.style.background = '#dcfce7';
                  printerBadge.style.color = '#15803d';
                }
              } else if (!browserConnected && printerBadge) {
                printerBadge.textContent = 'Pilih USB / Bluetooth';
                printerBadge.style.background = '#fef3c7';
                printerBadge.style.color = '#92400e';
              }
            })
            .catch(function () {});

          if (printerSelect) {
            printerSelect.addEventListener('change', function () {
              var val = printerSelect.value;
              if (!btnPrimaryText) return;
              if (val === 'browser-print') {
                btnPrimaryText.textContent = 'Buka Dialog Cetak / Simpan PDF';
              } else if (val === 'webusb') {
                btnPrimaryText.textContent = 'Hubungkan USB & Cetak Struk (WebUSB)';
              } else if (val === 'webbluetooth') {
                btnPrimaryText.textContent = 'Hubungkan Bluetooth & Cetak Struk';
              } else if (val === 'webserial') {
                btnPrimaryText.textContent = 'Hubungkan Serial/COM & Cetak Struk';
              } else {
                btnPrimaryText.textContent = 'Cetak Struk ke Printer Thermal (POS58)';
              }
            });
          }

          var thermalPrintPayload = {
            invoiceNo: invoiceNo,
            createdAt: nowShort,
            buyerName: buyerName,
            buyerAddress: isPickupMode ? 'Lokasi Mitra — Desa Krasak, Kec. Jatibarang, Indramayu 45273' : buyerAddress,
            buyerCity: isPickupMode ? '' : (buyerCity + ' (' + buyerPostalCode + ')'),
            statusText: statusStrukLabel,
            courierShort: expAbbr,
            paymentChannel: payChannelLabel,
            paymentAccountMasked: maskedAcc,
            isPickupOrCash: (isPickupMode || isCashCod),
            cashPaid: isCashCod ? grandTotal : 0,
            cashChange: 0,
            resi: isPickupMode ? '' : (currentSnapData.resi || 'Menunggu Lunas'),
            items: checkoutItems,
            totalKg: totalKg,
            subtotalProducts: subtotalProducts,
            wholesaleDisc: wholesaleDisc,
            shippingCost: shippingCost,
            serviceFee: serviceFee,
            grandTotal: grandTotal
          };

          var btnDigital = document.getElementById('btnPrintDigitalReceipt');
          if (btnDigital) {
            btnDigital.addEventListener('click', function () {
              var mode = printerSelect ? printerSelect.value : 'webusb';

              if (mode === 'browser-print') {
                var prevTitle = document.title;
                document.title = 'Nota-' + invoiceNo;
                window.print();
                setTimeout(function () { document.title = prevTitle; }, 500);
                return;
              }

              if ((mode === 'webusb' || mode === 'webbluetooth' || mode === 'webserial') && window.UGMThermalPrinter) {
                var st = window.UGMThermalPrinter.getStatus();
                var targetTransport = mode === 'webusb' ? 'usb' : (mode === 'webbluetooth' ? 'bluetooth' : 'serial');
                var connectPromise = (st.connected && st.transport === targetTransport)
                  ? Promise.resolve(st)
                  : (mode === 'webusb'
                      ? window.UGMThermalPrinter.connectUsb()
                      : (mode === 'webbluetooth'
                          ? window.UGMThermalPrinter.connectBluetooth()
                          : window.UGMThermalPrinter.connectSerial()));

                btnDigital.disabled = true;
                if (btnPrimaryText) btnPrimaryText.textContent = 'Menghubungkan & Mencetak...';

                connectPromise
                  .then(function () {
                    return window.UGMThermalPrinter.printReceipt(thermalPrintPayload);
                  })
                  .then(function (res) {
                    btnDigital.disabled = false;
                    if (btnPrimaryText) btnPrimaryText.textContent = 'Cetak Struk ke Printer Thermal (58mm)';
                    showToast('Struk fisik 58mm berhasil dicetak ke ' + escapeHtmlSafe((res && res.printer) || 'Printer Thermal') + '!');
                  })
                  .catch(function (err) {
                    btnDigital.disabled = false;
                    if (btnPrimaryText) btnPrimaryText.textContent = 'Cetak Struk ke Printer Thermal (58mm)';
                    if (err && err.name === 'NotFoundError') return;
                    showToast((err && err.message) ? err.message : 'Gagal menghubungkan printer. Gunakan Print Dialog.');
                  });
                return;
              }

              // Default: Cetak langsung ke POS58 Printer USB via backend driver
              btnDigital.disabled = true;
              if (btnPrimaryText) btnPrimaryText.textContent = 'Mengirim ke Printer Thermal...';
              thermalPrintPayload.printer_id = (mode !== 'auto-usb') ? mode : undefined;

              fetch(API_BASE + '/printers/print-thermal', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(thermalPrintPayload)
              })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                  btnDigital.disabled = false;
                  if (btnPrimaryText) btnPrimaryText.textContent = 'Cetak Struk ke Printer Thermal (POS58)';
                  if (res && res.ok) {
                    showToast('Struk fisik 58mm berhasil dicetak ke ' + (res.printer || 'POS58 Printer') + '!');
                  } else {
                    showToast((res && res.error) || 'Printer USB belum terhubung, membuka dialog cetak...');
                    window.print();
                  }
                })
                .catch(function () {
                  btnDigital.disabled = false;
                  if (btnPrimaryText) btnPrimaryText.textContent = 'Cetak Struk ke Printer Thermal (POS58)';
                  window.print();
                });
            });
          }

          var btnSavePdf = document.getElementById('btnSaveReceiptPdf');
          if (btnSavePdf) {
            btnSavePdf.addEventListener('click', function () {
              var prevTitle = document.title;
              document.title = 'Nota-' + invoiceNo;
              window.print();
              setTimeout(function () { document.title = prevTitle; }, 500);
            });
          }

          modal.classList.add('is-open');
        }

        function triggerSandboxSettlement(cb) {
          fetch(API_BASE + '/midtrans/simulate-settlement', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pembayaran_id: currentSnapData.pembayaran_id,
              order_id: currentSnapData.order_id
            })
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              var d = (res && res.data) ? res.data : {};
              currentSnapData.is_paid = true;
              currentSnapData.resi = d.resi || currentSnapData.resi || ('WYB-' + Date.now());
              currentSnapData.biteship_order_id = d.biteship_order_id || '';
              currentSnapData.status_biteship = d.status_biteship || 'confirmed';
              currentSnapData.status_pesanan = d.status_pesanan || 'Diproses';
              if (typeof cb === 'function') cb();
            })
            .catch(function () {
              currentSnapData.is_paid = true;
              if (typeof cb === 'function') cb();
            });
        }

        function ensureSnapScriptLoaded(snapJsUrl, clientKey, cb) {
          if (window.snap && typeof window.snap.pay === 'function') {
            cb(true);
            return;
          }
          var s = document.createElement('script');
          s.src = snapJsUrl || 'https://app.sandbox.midtrans.com/snap/snap.js';
          if (clientKey) s.setAttribute('data-client-key', clientKey);
          s.onload = function () { cb(!!(window.snap && typeof window.snap.pay === 'function')); };
          s.onerror = function () { cb(false); };
          document.head.appendChild(s);
        }

        function openMidtransSnapPopup(snapToken, redirectUrl, snapJsUrl, clientKey) {
          ensureSnapScriptLoaded(snapJsUrl, clientKey, function (ready) {
            if (ready && window.snap && typeof window.snap.pay === 'function') {
              window.snap.pay(snapToken, {
                onSuccess: function (result) {
                  captureSnapPaymentInfo(result);
                  triggerSandboxSettlement(function () {
                    if (source === 'cart') saveCart([]);
                    showInvoiceSuccessModal();
                  });
                },
                onPending: function (result) {
                  captureSnapPaymentInfo(result);
                  triggerSandboxSettlement(function () {
                    if (source === 'cart') saveCart([]);
                    showInvoiceSuccessModal();
                  });
                },
                onError: function () {
                  showToast('Pembayaran Midtrans dibatalkan atau gagal.');
                },
                onClose: function () {
                  triggerSandboxSettlement(function () {
                    if (source === 'cart') saveCart([]);
                    showInvoiceSuccessModal();
                  });
                }
              });
            } else if (redirectUrl) {
              // Fallback jika snap.js diblokir adblocker/Brave Shields -> buka halaman Midtrans Sandbox resmi
              window.open(redirectUrl, 'MidtransSandboxPay', 'width=520,height=720');
              triggerSandboxSettlement(function () {
                if (source === 'cart') saveCart([]);
                showInvoiceSuccessModal();
              });
            } else {
              triggerSandboxSettlement(function () {
                if (source === 'cart') saveCart([]);
                showInvoiceSuccessModal();
              });
            }
          });
        }

        var primaryItem = checkoutItems[0] || {};
        var expCompany = selectedExpedition.company || (selectedExpedition.id.indexOf('|') !== -1 ? selectedExpedition.id.split('|')[0] : 'jne');
        var expType = selectedExpedition.type || (selectedExpedition.id.indexOf('|') !== -1 ? selectedExpedition.id.split('|')[1] : 'jtr');
        var isCodSelected = (
          String((selectedPayment && selectedPayment.id) || '').toLowerCase().indexOf('cod') !== -1 ||
          String((selectedPayment && selectedPayment.name) || '').toLowerCase().indexOf('tunai') !== -1
        );

        var submitBtn = form.querySelector('button[type="submit"]');
        var origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = isCodSelected ? 'Menyimpan Pesanan COD...' : 'Memuat Midtrans Sandbox...';
        }

        // Jika Bayar Tunai / Cash di Lokasi Mitra (COD) -> langsung simpan ke database & masuk Riwayat Invoice Admin (tanpa Midtrans)
        if (isCodSelected) {
          selectedExpedition = PICKUP_MITRA_OPTION;
          fetch(API_BASE + '/orders/cod', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoice_no: invoiceNo,
              produk_id: primaryItem.produk_id || 1,
              varietas: checkoutItems.map(function (it) { return it.name; }).join(', '),
              total_kg: totalKg,
              gross_amount: grandTotal,
              first_name: buyerName,
              email: buyerEmail || '',
              phone: buyerPhone,
              receipt_payload: receiptPayload
            })
          })
            .then(function (r) { return r.json(); })
            .then(function (j) {
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origBtnHtml;
              }
              if (j && j.ok) {
                currentSnapData.pesanan_id = j.pesanan_id || 0;
                currentSnapData.pembayaran_id = j.pembayaran_id || 0;
                currentSnapData.is_paid = false;
                currentSnapData.resi = '';
                if (source === 'cart') saveCart([]);
                showInvoiceSuccessModal();
              } else {
                var errCod = (j && j.error) || 'Gagal menyimpan pesanan COD.';
                showToast(errCod);
                alert(errCod);
              }
            })
            .catch(function () {
              if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origBtnHtml;
              }
              showToast('Gagal terhubung ke server.');
            });
          return;
        }

        // Panggil Backend PHP /api/midtrans/snap untuk mendapatkan Snap Token resmi & menyimpan antrean cetak Mitra
        fetch(API_BASE + '/midtrans/snap', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invoice_no: invoiceNo,
            produk_id: primaryItem.produk_id || 1,
            varietas: checkoutItems.map(function (it) { return it.name; }).join(', '),
            total_kg: totalKg,
            shipping_cost: shippingCost,
            courier_company: expCompany,
            courier_type: expType,
            postal_code: buyerPostalCode,
            address: buyerAddress,
            city: buyerCity,
            gross_amount: grandTotal,
            first_name: buyerName,
            email: buyerEmail || 'pelanggan@ugmgajahmadu.co.id',
            phone: buyerPhone,
            receipt_payload: receiptPayload
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = origBtnHtml;
            }
            if (j && j.token) {
              currentSnapData.token = j.token;
              currentSnapData.order_id = j.order_id || '';
              currentSnapData.pesanan_id = j.pesanan_id || 0;
              currentSnapData.pembayaran_id = j.pembayaran_id || 0;
              openMidtransSnapPopup(j.token, j.redirect_url || '', j.snap_js || '', j.client_key || '');
            } else {
              var errTxt = (j && j.error) || 'Gagal memuat token pembayaran Midtrans. Periksa konfigurasi .env server.';
              showToast(errTxt);
              alert(errTxt);
            }
          })
          .catch(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = origBtnHtml;
            }
            showToast('Gagal terhubung ke server pembayaran. Pastikan server PHP aktif.');
          });
      });
    }
  }

  // =========================================================================
  // 6. INITIALIZATION ON DOM READY
  // =========================================================================
  document.addEventListener('DOMContentLoaded', function () {
    // Sinkronkan status login session dari server PHP, lalu terapkan proteksi guest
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
        loadProductsFromDatabase().finally(function () {
          applyGuestCatalogGuards();
          injectCartDrawerAndToast();
          initProductOrderPage();
          initCheckoutPage();
        });
      });
  });
})();
