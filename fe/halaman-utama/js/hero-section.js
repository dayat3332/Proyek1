/**
 * hero-section.js
 *
 * Handles entrance animations for the hero section.
 * Uses IntersectionObserver to add the "is-visible" class when elements
 * scroll into view — this mirrors Framer Motion's "initial" / "animate" behaviour.
 */

(function () {
  'use strict';

  /**
   * Observe elements and add `is-visible` once they enter the viewport.
   * @param {string} selector - CSS selector for elements to observe
   * @param {object} [options]  - IntersectionObserver options
   */
  function animateOnScroll(selector, options) {
    var defaults = {
      root: null,
      rootMargin: '0px',
      threshold: 0.15,
    };

    var config = Object.assign({}, defaults, options);

    var elements = document.querySelectorAll(selector);
    if (!elements.length) return;

    // If IntersectionObserver is not supported, just show everything immediately
    if (!('IntersectionObserver' in window)) {
      elements.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target); // animate only once
        }
      });
    }, config);

    elements.forEach(function (el) {
      observer.observe(el);
    });
  }

  // Run when DOM is ready
  document.addEventListener('DOMContentLoaded', function () {
    // Animate the text column (staggered children via CSS delays)
    animateOnScroll('.animate-in', { threshold: 0.1 });

    // Animate the image cards
    animateOnScroll('.animate-image', { threshold: 0.1 });
  });
})();
