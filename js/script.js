(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     Footer year
  --------------------------------------------------------- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------------------------------------------------
     Nav: integrated into the hero, solid and compact on scroll,
     Company submenu, mobile panel and active-section indicator.
  --------------------------------------------------------- */
  var nav = document.getElementById('nav');
  var navMenu = document.getElementById('navMenu');
  var navToggle = document.getElementById('navToggle');
  var companyToggle = document.getElementById('companyToggle');
  var companyMenu = document.getElementById('companyMenu');

  function onScroll() {
    if (window.scrollY > 40) {
      nav.classList.add('is-scrolled');
    } else {
      nav.classList.remove('is-scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* --- Company submenu --- */
  function setSubmenu(open) {
    if (!companyToggle || !companyMenu) return;
    companyMenu.classList.toggle('is-open', open);
    companyToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (companyToggle && companyMenu) {
    var subItem = companyToggle.closest('.nav__item--has-sub');
    var pointerMenu = window.matchMedia('(hover: hover) and (min-width: 900px)');
    var closeTimer = null;

    companyToggle.addEventListener('click', function (e) {
      /* With a mouse on desktop the pointer already opened the submenu, so a
         click must not close what the user is about to use. Keyboard
         activation (detail === 0) and touch keep the toggle behaviour. */
      if (e.detail > 0 && pointerMenu.matches) {
        setSubmenu(true);
        return;
      }
      setSubmenu(companyToggle.getAttribute('aria-expanded') !== 'true');
    });

    /* Desktop pointer: opens on hover and stays open while the pointer is
       over the trigger or the panel. The short delay forgives a pointer
       that clips the corner on its way down. Touch keeps using the click. */
    if (subItem) {
      subItem.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'touch' || !pointerMenu.matches) return;
        window.clearTimeout(closeTimer);
        setSubmenu(true);
      });

      subItem.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'touch' || !pointerMenu.matches) return;
        window.clearTimeout(closeTimer);
        closeTimer = window.setTimeout(function () { setSubmenu(false); }, 220);
      });

      subItem.addEventListener('focusout', function (e) {
        if (subItem.contains(e.relatedTarget) || subItem.matches(':hover')) return;
        setSubmenu(false);
      });
    }

    /* Closing the submenu must work with the keyboard alone */
    nav.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (companyToggle.getAttribute('aria-expanded') !== 'true') return;
      setSubmenu(false);
      companyToggle.focus();
    });

    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target)) setSubmenu(false);
    });

    nav.addEventListener('focusout', function (e) {
      if (!nav.contains(e.relatedTarget)) setSubmenu(false);
    });
  }

  /* --- Mobile panel --- */
  function setMobileMenu(open) {
    if (!navMenu || !navToggle) return;
    navMenu.classList.toggle('is-open', open);
    navToggle.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (!open) setSubmenu(false);
  }

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function () {
      setMobileMenu(!navMenu.classList.contains('is-open'));
    });

    navMenu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMobileMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navMenu.classList.contains('is-open')) {
        setMobileMenu(false);
        navToggle.focus();
      }
    });
  }

  /* --- Active section indicator --- */
  var navTargets = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]:not(.nav__cta):not(.nav__logo)'))
    .map(function (link) {
      return { link: link, section: document.getElementById(link.getAttribute('href').slice(1)) };
    })
    .filter(function (item) { return item.section; })
    /* The menu lists the Company sections before Services, but on the page
       Services comes first. The indicator walks the list top-down, so it has
       to be ordered the way the page is, not the way the menu is. */
    .sort(function (a, b) {
      return a.section.compareDocumentPosition(b.section) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });

  if (navTargets.length) {
    var activeTicking = false;

    function updateActiveSection() {
      activeTicking = false;
      var offset = (nav.classList.contains('is-scrolled') ? 62 : 88) + 24;
      var current = null;

      navTargets.forEach(function (item) {
        if (item.section.getBoundingClientRect().top <= offset) current = item;
      });

      navTargets.forEach(function (item) {
        item.link.classList.toggle('is-active', item === current);
      });

      /* The submenu lives under "Company": light it up for its sections */
      if (companyToggle) {
        companyToggle.classList.toggle('is-active', !!(current && companyMenu.contains(current.link)));
      }
    }

    window.addEventListener('scroll', function () {
      if (!activeTicking) {
        window.requestAnimationFrame(updateActiveSection);
        activeTicking = true;
      }
    }, { passive: true });
    updateActiveSection();
  }

  /* ---------------------------------------------------------
     Entrance animations via IntersectionObserver.
     Direction, intensity and delay come from the markup
     (data-reveal / --reveal-delay), so one observer drives the
     whole system.
  --------------------------------------------------------- */
  var revealEls = document.querySelectorAll('.reveal, [data-reveal]');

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
     Services accordion — one service open at a time.
     The panel height is handled entirely in CSS (0fr -> 1fr),
     so nothing here measures or caps a height and the content
     can never be clipped.
  --------------------------------------------------------- */
  var svcHeads = Array.prototype.slice.call(document.querySelectorAll('.svc-row__head[aria-controls]'));

  if (svcHeads.length) {
    svcHeads.forEach(function (head) {
      var row = head.closest('.svc-row');
      if (!row) return;

      head.addEventListener('click', function () {
        var willOpen = !row.classList.contains('is-open');

        /* Collapse whatever else is open, so the active service always
           keeps the visual weight of the section. */
        svcHeads.forEach(function (other) {
          var otherRow = other.closest('.svc-row');
          if (!otherRow || otherRow === row) return;
          otherRow.classList.remove('is-open');
          other.setAttribute('aria-expanded', 'false');
        });

        row.classList.toggle('is-open', willOpen);
        head.setAttribute('aria-expanded', String(willOpen));
      });
    });
  }

  /* ---------------------------------------------------------
     Service CTA -> Contact form service select
  --------------------------------------------------------- */
  var serviceSelect = document.getElementById('service');
  if (serviceSelect) {
    document.querySelectorAll('.svc-cta').forEach(function (link) {
      var service = link.getAttribute('data-service');
      /* Reserved slots carry no service name and must never reach the form */
      if (!service) return;
      link.addEventListener('click', function () {
        serviceSelect.value = service;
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
