/**
 * main.js - Katalog Pasokan Mangga
 *
 * 1. Live Search & Category Filtering
 * 2. Booking Modal / Action Handling
 * 3. Mobile Navbar Toggle
 * 4. Scroll Animations
 */

(function () {
  'use strict';

  // 1. Live Search & Category Filter
  function initCatalogFilter() {
    var searchInput = document.getElementById('catalogSearch');
    var filterChips = document.querySelectorAll('.filter-chip');
    var productCards = document.querySelectorAll('.catalog-card');
    var emptyState = document.getElementById('catalogEmpty');

    var currentCategory = 'all';
    var currentKeyword = '';

    function filterProducts() {
      var visibleCount = 0;

      productCards.forEach(function (card) {
        var cardCategory = card.getAttribute('data-category') || '';
        var cardText = (card.innerText || '').toLowerCase();

        var matchesCategory = (currentCategory === 'all') || (cardCategory.indexOf(currentCategory) !== -1);
        var matchesSearch = !currentKeyword || (cardText.indexOf(currentKeyword) !== -1);

        if (matchesCategory && matchesSearch) {
          card.style.display = 'flex';
          visibleCount++;
        } else {
          card.style.display = 'none';
        }
      });

      if (emptyState) {
        if (visibleCount === 0) {
          emptyState.classList.add('is-active');
        } else {
          emptyState.classList.remove('is-active');
        }
      }
    }

    // Keyword search event
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        currentKeyword = (e.target.value || '').trim().toLowerCase();
        filterProducts();
      });
    }

    // Category chips click event
    filterChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        filterChips.forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');

        currentCategory = chip.getAttribute('data-filter') || 'all';
        filterProducts();
      });
    });
  }

  // 2. Pesan Sekarang Action (Navigate to E-Commerce Product Order Page)
  function initBookingButtons() {
    var buttons = document.querySelectorAll('.btn-booking');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var href = btn.getAttribute('href');
        if (href && href.indexOf('pesan-sekarang.html') !== -1) {
          // Let anchor navigate naturally to pesan-sekarang.html
          return;
        }
        e.preventDefault();
        var card = btn.closest('.catalog-card');
        var productId = card ? (card.getAttribute('data-product-id') || 'gedong-gincu') : 'gedong-gincu';
        window.location.href = 'pesan-sekarang.html?id=' + encodeURIComponent(productId);
      });
    });

    // Click on image or title also opens product page
    var cards = document.querySelectorAll('.catalog-card');
    cards.forEach(function (card) {
      var productId = card.getAttribute('data-product-id') || 'gedong-gincu';
      var imgWrap = card.querySelector('.catalog-img-wrap');
      var titleEl = card.querySelector('.catalog-product-title');
      [imgWrap, titleEl].forEach(function (el) {
        if (!el) return;
        el.style.cursor = 'pointer';
        el.addEventListener('click', function () {
          window.location.href = 'pesan-sekarang.html?id=' + encodeURIComponent(productId);
        });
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

  // Initialize all on DOM ready
  document.addEventListener('DOMContentLoaded', function () {
    initCatalogFilter();
    initBookingButtons();
    initNavbarToggle();
    initScrollAnimations();
    initNavbarScroll();
  });
})();
