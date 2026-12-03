/**
 * main.js
 *
 * Handles:
 * 1. Scroll-triggered entrance animations (IntersectionObserver)
 * 2. Mobile navbar toggle
 * 3. FAQ accordion
 * 4. Navbar background on scroll
 */

(function () {
  'use strict';

  // ==========================================
  // 1. Scroll Animations
  // ==========================================

  function initScrollAnimations() {
    var targets = document.querySelectorAll('.animate-up, .animate-in, .animate-image');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    targets.forEach(function (el) {
      observer.observe(el);
    });
  }

  // ==========================================
  // 2. Mobile Navbar Toggle
  // ==========================================

  function initNavbarToggle() {
    var toggle = document.getElementById('navbarToggle');
    var mobile = document.getElementById('navbarMobile');
    if (!toggle || !mobile) return;

    toggle.addEventListener('click', function () {
      mobile.classList.toggle('is-open');

      // Animate hamburger to X
      var spans = toggle.querySelectorAll('span');
      if (mobile.classList.contains('is-open')) {
        spans[0].style.transform = 'rotate(45deg) translate(4px, 4px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translate(4px, -4px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '';
        spans[2].style.transform = '';
      }
    });
  }

  // ==========================================
  // 3. FAQ Accordion
  // ==========================================

  function initFaqAccordion() {
    var faqItems = document.querySelectorAll('.faq-item');
    if (!faqItems.length) return;

    faqItems.forEach(function (item) {
      var question = item.querySelector('.faq-question');
      if (!question) return;

      question.addEventListener('click', function () {
        var isOpen = item.classList.contains('is-open');

        // Close all other items
        faqItems.forEach(function (other) {
          other.classList.remove('is-open');
          var btn = other.querySelector('.faq-question');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });

        // Toggle current
        if (!isOpen) {
          item.classList.add('is-open');
          question.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  // ==========================================
  // 4. Navbar Shadow on Scroll
  // ==========================================

  function initNavbarScroll() {
    var navbar = document.getElementById('navbar');
    if (!navbar) return;

    function handleScroll() {
      if (window.scrollY > 10) {
        navbar.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
      } else {
        navbar.style.boxShadow = 'none';
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
  }

  // ==========================================
  // 5. Hero Theme Toggle (Dark Photo Mode / White Mode)
  // ==========================================

  function initHeroThemeToggle() {
    var toggleBtn = document.getElementById('heroThemeToggle');
    var hero = document.getElementById('hero');
    var toggleText = document.getElementById('themeToggleText');
    if (!toggleBtn || !hero) return;

    // Load saved preference if any
    var savedTheme = localStorage.getItem('ugm_hero_theme');
    if (savedTheme === 'white') {
      hero.classList.add('hero-white-mode');
      document.body.classList.add('hero-white-active');
      if (toggleText) toggleText.textContent = 'Mode Gelap';
    }

    toggleBtn.addEventListener('click', function () {
      var isWhite = hero.classList.toggle('hero-white-mode');
      document.body.classList.toggle('hero-white-active', isWhite);

      if (isWhite) {
        localStorage.setItem('ugm_hero_theme', 'white');
        if (toggleText) toggleText.textContent = 'Mode Gelap';
      } else {
        localStorage.setItem('ugm_hero_theme', 'dark');
        if (toggleText) toggleText.textContent = 'Mode Putih';
      }
    });
  }

  // ==========================================
  // 6. Dynamic Public Testimonials (Rating User & Mitra)
  // ==========================================

  var API_BASE = (window.UGM_CONFIG && window.UGM_CONFIG.API_BASE) ? String(window.UGM_CONFIG.API_BASE).replace(/\/+$/, '') : (window.location.port === '5500')
    ? ('http://' + (window.location.hostname || 'localhost') + ':5000/api')
    : '/api';

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatStars(rating) {
    var n = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function renderPublicTestimonials(apiReviews) {
    var grid = document.getElementById('publicTestimonialsGrid') || document.querySelector('.testimonials-grid');
    if (!grid) return;

    var localReviews = [];
    try {
      var parsed = JSON.parse(localStorage.getItem('ugm_public_reviews_v1') || '[]');
      if (Array.isArray(parsed)) localReviews = parsed;
    } catch (e) {}

    var combined = [];
    var seenKeys = {};

    localReviews.forEach(function (r) {
      if (!r || !r.komentar) return;
      var key = (String(r.nama_pengulas || '') + '|' + String(r.komentar || '')).toLowerCase();
      if (seenKeys[key]) return;
      seenKeys[key] = true;
      combined.push(r);
    });

    (apiReviews || []).forEach(function (r) {
      if (!r || !r.komentar) return;
      var key = (String(r.nama_pengulas || r.user_nama || '') + '|' + String(r.komentar || '')).toLowerCase();
      if (seenKeys[key]) return;
      seenKeys[key] = true;
      combined.push(r);
    });

    // Remove previously injected dynamic cards before re-rendering
    grid.querySelectorAll('.js-dynamic-testimonial').forEach(function (el) {
      el.remove();
    });

    if (!combined.length) return;
    var emptyMsg = document.getElementById('emptyTestimonialsMsg');
    if (emptyMsg) emptyMsg.style.display = 'none';

    var fragment = document.createDocumentFragment();
    combined.slice(0, 9).forEach(function (rev) {
      var name = rev.nama_pengulas || rev.user_nama || 'Pelanggan UGM';
      var roleRaw = rev.role_pengulas || (rev.user_role === 'mitra' ? 'Mitra Grosir' : 'Pelanggan Umum');
      var variety = rev.varietas || 'Mangga Grade A UGM';
      var roleLabel = roleRaw + (variety ? (' • ' + variety) : '');
      var initials = name.trim().split(/\s+/).slice(0, 2).map(function (w) { return (w[0] || '').toUpperCase(); }).join('') || 'UG';
      var isMitra = String(roleRaw).toLowerCase().indexOf('mitra') !== -1;
      var badgeBg = isMitra ? '#dcfce7' : '#e0f2fe';
      var badgeColor = isMitra ? '#15803d' : '#0369a1';

      var card = document.createElement('div');
      card.className = 'testimonial-card js-dynamic-testimonial is-visible';
      card.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:0.75rem;">' +
          '<div class="testimonial-stars" style="margin-bottom:0;">' + formatStars(rev.rating) + '</div>' +
          '<span style="font-size:0.7rem;font-weight:700;padding:2px 8px;border-radius:999px;background:' + badgeBg + ';color:' + badgeColor + ';">' +
            escapeHtml(isMitra ? 'Mitra Grosir' : 'Pelanggan Terverifikasi') +
          '</span>' +
        '</div>' +
        '<p class="testimonial-text">"' + escapeHtml(rev.komentar) + '"</p>' +
        '<div class="testimonial-author">' +
          '<div class="testimonial-avatar" style="background:#16a34a;color:#ffffff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.85rem;">' +
            escapeHtml(initials) +
          '</div>' +
          '<div>' +
            '<p class="testimonial-name">' + escapeHtml(name) + '</p>' +
            '<p class="testimonial-role">' + escapeHtml(roleLabel) + '</p>' +
          '</div>' +
        '</div>';
      fragment.appendChild(card);
    });

    grid.insertBefore(fragment, grid.firstChild);
  }

  function initPublicTestimonials() {
    var grid = document.getElementById('publicTestimonialsGrid') || document.querySelector('.testimonials-grid');
    if (!grid) return;

    var latestApiReviews = [];
    // Render local reviews immediately
    renderPublicTestimonials(latestApiReviews);

    // Fetch live reviews from MySQL API
    fetch(API_BASE + '/reviews', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && Array.isArray(data.reviews)) {
          latestApiReviews = data.reviews;
          renderPublicTestimonials(latestApiReviews);
        }
      })
      .catch(function () {});

    // Auto-update if user submits rating in another tab
    window.addEventListener('storage', function (ev) {
      if (!ev || ev.key === 'ugm_public_reviews_v1') {
        renderPublicTestimonials(latestApiReviews);
      }
    });
  }

  function initBerandaProducts() {
    var grid = document.getElementById('berandaProductsGrid');
    if (!grid) return;

    fetch(API_BASE + '/produk', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = (data && Array.isArray(data.varieties)) ? data.varieties : [];
        if (!list.length) {
          grid.innerHTML = '<div style="grid-column:1 / -1;text-align:center;padding:2.5rem;color:#64748b;">Belum ada produk yang ditambahkan. Admin dapat menambahkan produk melalui Dashboard Admin.</div>';
          return;
        }
        grid.innerHTML = list.slice(0, 4).map(function (p) {
          var rawImg = (p.gambar && String(p.gambar).trim() !== '') ? String(p.gambar).trim() : '../gallery/logo-gajah-madu.png';
          var img = rawImg;
          if (rawImg.indexOf('/halaman-utama/gallery/') === 0) {
            img = '../gallery/' + rawImg.slice('/halaman-utama/gallery/'.length);
          } else if (rawImg.indexOf('/storage/uploads/') === 0 && window.location.port === '5500') {
            img = 'http://' + (window.location.hostname || 'localhost') + ':5000' + rawImg;
          }
          var stokKg = Number(p.stok_kg || 0);
          var badgeClass = stokKg > 0 ? 'badge-green' : 'badge-yellow';
          var badgeText = stokKg > 0 ? 'Tersedia' : 'Pre-Order';
          var price = Number(p.pricePerCrate || (p.harga_grosir ? p.harga_grosir * (p.berat_per_peti || 10) : 0));
          var berat = Number(p.berat_per_peti || 10);
          var slug = p.slug || ('produk-' + p.id_produk);
          return (
            '<div class="product-card animate-up is-visible">' +
              '<div class="product-img">' +
                '<span class="badge ' + badgeClass + '">' + badgeText + '</span>' +
                '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(p.name) + '" />' +
              '</div>' +
              '<div class="product-body">' +
                '<h3 class="product-name">' + escapeHtml(p.name) + '</h3>' +
                '<p class="product-price">Rp ' + price.toLocaleString('id-ID') + ' <span class="product-unit">/peti (' + berat + ' kg)</span></p>' +
                '<p class="product-stock">Stok: ' + stokKg.toLocaleString('id-ID') + ' Kg • ' + escapeHtml(p.origin || '-') + '</p>' +
                '<a href="../katalog/pesan-sekarang.html?id=' + encodeURIComponent(slug) + '" class="btn btn-primary btn-block">Pesan Sekarang</a>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      })
      .catch(function () {
        grid.innerHTML = '<div style="grid-column:1 / -1;text-align:center;padding:2rem;color:#64748b;">Gagal memuat produk dari server.</div>';
      });
  }

  // ==========================================
  // Init
  // ==========================================

  document.addEventListener('DOMContentLoaded', function () {
    initScrollAnimations();
    initNavbarToggle();
    initFaqAccordion();
    initNavbarScroll();
    initHeroThemeToggle();
    initBerandaProducts();
    initPublicTestimonials();
  });
})();
