(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     Footer year
  --------------------------------------------------------- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------------------------------------------------
     Nav: compact on scroll + mobile toggle
  --------------------------------------------------------- */
  var nav = document.getElementById('nav');
  var navToggle = document.getElementById('navToggle');
  var navLinks = document.querySelector('.nav__links');

  function onScroll() {
    if (window.scrollY > 40) {
      nav.classList.add('is-scrolled');
    } else {
      nav.classList.remove('is-scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var isOpen = navLinks.classList.toggle('is-open');
      navToggle.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navLinks.classList.remove('is-open');
        navToggle.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------------------------------------------------------
     Scroll-reveal via IntersectionObserver
  --------------------------------------------------------- */
  var revealEls = document.querySelectorAll('.reveal');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------------------------------------------------------
     Hero parallax (lightweight, CSS transform only)
  --------------------------------------------------------- */
  var heroBg = document.getElementById('heroBg');
  var hero = document.getElementById('hero');

  if (heroBg && hero && !prefersReducedMotion) {
    var ticking = false;

    function updateParallax() {
      var rect = hero.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        var offset = rect.top * 0.15;
        heroBg.style.transform = 'translate3d(0, ' + offset + 'px, 0)';
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });
  }

  /* ---------------------------------------------------------
     Services accordion
  --------------------------------------------------------- */
  document.querySelectorAll('.service-card__toggle').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;

    btn.addEventListener('click', function () {
      var isOpen = btn.classList.contains('is-open');

      if (isOpen) {
        panel.style.maxHeight = '0px';
      } else {
        panel.style.maxHeight = panel.scrollHeight + 'px';
      }

      btn.classList.toggle('is-open', !isOpen);
      btn.setAttribute('aria-expanded', String(!isOpen));
      panel.setAttribute('aria-hidden', String(isOpen));
      btn.querySelector('span').textContent = isOpen ? 'View details →' : 'Show Less';
    });
  });

  /* ---------------------------------------------------------
     Service CTA -> Contact form service select
  --------------------------------------------------------- */
  var serviceSelect = document.getElementById('service');
  if (serviceSelect) {
    document.querySelectorAll('.service-card__cta').forEach(function (link) {
      link.addEventListener('click', function () {
        var service = link.getAttribute('data-service');
        if (service) serviceSelect.value = service;
      });
    });
  }

  /* ---------------------------------------------------------
     Projects lightbox — image + title + caption, with
     prev/next navigation across all projects.
  --------------------------------------------------------- */
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxTitle = document.getElementById('lightboxTitle');
  var lightboxCaption = document.getElementById('lightboxCaption');
  var lightboxClose = document.getElementById('lightboxClose');
  var lightboxPrev = document.getElementById('lightboxPrev');
  var lightboxNext = document.getElementById('lightboxNext');
  var lastFocused = null;
  var lightboxItems = [];
  var lightboxIndex = 0;

  if (lightbox && lightboxImg && lightboxClose) {
    var projectCards = document.querySelectorAll('.project-card');

    lightboxItems = Array.prototype.map.call(projectCards, function (card) {
      var img = card.querySelector('img');
      return {
        src: img.src,
        alt: img.alt,
        title: card.getAttribute('data-title') || img.alt,
        caption: card.getAttribute('data-caption') || ''
      };
    });

    function renderLightbox(index) {
      var item = lightboxItems[index];
      lightboxImg.src = item.src;
      lightboxImg.alt = item.alt;
      if (lightboxTitle) lightboxTitle.textContent = item.title;
      if (lightboxCaption) lightboxCaption.textContent = item.caption;
    }

    function openLightbox(index) {
      lastFocused = document.activeElement;
      lightboxIndex = index;
      renderLightbox(lightboxIndex);
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      lightboxClose.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastFocused) lastFocused.focus();
    }

    function showNext() {
      lightboxIndex = (lightboxIndex + 1) % lightboxItems.length;
      renderLightbox(lightboxIndex);
    }

    function showPrev() {
      lightboxIndex = (lightboxIndex - 1 + lightboxItems.length) % lightboxItems.length;
      renderLightbox(lightboxIndex);
    }

    projectCards.forEach(function (card, index) {
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'View project: ' + (card.getAttribute('data-title') || ''));

      card.addEventListener('click', function () { openLightbox(index); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(index);
        }
      });
    });

    lightboxClose.addEventListener('click', closeLightbox);

    if (lightboxPrev) {
      lightboxPrev.addEventListener('click', function (e) {
        e.stopPropagation();
        showPrev();
      });
    }

    if (lightboxNext) {
      lightboxNext.addEventListener('click', function (e) {
        e.stopPropagation();
        showNext();
      });
    }

    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') showNext();
      if (e.key === 'ArrowLeft') showPrev();
    });

    /* "Explore the Work" opens the lightbox on the featured project */
    var exploreBtn = document.getElementById('projectsExplore');
    if (exploreBtn) {
      var featuredIndex = Array.prototype.findIndex.call(projectCards, function (c) {
        return c.classList.contains('project-card--featured');
      });
      exploreBtn.addEventListener('click', function () {
        openLightbox(featuredIndex >= 0 ? featuredIndex : 0);
      });
    }
  }

  /* ---------------------------------------------------------
     Welcome popup — shows 1.5s after every page load (fresh
     visit, reload, or reopening the site), not persisted.
  --------------------------------------------------------- */
  var popupModal = document.getElementById('popupModal');

  if (popupModal) {
    var popupClose = document.getElementById('popupModalClose');
    var popupCta = document.getElementById('popupModalCta');
    var popupLastFocused = null;

    function openPopup() {
      popupLastFocused = document.activeElement;
      popupModal.classList.add('is-open');
      popupModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (popupClose) popupClose.focus();
    }

    function closePopup() {
      popupModal.classList.remove('is-open');
      popupModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (popupLastFocused) popupLastFocused.focus();
    }

    window.setTimeout(openPopup, 1500);

    if (popupClose) popupClose.addEventListener('click', closePopup);

    popupModal.addEventListener('click', function (e) {
      if (e.target === popupModal) closePopup();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && popupModal.classList.contains('is-open')) closePopup();
    });

    if (popupCta) {
      popupCta.addEventListener('click', function () {
        closePopup();
        var aboutSection = document.getElementById('about');
        if (aboutSection) aboutSection.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      });
    }
  }

  /* ---------------------------------------------------------
     Team profile modal
  --------------------------------------------------------- */
  var teamModal = document.getElementById('teamModal');

  if (teamModal) {
    var teamModalClose = document.getElementById('teamModalClose');
    var teamModalImg = document.getElementById('teamModalImg');
    var teamModalName = document.getElementById('teamModalName');
    var teamModalRole = document.getElementById('teamModalRole');
    var teamModalBio = document.getElementById('teamModalBio');
    var teamLastFocused = null;

    function openTeamModal(card) {
      var photo = card.querySelector('.team__photo');
      teamLastFocused = document.activeElement;
      teamModalImg.src = photo.src;
      teamModalImg.alt = photo.alt;
      teamModalName.textContent = card.getAttribute('data-name');
      teamModalRole.textContent = card.getAttribute('data-role');
      teamModalBio.textContent = card.getAttribute('data-bio');
      teamModal.classList.add('is-open');
      teamModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      teamModalClose.focus();
    }

    function closeTeamModal() {
      teamModal.classList.remove('is-open');
      teamModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (teamLastFocused) teamLastFocused.focus();
    }

    document.querySelectorAll('.team__view-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.team__card');
        if (card) openTeamModal(card);
      });
    });

    teamModalClose.addEventListener('click', closeTeamModal);
    teamModal.addEventListener('click', function (e) {
      if (e.target === teamModal) closeTeamModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && teamModal.classList.contains('is-open')) closeTeamModal();
    });
  }

  /* ---------------------------------------------------------
     Contact form
     NOTE: action points to contact-handler.php, to be built
     once cPanel/PHP hosting is live (see briefing section 8).
     This handles client-side UX only; server-side processing
     is a separate, later step.
  --------------------------------------------------------- */
  var form = document.getElementById('contactForm');
  var formStatus = document.getElementById('formStatus');

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      formStatus.textContent = 'Sending…';

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      })
        .then(function (res) {
          if (res.ok) {
            formStatus.textContent = 'Thanks! Your message has been sent — we\'ll be in touch soon.';
            form.reset();
          } else {
            throw new Error('Request failed');
          }
        })
        .catch(function () {
          formStatus.textContent = 'Something went wrong. Please call us at 713-255-2361 or try again.';
        });
    });
  }
})();
