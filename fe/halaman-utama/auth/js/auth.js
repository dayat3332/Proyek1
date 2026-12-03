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

  var isLocalDevOtherPort = (
    window.location.protocol === 'file:' ||
    ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
      window.location.port !== '' && window.location.port !== '5000' && window.location.port !== '80' && window.location.port !== '443')
  );
  var API_BASE = (window.UGM_CONFIG && window.UGM_CONFIG.API_BASE) ? String(window.UGM_CONFIG.API_BASE).replace(/\/+$/, '') : isLocalDevOtherPort
    ? ('http://' + (window.location.hostname || 'localhost') + ':5000/api')
    : '/api';

  // Jika user membuka halaman login setelah klik Logout (localStorage kosong),
  // otomatis bersihkan juga session aktif di backend (ugm_active_session.json)
  try {
    if (!localStorage.getItem('ugm_logged_user')) {
      fetch(API_BASE + '/auth/logout', { method: 'POST', credentials: 'include' }).catch(function () {});
    }
  } catch (e) {}

  var mitraTermsApproved = false;
  var mitraDocState = {
    verified: false,
    scanning: false,
    ocrText: '',
    errorMsg: 'Belum mengunggah foto KTP atau NIB.'
  };

  var KTP_KEYWORDS = [
    'PROVINSI', 'KABUPATEN', 'KOTA', 'NIK', 'NAMA', 'TEMPAT', 'LAHIR',
    'JENIS KELAMIN', 'KELAMIN', 'ALAMAT', 'RT/RW', 'KEL/DESA', 'DESA',
    'KECAMATAN', 'AGAMA', 'STATUS PERKAWINAN', 'PERKAWINAN', 'PEKERJAAN',
    'KEWARGANEGARAAN', 'BERLAKU HINGGA', 'SEUMUR HIDUP', 'WNI', 'GOL. DARAH', 'DARAH'
  ];

  var NIB_KEYWORDS = [
    'NOMOR INDUK BERUSAHA', 'INDUK BERUSAHA', 'NIB', 'OSS', 'ONLINE SINGLE SUBMISSION',
    'PEMERINTAH REPUBLIK INDONESIA', 'REPUBLIK INDONESIA', 'LEMBAGA OSS',
    'PERIZINAN BERUSAHA', 'KBLI', 'NPWP', 'BKPM', 'INVESTASI',
    'PELAKU USAHA', 'ALAMAT USAHA', 'RISIKO', 'IZIN USAHA', 'KEMENTERIAN', 'BADAN KOORDINASI'
  ];

  function evaluateDocOcrText(rawText, docType) {
    var upper = String(rawText || '').toUpperCase().replace(/\s+/g, ' ');
    var keywords = docType === 'NIB' ? NIB_KEYWORDS : KTP_KEYWORDS;
    var matched = [];
    keywords.forEach(function (kw) {
      if (upper.indexOf(kw) !== -1) matched.push(kw);
    });
    var has16Digit = /\b\d{16}\b/.test(upper.replace(/[^\d]/g, ' ').replace(/\s+/g, ' '));
    var has13Digit = /\b\d{13}\b/.test(upper.replace(/[^\d]/g, ' ').replace(/\s+/g, ' '));

    if (docType === 'KTP') {
      var okKtp = (matched.length >= 2) || (has16Digit && matched.length >= 1);
      return { valid: okKtp, matched: matched };
    }
    var okNib = (matched.length >= 2) || (has13Digit && matched.length >= 1);
    return { valid: okNib, matched: matched };
  }

  function setDocVerifyStatus(type, text) {
    var statusEl = document.getElementById('regKtpNibVerifyStatus');
    var wrapEl = document.getElementById('regKtpNibPreviewWrap');
    if (!statusEl) return;
    statusEl.textContent = text;
    if (type === 'loading') {
      statusEl.style.background = '#eff6ff';
      statusEl.style.color = '#1d4ed8';
      if (wrapEl) wrapEl.style.borderColor = '#93c5fd';
    } else if (type === 'valid') {
      statusEl.style.background = '#dcfce7';
      statusEl.style.color = '#15803d';
      if (wrapEl) wrapEl.style.borderColor = '#16a34a';
    } else {
      statusEl.style.background = '#fef2f2';
      statusEl.style.color = '#dc2626';
      if (wrapEl) wrapEl.style.borderColor = '#ef4444';
    }
  }

  function verifyMitraDocumentPhoto(file) {
    var docTypeEl = document.getElementById('regDocType');
    var docType = docTypeEl ? docTypeEl.value : 'KTP';
    var previewWrap = document.getElementById('regKtpNibPreviewWrap');
    var previewImg = document.getElementById('regKtpNibPreviewImg');
    var fileNameEl = document.getElementById('regKtpNibFileName');

    mitraDocState = { verified: false, scanning: true, ocrText: '', errorMsg: 'Sedang memindai dokumen...' };

    if (!file) {
      mitraDocState.scanning = false;
      mitraDocState.errorMsg = 'Wajib mengunggah foto KTP atau NIB.';
      if (previewWrap) previewWrap.style.display = 'none';
      return;
    }

    var allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMime.indexOf(file.type) === -1) {
      mitraDocState.scanning = false;
      mitraDocState.errorMsg = 'Format file tidak sesuai! Harus berupa gambar JPG, PNG, atau WEBP.';
      if (previewWrap) previewWrap.style.display = 'block';
      setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
      return;
    }

    if (file.size < 15 * 1024 || file.size > 5 * 1024 * 1024) {
      mitraDocState.scanning = false;
      mitraDocState.errorMsg = 'Ukuran foto tidak sesuai (wajib antara 15 KB – 5 MB agar dokumen terbaca jelas).';
      if (previewWrap) previewWrap.style.display = 'block';
      setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
      return;
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = ev.target.result;
      if (previewImg) previewImg.src = dataUrl;
      if (fileNameEl) fileNameEl.textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
      if (previewWrap) previewWrap.style.display = 'block';
      setDocVerifyStatus('loading', 'Memeriksa dimensi & memindai teks dokumen ' + docType + '...');

      var imgObj = new Image();
      imgObj.onload = function () {
        var w = imgObj.naturalWidth || 0;
        var h = imgObj.naturalHeight || 0;
        var ratio = h > 0 ? (w / h) : 0;

        if (w < 400 || h < 250) {
          mitraDocState = {
            verified: false,
            scanning: false,
            ocrText: '',
            errorMsg: 'Resolusi foto terlalu kecil (' + w + 'x' + h + 'px). Unggah foto ' + docType + ' yang jelas (minimal 400x250px).'
          };
          setDocVerifyStatus('error', 'Foto tidak sesuai! ' + mitraDocState.errorMsg);
          return;
        }

        if (docType === 'KTP' && (ratio < 1.15 || ratio > 2.20)) {
          mitraDocState = {
            verified: false,
            scanning: false,
            ocrText: '',
            errorMsg: 'Foto tidak sesuai! Foto KTP wajib berbentuk kartu horizontal (landscape), bukan foto portrait/selfie.'
          };
          setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
          return;
        }

        if (typeof window.Tesseract === 'undefined') {
          mitraDocState = {
            verified: false,
            scanning: false,
            ocrText: '',
            errorMsg: 'Pemindai OCR belum termuat. Periksa koneksi internet lalu muat ulang halaman.'
          };
          setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
          return;
        }

        window.Tesseract.recognize(dataUrl, 'ind+eng', {
          logger: function (m) {
            if (m && m.status === 'recognizing text' && typeof m.progress === 'number') {
              setDocVerifyStatus('loading', 'Memindai keaslian ' + docType + '... ' + Math.round(m.progress * 100) + '%');
            }
          }
        })
          .then(function (result) {
            var text = (result && result.data && result.data.text) ? result.data.text : '';
            var check = evaluateDocOcrText(text, docType);
            if (!check.valid) {
              mitraDocState = {
                verified: false,
                scanning: false,
                ocrText: text,
                errorMsg: 'Foto tidak sesuai! Gambar yang diunggah bukan foto ' + docType + ' asli/valid. Pendaftaran Mitra ditolak.'
              };
              setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
            } else {
              mitraDocState = {
                verified: true,
                scanning: false,
                ocrText: text,
                errorMsg: ''
              };
              setDocVerifyStatus('valid', 'Foto terverifikasi sebagai dokumen ' + docType + ' yang sesuai (' + check.matched.length + ' penanda cocok).');
            }
          })
          .catch(function () {
            mitraDocState = {
              verified: false,
              scanning: false,
              ocrText: '',
              errorMsg: 'Gagal memindai foto ' + docType + '. Pastikan foto tidak buram/rusak dan coba lagi.'
            };
            setDocVerifyStatus('error', '' + mitraDocState.errorMsg);
          });
      };
      imgObj.onerror = function () {
        mitraDocState = { verified: false, scanning: false, ocrText: '', errorMsg: 'File bukan gambar yang valid.' };
        setDocVerifyStatus('error', 'Foto tidak sesuai! File gambar rusak.');
      };
      imgObj.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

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
        verifyMitraDocumentPhoto(file);
      });
    }
    var docTypeSel = document.getElementById('regDocType');
    if (docTypeSel && fileInput) {
      docTypeSel.addEventListener('change', function () {
        var numInp = document.getElementById('regDocNumber');
        if (numInp) {
          numInp.placeholder = docTypeSel.value === 'NIB' ? '13 digit Nomor NIB' : '16 digit NIK KTP';
        }
        var file = fileInput.files && fileInput.files[0];
        if (file) verifyMitraDocumentPhoto(file);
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
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier, password: password })
      })
        .then(function (r) {
          return r.text().then(function (txt) {
            var d = null;
            try { d = JSON.parse(txt); } catch (e) {}
            if (!d && txt) {
              d = { error: 'Respon server bukan JSON (HTTP ' + r.status + '): ' + txt.replace(/<[^>]+>/g, '').trim().slice(0, 180) };
            }
            return { ok: r.ok, status: r.status, data: d };
          });
        })
        .catch(function (err) {
          return { ok: false, data: { error: 'Tidak dapat menghubungi server (' + API_BASE + '/auth/login). Pastikan server PHP aktif di port 5000.' } };
        })
        .then(function (res) {
          var userObj = (res && res.ok && res.data && res.data.user) ? res.data.user : null;

          if (!userObj) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerText = 'Masuk ke Akun';
            }
            var errMsg = (res && res.data && res.data.error)
              ? res.data.error
              : 'Gagal terhubung ke server autentikasi. Pastikan koneksi & server aktif.';
            showAlert(errMsg, 'error');
            return;
          }

          var role = userObj.role || 'user';
          var isAdmin = role === 'admin';
          var isMitra = role === 'mitra';

          localStorage.setItem('ugm_logged_user', userObj.email || identifier);
          localStorage.setItem('ugm_logged_profile', JSON.stringify(userObj));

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
        var cleanDocDigits = docNumber.replace(/\D+/g, '');
        if (docType === 'KTP' && cleanDocDigits.length !== 16) {
          showAlert('Nomor NIK KTP tidak sesuai! Wajib terdiri dari tepat 16 digit angka.', 'error');
          return;
        }
        if (docType === 'NIB' && cleanDocDigits.length !== 13) {
          showAlert('Nomor NIB tidak sesuai! Wajib terdiri dari tepat 13 digit angka.', 'error');
          return;
        }
        if (!ktpFile) {
          showAlert('Pendaftaran Mitra Grosir wajib mengunggah file Foto KTP atau NIB.', 'error');
          return;
        }
        if (mitraDocState.scanning) {
          showAlert('Mohon tunggu, sistem sedang memindai keaslian foto ' + docType + ' Anda...', 'error');
          return;
        }
        if (!mitraDocState.verified) {
          showAlert(mitraDocState.errorMsg || 'Foto tidak sesuai! Harap unggah foto KTP atau NIB yang asli dan jelas.', 'error');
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
        fd.append('ocr_text', mitraDocState.ocrText || '');
        fd.append('foto_ktp_nib', ktpFile);
      }

      fetch(API_BASE + '/auth/register', {
        method: 'POST',
        credentials: 'include',
        body: fd
      })
        .then(function (r) {
          return r.text().then(function (txt) {
            var d = null;
            try { d = JSON.parse(txt); } catch (e) {}
            if (!d && txt) {
              d = { error: 'Respon server bukan JSON (HTTP ' + r.status + '): ' + txt.replace(/<[^>]+>/g, '').trim().slice(0, 180) };
            }
            return { ok: r.ok, status: r.status, data: d };
          });
        })
        .catch(function () {
          return { ok: false, data: { error: 'Tidak dapat menghubungi server (' + API_BASE + '/auth/register). Pastikan server PHP aktif.' } };
        })
        .then(function (res) {
          if (!res || !res.ok || !res.data || !res.data.user) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerText = 'Daftar';
            }
            var errMsg = (res && res.data && res.data.error)
              ? res.data.error
              : 'Gagal mendaftarkan akun ke server. Coba lagi.';
            showAlert(errMsg, 'error');
            return;
          }

          var userObj = res.data.user;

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
    var originToReturn = window.location.origin;
    var isLocal = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    var redirectUri = isLocal
      ? ('http://' + window.location.hostname + ':5000/login.php')
      : (originToReturn + '/be-php/login.php');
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
                    credentials: 'include',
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

                      // Jika akun Google SUDAH ADA -> langsung masuk ke Web Utama (Beranda) atau return_to
                      var userRole = data.user.role || 'user';
                      localStorage.setItem('ugm_logged_user', data.user.email || email);
                      localStorage.setItem('ugm_logged_profile', JSON.stringify(data.user));

                      var urlParams = new URLSearchParams(window.location.search);
                      var returnToUrl = urlParams.get('return_to');
                      var target = returnToUrl
                        ? returnToUrl
                        : (userRole === 'admin'
                          ? '../../dashboard-admin/index.html'
                          : '../beranda/index.html');

                      showAlert('Berhasil login dengan Google: ' + (data.user.nama || name) + '. Mengalihkan ke Web Utama...', 'success');
                      setTimeout(function () {
                        window.location.href = target;
                      }, 700);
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
