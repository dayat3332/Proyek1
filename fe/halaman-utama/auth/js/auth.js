/**
 * auth.js - UGM Gajah Madu Authentication
 *
 * 1. Role Selection (Pelanggan / Mitra Grosir)
 * 2. Password Show/Hide Toggle
 * 3. Form Validation & Local Storage Simulation
 * 4. Google Sign-In Simulation
 */

(function () {
  'use strict';

  var API_BASE = (window.location.port === '5000')
    ? '/api'
    : ('http://' + (window.location.hostname || 'localhost') + ':5000/api');

  // Jika user membuka halaman login setelah klik Logout (localStorage kosong),
  // otomatis bersihkan juga session aktif di backend (ugm_active_session.json)
  try {
    if (!localStorage.getItem('ugm_logged_user')) {
      fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(function () {});
    }
  } catch (e) {}

  var mitraTermsApproved = false;

  // 1. Role Selection on Register Page (Mitra Grosir: Muncul Pop-up Persyaratan -> Next -> Upload KTP/NIB)
  function initRoleSelector() {
    var roleCards = document.querySelectorAll('.role-card');
    var roleInput = document.getElementById('selectedRole');
    var termsModal = document.getElementById('mitraTermsModal');
    var step2Box = document.getElementById('mitraStep2Container');
    var warnEl = document.getElementById('mitraTermsWarn');
    var reqChecks = document.querySelectorAll('.js-mitra-req-check');
    var btnNextTerms = document.getElementById('btnNextMitraTerms');
    var btnCancelTerms = document.getElementById('btnCancelMitraTerms');
    var btnCloseTerms = document.getElementById('btnCloseMitraTermsModal');
    var btnReopenTerms = document.getElementById('btnReopenMitraTerms');
    var fileInput = document.getElementById('regKtpNibFile');
    var previewWrap = document.getElementById('regKtpNibPreviewWrap');
    var previewImg = document.getElementById('regKtpNibPreviewImg');
    var fileNameEl = document.getElementById('regKtpNibFileName');

    if (!roleCards.length || !roleInput) return;

    function openMitraTermsPopup() {
      if (warnEl) warnEl.style.display = 'none';
      if (termsModal) termsModal.style.display = 'flex';
    }

    function closeMitraTermsPopup() {
      if (termsModal) termsModal.style.display = 'none';
    }

    function switchToPelanggan() {
      roleCards.forEach(function (c) {
        c.classList.toggle('active', c.getAttribute('data-role') === 'pelanggan');
      });
      roleInput.value = 'pelanggan';
      if (step2Box) step2Box.style.display = 'none';
      closeMitraTermsPopup();
    }

    roleCards.forEach(function (card) {
      card.addEventListener('click', function () {
        var roleValue = card.getAttribute('data-role') || 'pelanggan';
        roleCards.forEach(function (c) { c.classList.remove('active'); });
        card.classList.add('active');
        roleInput.value = roleValue;

        if (roleValue === 'mitra-grosir') {
          if (!mitraTermsApproved) {
            openMitraTermsPopup();
          } else if (step2Box) {
            step2Box.style.display = 'block';
          }
        } else {
          if (step2Box) step2Box.style.display = 'none';
        }
      });
    });

    if (btnNextTerms) {
      btnNextTerms.addEventListener('click', function () {
        var allChecked = true;
        reqChecks.forEach(function (chk) {
          if (!chk.checked) allChecked = false;
        });
        if (!allChecked) {
          if (warnEl) warnEl.style.display = 'block';
          return;
        }
        mitraTermsApproved = true;
        closeMitraTermsPopup();
        if (step2Box) step2Box.style.display = 'block';
        showAlert('Persyaratan Mitra Grosir disetujui! Silakan isi Nama Usaha dan upload Foto KTP atau NIB Anda.', 'success');
      });
    }

    if (btnCancelTerms) {
      btnCancelTerms.addEventListener('click', function () {
        if (!mitraTermsApproved) {
          switchToPelanggan();
        } else {
          closeMitraTermsPopup();
        }
      });
    }

    if (btnCloseTerms) {
      btnCloseTerms.addEventListener('click', function () {
        if (!mitraTermsApproved) {
          switchToPelanggan();
        } else {
          closeMitraTermsPopup();
        }
      });
    }

    if (btnReopenTerms) {
      btnReopenTerms.addEventListener('click', openMitraTermsPopup);
    }

    if (fileInput) {
      fileInput.addEventListener('change', function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) {
          if (previewWrap) previewWrap.style.display = 'none';
          return;
        }
        var reader = new FileReader();
        reader.onload = function (ev) {
          if (previewImg) previewImg.src = ev.target.result;
          if (fileNameEl) fileNameEl.textContent = '✓ File siap dikirim: ' + file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
          if (previewWrap) previewWrap.style.display = 'block';
        };
        reader.readAsDataURL(file);
      });
    }
  }

  // 2. Password Visibility Toggle
  function initPasswordToggle() {
    var toggleBtns = document.querySelectorAll('.pwd-toggle-btn');
    toggleBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var input = btn.parentElement.querySelector('input');
        if (!input) return;

        if (input.type === 'password') {
          input.type = 'text';
          btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
        } else {
          input.type = 'password';
          btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
        }
      });
    });
  }

  // 3. Login Form Handling
  function initLoginForm() {
    var form = document.getElementById('loginForm');
    var alertBox = document.getElementById('authAlert');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var identifier = document.getElementById('loginIdentifier').value.trim();
      var password = document.getElementById('loginPassword').value.trim();

      if (!identifier || !password) {
        showAlert('Mohon isi email/nomor ponsel dan password Anda.', 'error');
        return;
      }

      var submitBtn = form.querySelector('.btn-auth-submit');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Memverifikasi Akun...';
      }

      fetch(API_BASE + '/auth/login', {
        method: 'POST',
        credentials: window.location.port === '5500' ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier, password: password })
      })
        .then(function (r) {
          return r.json().then(function (d) { return { ok: r.ok, data: d }; });
        })
        .catch(function () {
          return { ok: false, data: null };
        })
        .then(function (res) {
          var lower = identifier.toLowerCase();
          var userObj = (res && res.ok && res.data && res.data.user) ? res.data.user : null;

          // Jika server menolak kredensial (misal password salah), tampilkan pesan error dari server
          if (res && res.data && res.data.error && !userObj) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerText = 'Masuk ke Akun';
            }
            showAlert(res.data.error, 'error');
            return;
          }

          var role = userObj ? (userObj.role || 'user') : (lower.indexOf('admin') !== -1 ? 'admin' : (lower.indexOf('mitra') !== -1 || lower.indexOf('hendra') !== -1 ? 'mitra' : 'user'));
          var isAdmin = role === 'admin';
          var isMitra = role === 'mitra';

          localStorage.setItem('ugm_logged_user', userObj ? (userObj.email || identifier) : identifier);
          localStorage.setItem('ugm_logged_profile', JSON.stringify(userObj || {
            nama: identifier.split('@')[0],
            email: identifier,
            no_wa: '081333333333',
            kota: 'Jakarta Selatan',
            role: role
          }));

          var params = new URLSearchParams(window.location.search);
          var returnTo = params.get('return_to');
          var targetUrl = returnTo
            ? returnTo
            : (isAdmin
              ? '../../dashboard-admin/index.html'
              : (isMitra ? '../../dashboard-mitra/index.html' : '../../dashboard-user/index.html'));

          showAlert(
            isAdmin
              ? 'Berhasil masuk sebagai Admin! Mengarahkan...'
              : (isMitra ? 'Berhasil masuk sebagai Mitra! Mengarahkan...' : 'Berhasil masuk! Mengarahkan...'),
            'success'
          );

          setTimeout(function () {
            window.location.href = targetUrl;
          }, 900);
        });
    });
  }

  // 4. Register Form Handling
  function initRegisterForm() {
    var form = document.getElementById('registerForm');
    var alertBox = document.getElementById('authAlert');
    if (!form) return;

    // Jika diarahkan dari Google Auth karena akun belum terdaftar, isi otomatis Nama & Email
    var params = new URLSearchParams(window.location.search);
    if (params.get('from_google') === '1') {
      var gEmail = params.get('email') || '';
      var gName = params.get('name') || '';
      var nameEl = document.getElementById('regFullName');
      var emailEl = document.getElementById('regEmail') || document.getElementById('regIdentifier');
      if (nameEl && gName) nameEl.value = gName;
      if (emailEl && gEmail) emailEl.value = gEmail;
      showAlert(
        'Pemberitahuan: Akun Google (' + gEmail + ') belum terdaftar! Silakan lengkapi Nomor HP/WA, pilih peran (Pelanggan / Mitra Grosir), dan klik Daftar.',
        'error'
      );
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var fullName = document.getElementById('regFullName').value.trim();
      var emailEl = document.getElementById('regEmail');
      var phoneEl = document.getElementById('regPhone');
      var identEl = document.getElementById('regIdentifier');
      var email = emailEl ? emailEl.value.trim() : (identEl ? identEl.value.trim() : '');
      var phone = phoneEl ? phoneEl.value.trim() : '';
      var identifier = email;
      var password = document.getElementById('regPassword') ? document.getElementById('regPassword').value.trim() : '123456';
      var termsChecked = document.getElementById('regTerms') ? document.getElementById('regTerms').checked : true;
      var role = document.getElementById('selectedRole') ? document.getElementById('selectedRole').value : 'pelanggan';
      var isMitraRole = (role === 'mitra-grosir' || role === 'mitra');

      if (!fullName || !email || !phone) {
        showAlert('Mohon lengkapi Nama Lengkap, Alamat Email Aktif, dan Nomor HP / WhatsApp Anda.', 'error');
        return;
      }

      if (!termsChecked) {
        showAlert('Anda harus menyetujui Syarat dan Ketentuan untuk mendaftar.', 'error');
        return;
      }

      var companyName = '';
      var docType = 'KTP';
      var docNumber = '';
      var ktpFile = null;

      if (isMitraRole) {
        if (!mitraTermsApproved) {
          var termsModal = document.getElementById('mitraTermsModal');
          if (termsModal) termsModal.style.display = 'flex';
          showAlert('Harap setujui pop-up persyaratan Mitra Grosir terlebih dahulu.', 'error');
          return;
        }
        companyName = document.getElementById('regCompanyName') ? document.getElementById('regCompanyName').value.trim() : '';
        docType = document.getElementById('regDocType') ? document.getElementById('regDocType').value : 'KTP';
        docNumber = document.getElementById('regDocNumber') ? document.getElementById('regDocNumber').value.trim() : '';
        var fileInp = document.getElementById('regKtpNibFile');
        ktpFile = (fileInp && fileInp.files && fileInp.files[0]) ? fileInp.files[0] : null;

        if (!companyName || !docNumber) {
          showAlert('Pendaftaran Mitra Grosir wajib mengisi Nama Usaha dan Nomor NIK KTP / NIB.', 'error');
          return;
        }
        if (!ktpFile) {
          showAlert('Pendaftaran Mitra Grosir wajib mengunggah file Foto KTP atau NIB.', 'error');
          return;
        }
      }

      var submitBtn = form.querySelector('.btn-auth-submit');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = isMitraRole ? 'Mengunggah KTP/NIB & Mendaftarkan Mitra...' : 'Mendaftarkan Akun...';
      }

      var fd = new FormData();
      fd.append('name', fullName);
      fd.append('email', email);
      fd.append('identifier', identifier);
      fd.append('phone', phone);
      fd.append('no_wa', phone);
      fd.append('password', password || '123456');
      fd.append('role', isMitraRole ? 'mitra' : 'user');
      if (isMitraRole) {
        fd.append('company_name', companyName);
        fd.append('doc_type', docType);
        fd.append('doc_number', docNumber);
        fd.append('foto_ktp_nib', ktpFile);
      }

      fetch(API_BASE + '/auth/register', {
        method: 'POST',
        credentials: window.location.port === '5500' ? 'include' : 'same-origin',
        body: fd
      })
        .then(function (r) {
          return r.json().then(function (d) { return { ok: r.ok, data: d }; });
        })
        .catch(function () {
          return { ok: false, data: null };
        })
        .then(function (res) {
          if (res && res.data && res.data.error) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerText = 'Daftar';
            }
            showAlert(res.data.error, 'error');
            return;
          }

          var userObj = (res && res.data && res.data.user) ? res.data.user : {
            nama: fullName,
            email: email,
            no_wa: phone,
            role: isMitraRole ? 'mitra' : 'user'
          };

          localStorage.setItem('ugm_registered_user', JSON.stringify(userObj));
          localStorage.setItem('ugm_logged_user', userObj.email || identifier);
          localStorage.setItem('ugm_logged_profile', JSON.stringify(userObj));
          showAlert(
            isMitraRole
              ? 'Pendaftaran Mitra Grosir & Upload ' + docType + ' Berhasil! Mengalihkan ke halaman Login...'
              : 'Pendaftaran Pelanggan Berhasil! Mengalihkan ke halaman Login...',
            'success'
          );

          setTimeout(function () {
            window.location.href = 'login.html';
          }, 1300);
        });
    });
  }

  // 5. Google Sign-In OAuth 2.0 Account Chooser ("Choose an account")
  var GOOGLE_CLIENT_ID = '434847711072-oaljqs3mhbbnn801fvsfnp5deg1312s3.apps.googleusercontent.com';

  function redirectGoogleViaRedirectUri() {
    var host = (window.location.hostname === 'localhost') ? 'localhost' : '127.0.0.1';
    var redirectUri = 'http://' + host + ':5000/login.php';
    var originToReturn = (window.location.protocol.indexOf('http') === 0)
      ? window.location.origin
      : 'http://127.0.0.1:5000';
    var authUrl = 'https://accounts.google.com/o/oauth2/v2/auth'
      + '?client_id=' + encodeURIComponent(GOOGLE_CLIENT_ID)
      + '&redirect_uri=' + encodeURIComponent(redirectUri)
      + '&response_type=token'
      + '&scope=' + encodeURIComponent('openid email profile')
      + '&prompt=select_account'
      + '&state=' + encodeURIComponent('fe|' + originToReturn);
    window.location.href = authUrl;
  }

  function initGoogleBtn() {
    var googleBtns = document.querySelectorAll('.btn-google');
    var tokenClient = null;

    googleBtns.forEach(function (btn) {
      var defaultBtnHtml = btn.innerHTML;

      btn.addEventListener('click', function () {
        if (window.location.protocol === 'file:') {
          showAlert('Google Sign-In harus dijalankan lewat server HTTP (misal http://127.0.0.1:5000), tidak bisa dari file://.', 'error');
          return;
        }

        // Sesuai konfigurasi Google Cloud Console:
        // Authorized JavaScript origins hanya http://127.0.0.1:5000,
        // sedangkan Authorized redirect URIs mendukung http://127.0.0.1:5000/login.php & http://localhost:5000/login.php.
        if (window.location.origin !== 'http://127.0.0.1:5000') {
          redirectGoogleViaRedirectUri();
          return;
        }

        if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
          redirectGoogleViaRedirectUri();
          return;
        }

        if (!tokenClient) {
          tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'openid email profile',
            prompt: 'select_account',
            error_callback: function (err) {
              btn.innerHTML = defaultBtnHtml;
              if (err && err.type === 'popup_closed') return;
              redirectGoogleViaRedirectUri();
            },
            callback: function (tokenResponse) {
              if (!tokenResponse || !tokenResponse.access_token) {
                btn.innerHTML = defaultBtnHtml;
                showAlert('Token akses Google tidak diterima. Silakan coba lagi.', 'error');
                return;
              }

              btn.innerHTML = '<span>Memverifikasi Akun Google...</span>';

              fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: 'Bearer ' + tokenResponse.access_token }
              })
                .then(function (r) {
                  if (!r.ok) throw new Error('Gagal mengambil profil Google');
                  return r.json();
                })
                .then(function (profile) {
                  var email = profile.email || '';
                  var name = profile.name || (email ? email.split('@')[0] : 'Pengguna Google');

                  // Cek ke Backend PHP + MySQL (Pengguna::loginGoogle)
                  return fetch(API_BASE + '/auth/google', {
                    method: 'POST',
                    credentials: window.location.port === '5500' ? 'include' : 'same-origin',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      email: email,
                      name: name,
                      access_token: tokenResponse.access_token
                    })
                  })
                    .then(function (r) {
                      return r.json().then(function (data) {
                        return { ok: r.ok, status: r.status, data: data };
                      });
                    })
                    .then(function (res) {
                      var data = res.data || {};

                      // Jika akun Google BELUM ADA di database -> tampilkan popup peringatan & arahkan ke Register
                      if (data.belum_terdaftar) {
                        btn.innerHTML = defaultBtnHtml;
                        alert(
                          data.pesan ||
                          ('Peringatan: Akun Google (' + email + ') belum terdaftar! Silakan daftar dan pilih Role terlebih dahulu.')
                        );
                        window.location.href =
                          'register.html?from_google=1&email=' +
                          encodeURIComponent(email) +
                          '&name=' +
                          encodeURIComponent(name);
                        return;
                      }

                      if (!res.ok || data.error || !data.success || !data.user) {
                        btn.innerHTML = defaultBtnHtml;
                        showAlert(data.error || 'Verifikasi Google ke server gagal (HTTP ' + res.status + ').', 'error');
                        return;
                      }

                      // Jika akun Google SUDAH ADA / terverifikasi -> langsung masuk ke Dashboard atau halaman return_to
                      var userRole = data.user.role || 'user';
                      localStorage.setItem('ugm_logged_user', data.user.email || email);
                      localStorage.setItem('ugm_logged_profile', JSON.stringify(data.user));

                      var urlParams = new URLSearchParams(window.location.search);
                      var returnToUrl = urlParams.get('return_to');
                      var target = returnToUrl
                        ? returnToUrl
                        : (userRole === 'admin'
                          ? '../../dashboard-admin/index.html'
                          : (userRole === 'mitra' || userRole === 'mitra-grosir')
                            ? '../../dashboard-mitra/index.html'
                            : '../../dashboard-user/index.html');

                      showAlert('Berhasil login dengan Google: ' + (data.user.nama || name) + ' (Role: ' + userRole.toUpperCase() + '). Mengalihkan...', 'success');
                      setTimeout(function () {
                        window.location.href = target;
                      }, 900);
                    });
                })
                .catch(function (err) {
                  btn.innerHTML = defaultBtnHtml;
                  showAlert((err && err.message) ? err.message : 'Gagal menghubungi server verifikasi Google. Silakan coba lagi.', 'error');
                });
            }
          });
        }

        // Membuka jendela popup resmi accounts.google.com/v3/signin/accountchooser ("Choose an account")
        tokenClient.requestAccessToken({ prompt: 'select_account' });
      });
    });
  }

  // Helper alert function
  function showAlert(message, type) {
    var alertBox = document.getElementById('authAlert');
    if (!alertBox) return;

    alertBox.className = 'auth-alert ' + (type === 'error' ? 'is-error' : 'is-success');
    alertBox.innerText = message;
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Initialize all
  document.addEventListener('DOMContentLoaded', function () {
    initRoleSelector();
    initPasswordToggle();
    initLoginForm();
    initRegisterForm();
    initGoogleBtn();
  });
})();
