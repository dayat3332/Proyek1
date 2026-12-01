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
        title: 'Sentra Indramayu & Packing House Utama',
        address: 'Kawasan Agrobisnis Sentra Pantura, Jl. Raya Cisantana Blok 04, Pasekan, Indramayu, Jawa Barat 45222',
        embedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d126909.8407983637!2d108.23932822851493!3d-6.337968560867086!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2e6eb942fdf4615b%3A0xc3f631ff30bf8674!2sIndramayu%2C%20Kabupaten%20Indramayu%2C%20Jawa%20Barat!5e0!3m2!1sid!2sid!4v1700000000000!5m2!1sid!2sid',
        mapsLink: 'https://maps.google.com/?q=Indramayu+Jawa+Barat'
      },
      probolinggo: {
        title: 'Hub Jawa Timur & Cold Storage Probolinggo',
        address: 'Kompleks Gudang Agro Tongas No. 12, Jalur Pantura Probolinggo, Jawa Timur 67252',
        embedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d63255.4839818817!2d113.1705602492167!3d-7.765610850259857!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd7adc9efebc705%3A0xa19c8f041797c02b!2sProbolinggo%2C%20Jawa%20Timur!5e0!3m2!1sid!2sid!4v1700000000001!5m2!1sid!2sid',
        mapsLink: 'https://maps.google.com/?q=Tongas+Probolinggo+Jawa+Timur'
      },
      jakarta: {
        title: 'Kantor Pusat Logistik B2B Jakarta',
        address: 'Kawasan Niaga Agro Gajah Mada, Jakarta Barat, DKI Jakarta 11130',
        embedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3966.8624238515324!2d106.81423457586747!3d-6.149168960275811!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2e69f60640d9b4b9%3A0x6b87d853e3fa2990!2sJl.%20Gajah%20Mada%2C%20Kota%20Jakarta%20Barat!5e0!3m2!1sid!2sid!4v1700000000002!5m2!1sid!2sid',
        mapsLink: 'https://maps.google.com/?q=Jl.+Gajah+Mada+Jakarta+Barat'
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
