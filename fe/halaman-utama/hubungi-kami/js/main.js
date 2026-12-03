/**
 * main.js - Hubungi Kami
 *
 * 1. B2B Consultation Form Submission (WhatsApp Integration)
 * 2. Interactive Map Sentra Switcher
 * 3. Mobile Navbar Toggle
 * 4. Scroll Animations
 */

(function () {
  'use strict';

  // 1. Form Submission Handler
  function initContactForm() {
    var form = document.getElementById('b2bContactForm');
    var successBanner = document.getElementById('formSuccessBanner');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var picName = document.getElementById('picName').value.trim();
      var companyName = document.getElementById('companyName').value.trim();
      var phoneNum = document.getElementById('phoneNum').value.trim();
      var partnershipType = document.getElementById('partnershipType').value;
      var notes = document.getElementById('orderNotes').value.trim();

      if (!picName || !companyName || !phoneNum) {
        alert('Mohon lengkapi Nama PIC, Nama Perusahaan, dan Nomor WhatsApp Anda.');
        return;
      }

      var text = 'Halo Tim Kemitraan UGM Gajah Madu,\n\n' +
        'Saya ingin mengajukan Konsultasi Pasokan Mangga B2B:\n' +
        '• Nama PIC: ' + picName + '\n' +
        '• Perusahaan: ' + companyName + '\n' +
        '• WhatsApp: ' + phoneNum + '\n' +
        '• Profil Kemitraan: ' + (partnershipType || 'Belum Ditentukan') + '\n' +
        '• Detail Kebutuhan & Tonase: ' + (notes || '-') + '\n\n' +
        'Mohon kirimkan penawaran harga grosir dan jadwal ketersediaan panen minggu ini. Terima kasih!';

      var waUrl = 'https://wa.me/' + (window.WA_CS_NUMBER || '6282138409123') + '?text=' + encodeURIComponent(text);

      if (successBanner) {
        successBanner.classList.add('is-active');
      }

      window.open(waUrl, '_blank', 'noopener');
    });
  }

  // 2. Interactive Map Switcher
  function initMapTabs() {
    var tabBtns = document.querySelectorAll('.map-tab-btn');
    var mapIframe = document.getElementById('mapIframe');
    var mapTitle = document.getElementById('mapOverlayTitle');
    var mapAddress = document.getElementById('mapOverlayAddress');
    var mapDirectionBtn = document.getElementById('mapDirectionBtn');

    var locations = {
      indramayu: {
        title: 'Lokasi Mitra — Krasak, Jatibarang, Indramayu',
        address: 'Desa Krasak, Kec. Jatibarang, Kabupaten Indramayu, Jawa Barat 45273 (H7RQ+JCW • -6.4083995, 108.2885634)',
        embedUrl: 'https://maps.google.com/maps?q=-6.4083995,108.2885634&hl=id&z=16&output=embed',
        mapsLink: 'https://www.google.com/maps/search/?api=1&query=-6.4083995,108.2885634'
      }
    };

    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        tabBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');

        var locKey = btn.getAttribute('data-location') || 'indramayu';
        var locData = locations[locKey];

        if (locData) {
          if (mapIframe) mapIframe.src = locData.embedUrl;
          if (mapTitle) mapTitle.innerText = locData.title;
          if (mapAddress) mapAddress.innerText = locData.address;
          if (mapDirectionBtn) mapDirectionBtn.href = locData.mapsLink;
        }
      });
    });
  }

  // 3. Mobile Navbar Toggle
  function initNavbarToggle() {
    var toggle = document.getElementById('navbarToggle');
    var mobile = document.getElementById('navbarMobile');
    if (!toggle || !mobile) return;

    toggle.addEventListener('click', function () {
      mobile.classList.toggle('is-open');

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

  // 4. Scroll Animations
  function initScrollAnimations() {
    var targets = document.querySelectorAll('.animate-up');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-visible'); });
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

    targets.forEach(function (el) { observer.observe(el); });
  }

  // 5. Navbar Shadow on Scroll
  function initNavbarScroll() {
    var navbar = document.getElementById('navbar');
    if (!navbar) return;

    function handleScroll() {
      if (window.scrollY > 10) {
        navbar.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.08)';
      } else {
        navbar.style.boxShadow = 'none';
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', function () {
    initContactForm();
    initMapTabs();
    initNavbarToggle();
    initScrollAnimations();
    initNavbarScroll();
  });
})();
