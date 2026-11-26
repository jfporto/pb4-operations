(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     Scroll lock shared by every overlay. Counted, so one overlay
     closing cannot unlock the page while another is still open,
     and the scroll position is restored exactly on release.
  --------------------------------------------------------- */
  var scrollLock = (function () {
    var depth = 0;
    var savedY = 0;

    return {
      on: function () {
        if (depth++ > 0) return;
        savedY = window.pageYOffset || document.documentElement.scrollTop || 0;
        document.body.style.top = -savedY + 'px';
        document.body.classList.add('is-scroll-locked');
      },
      off: function () {
        if (depth === 0) return;
        if (--depth > 0) return;
        document.body.classList.remove('is-scroll-locked');
        document.body.style.top = '';
        /* The page scrolls smoothly by default; restoring a position
           must not be animated. */
        var root = document.documentElement;
        var previous = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo(0, savedY);
        root.style.scrollBehavior = previous;
      }
    };
  })();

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
     How We Work — the hover state only exists once the entrance
     sequence has finished, so the two never overlap.
  --------------------------------------------------------- */
  var howTimeline = document.querySelector('.how__timeline');

  if (howTimeline) {
    var howMarkers = howTimeline.querySelectorAll('.how__marker');
    var lastMarker = howMarkers[howMarkers.length - 1];
    /* 4 steps x 380ms stagger + 280ms offset + a 540ms animation */
    var howSequence = 4 * 380 + 540 + 300;

    function settleTimeline() {
      howTimeline.classList.add('is-settled');
    }

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      settleTimeline();
    } else {
      if (lastMarker) {
        lastMarker.addEventListener('animationend', function (e) {
          if (e.animationName === 'how-marker-on') settleTimeline();
        });
      }

      /* Fallback for the case where the animation never reports back:
         wait for the sequence to be over, never settle before it. */
      function scheduleSettle() {
        window.setTimeout(settleTimeline, howSequence);
      }

      if (howTimeline.classList.contains('is-visible')) {
        scheduleSettle();
      } else if ('MutationObserver' in window) {
        var howWatcher = new MutationObserver(function () {
          if (!howTimeline.classList.contains('is-visible')) return;
          howWatcher.disconnect();
          scheduleSettle();
        });
        howWatcher.observe(howTimeline, { attributes: true, attributeFilter: ['class'] });
      }
    }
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

      /* Nothing is pre-selected and nothing is restored from an earlier
         visit: with JavaScript on, every service starts collapsed and
         only the visitor's own click opens one. The markup already ships
         closed, so this never causes a flash — it only guarantees the
         state if a browser ever restores one. */
      row.classList.remove('is-open');
      head.setAttribute('aria-expanded', 'false');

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
        /* Only select an option the form actually offers */
        var exists = Array.prototype.some.call(serviceSelect.options, function (opt) {
          return opt.value === service;
        });
        if (!exists) return;
        serviceSelect.value = service;
        serviceSelect.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  }

  /* ---------------------------------------------------------
     Projects lightbox.

     Each gallery item is a real link to its own photograph, so the
     work is reachable with JavaScript off. This upgrades those
     links into a viewer: one project at a time, with its
     identification, its position in the gallery and prev/next.
  --------------------------------------------------------- */
  var lightbox = document.getElementById('lightbox');
  var projectLinks = Array.prototype.slice.call(document.querySelectorAll('[data-project]'));

  if (lightbox && projectLinks.length) {
    var lbImage = document.getElementById('lbImage');
    var lbCat = document.getElementById('lbCat');
    var lbTitle = document.getElementById('lbTitle');
    var lbNote = document.getElementById('lbNote');
    var lbIndexEl = document.getElementById('lbIndex');
    var lbTotalEl = document.getElementById('lbTotal');
    var lbLive = document.getElementById('lbLive');
    var lbClose = document.getElementById('lbClose');
    var lbPrev = document.getElementById('lbPrev');
    var lbNext = document.getElementById('lbNext');
    var lbStage = lightbox.querySelector('.lb__stage');

    var lbItems = projectLinks.map(function (link) {
      var img = link.querySelector('img');
      return {
        src: link.getAttribute('href') || (img && img.src),
        alt: (img && img.getAttribute('alt')) || '',
        category: link.getAttribute('data-category') || '',
        title: link.getAttribute('data-title') || '',
        note: link.getAttribute('data-note') || ''
      };
    });

    var lbIndex = 0;
    var lbOpener = null;
    var lbSwapTimer = null;
    var lbHideTimer = null;
    var lbPreloaded = {};

    if (lbTotalEl) lbTotalEl.textContent = String(lbItems.length);

    function lbPreload(index) {
      var item = lbItems[(index + lbItems.length) % lbItems.length];
      if (!item || lbPreloaded[item.src]) return;
      lbPreloaded[item.src] = true;
      var pre = new Image();
      pre.src = item.src;
    }

    function lbCommit(index) {
      var item = lbItems[index];
      lbImage.src = item.src;
      lbImage.alt = item.alt;
      if (lbCat) {
        lbCat.textContent = item.category;
        lbCat.hidden = !item.category;
      }
      if (lbTitle) lbTitle.textContent = item.title;
      if (lbNote) {
        lbNote.textContent = item.note;
        lbNote.hidden = !item.note;
      }
      if (lbIndexEl) lbIndexEl.textContent = String(index + 1);
      if (lbLive) lbLive.textContent = item.title + ', ' + (index + 1) + ' of ' + lbItems.length;
      lightbox.classList.remove('is-swapping');
    }

    /* A swap fades the photograph out, waits for the next one to be
       decoded, and fades it back in — never a half-drawn image. */
    function lbRender(index, immediate) {
      lbIndex = index;
      lbPreload(index + 1);
      lbPreload(index - 1);
      window.clearTimeout(lbSwapTimer);

      if (immediate || prefersReducedMotion) {
        lbCommit(index);
        return;
      }

      lightbox.classList.add('is-swapping');

      var pending = new Image();
      var fired = false;

      function go() {
        if (fired || lbIndex !== index) return;
        fired = true;
        lbCommit(index);
      }

      pending.src = lbItems[index].src;

      lbSwapTimer = window.setTimeout(function () {
        if (pending.complete) {
          go();
        } else {
          pending.onload = go;
          pending.onerror = go;
          /* Never let a slow photograph hold the viewer blank */
          window.setTimeout(go, 600);
        }
      }, 170);
    }

    function lbFocusable() {
      return Array.prototype.filter.call(
        lightbox.querySelectorAll('button:not([disabled])'),
        function (el) { return el.offsetParent !== null || el === document.activeElement; }
      );
    }

    function lbOpen(index, opener) {
      lbOpener = opener || document.activeElement;
      window.clearTimeout(lbHideTimer);
      lightbox.hidden = false;
      lbRender(index, true);
      /* Flush the layout so the opening transition has a start state */
      void lightbox.offsetWidth;
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      scrollLock.on();
      if (lbClose) lbClose.focus();
    }

    function lbCloseView() {
      if (!lightbox.classList.contains('is-open')) return;
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      scrollLock.off();
      if (lbOpener && typeof lbOpener.focus === 'function') lbOpener.focus();
      lbHideTimer = window.setTimeout(function () {
        if (!lightbox.classList.contains('is-open')) lightbox.hidden = true;
      }, 260);
    }

    /* The gallery wraps: from the last project, next returns to the
       first. With the counter on screen the position is never lost. */
    function lbStep(delta) {
      lbRender((lbIndex + delta + lbItems.length) % lbItems.length);
    }

    projectLinks.forEach(function (link, index) {
      link.addEventListener('click', function (e) {
        /* Let modified clicks keep opening the photograph directly */
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        lbOpen(index, link);
      });
    });

    if (lbClose) lbClose.addEventListener('click', lbCloseView);
    if (lbPrev) lbPrev.addEventListener('click', function () { lbStep(-1); });
    if (lbNext) lbNext.addEventListener('click', function () { lbStep(1); });

    lightbox.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-lb-dismiss')) lbCloseView();
    });

    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('is-open')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        lbCloseView();
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        lbStep(1);
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        lbStep(-1);
        return;
      }

      if (e.key !== 'Tab') return;

      /* Focus trap */
      var focusable = lbFocusable();
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!lightbox.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });

    /* Horizontal swipe on the photograph. Vertical movement is left
       alone, so scrolling a narrow viewer still works. */
    if (lbStage && window.PointerEvent === undefined) {
      var touchX = 0;
      var touchY = 0;

      lbStage.addEventListener('touchstart', function (e) {
        touchX = e.changedTouches[0].clientX;
        touchY = e.changedTouches[0].clientY;
      }, { passive: true });

      lbStage.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - touchX;
        var dy = e.changedTouches[0].clientY - touchY;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        lbStep(dx < 0 ? 1 : -1);
      }, { passive: true });
    } else if (lbStage) {
      var swipeId = null;
      var swipeX = 0;
      var swipeY = 0;

      lbStage.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        swipeId = e.pointerId;
        swipeX = e.clientX;
        swipeY = e.clientY;
      });

      lbStage.addEventListener('pointerup', function (e) {
        if (e.pointerId !== swipeId) return;
        swipeId = null;
        var dx = e.clientX - swipeX;
        var dy = e.clientY - swipeY;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        lbStep(dx < 0 ? 1 : -1);
      });

      lbStage.addEventListener('pointercancel', function () { swipeId = null; });
    }

    /* The head link opens the gallery on the lead photograph */
    var galleryOpen = document.getElementById('projectsExplore');
    if (galleryOpen) {
      galleryOpen.addEventListener('click', function () {
        lbOpen(0, galleryOpen);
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
      scrollLock.on();
      if (popupClose) popupClose.focus();
    }

    function closePopup() {
      popupModal.classList.remove('is-open');
      popupModal.setAttribute('aria-hidden', 'true');
      scrollLock.off();
      if (popupLastFocused) popupLastFocused.focus();
    }

    window.setTimeout(function () {
      /* If the visitor is already looking at a project, the welcome
         message waits rather than interrupting. */
      if (lightbox && lightbox.classList.contains('is-open')) return;
      openPopup();
    }, 1500);

    if (popupClose) popupClose.addEventListener('click', closePopup);

    popupModal.addEventListener('click', function (e) {
      if (e.target === popupModal) closePopup();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !popupModal.classList.contains('is-open')) return;
      closePopup();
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
     Contact form.

     The browser's own validation is turned off (novalidate) so the
     messages read in PB4's voice and sit next to the field they
     belong to. This layer is a courtesy only: contact-handler.php
     validates the same four fields again, independently, and is the
     only thing that decides whether an inquiry was accepted.

     What the visitor is told is kept strictly to what is known: the
     success message confirms the server accepted the inquiry, not
     that an e-mail was delivered. Nothing is cleared until that
     confirmation arrives, so a failure never costs a retype.
  --------------------------------------------------------- */
  var form = document.getElementById('contactForm');

  if (form) {
    var formStatus = document.getElementById('formStatus');
    var submitBtn = document.getElementById('contactSubmit');
    var submitText = submitBtn && submitBtn.querySelector('.contact__submit-text');
    var sending = false;

    /* The one source of truth for the options the form offers. Mirrored
       on the server, which refuses anything outside it. */
    var allowedServices = Array.prototype.map.call(
      form.querySelectorAll('#service option'),
      function (opt) { return opt.value; }
    ).filter(function (value) { return value !== ''; });

    var rules = {
      name: function (value) {
        if (!value) return 'Please tell us your name.';
        if (value.length < 2) return 'Please enter your full name.';
        if (value.length > 80) return 'Please keep your name under 80 characters.';
        return '';
      },
      email: function (value) {
        if (!value) return 'Please enter an email address so we can reply.';
        if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(value)) {
          return 'Please check this email address — it looks incomplete.';
        }
        return '';
      },
      service: function (value) {
        if (!value) return 'Please choose the service you need.';
        if (allowedServices.indexOf(value) === -1) return 'Please choose one of the listed services.';
        return '';
      },
      message: function (value) {
        if (!value) return 'Please tell us a little about your project.';
        if (value.length < 10) return 'A sentence or two about the work helps us answer properly.';
        if (value.length > 2000) return 'Please keep your message under 2,000 characters.';
        return '';
      }
    };

    function fieldOf(name) { return form.elements[name]; }

    function errorOf(name) { return form.querySelector('[data-error-for="' + name + '"]'); }

    function setFieldError(name, message) {
      var field = fieldOf(name);
      var holder = errorOf(name);
      if (!field || !holder) return;
      holder.textContent = message;
      holder.classList.toggle('is-shown', !!message);
      if (message) {
        field.setAttribute('aria-invalid', 'true');
      } else {
        field.removeAttribute('aria-invalid');
      }
    }

    function validateField(name) {
      var field = fieldOf(name);
      if (!field || !rules[name]) return true;
      var message = rules[name]((field.value || '').trim());
      setFieldError(name, message);
      return !message;
    }

    function setStatus(kind, message) {
      if (!formStatus) return;
      formStatus.classList.remove('is-pending', 'is-error', 'is-success');
      formStatus.textContent = message || '';
      formStatus.classList.toggle('is-shown', !!message);
      if (message) formStatus.classList.add('is-' + kind);
    }

    function setSending(on) {
      sending = on;
      if (!submitBtn) return;
      submitBtn.disabled = on;
      submitBtn.classList.toggle('is-sending', on);
      if (submitText) submitText.textContent = on ? 'Sending' : 'Send your inquiry';
    }

    /* A field that has already been corrected should stop shouting as
       soon as it is valid; it is never marked invalid while typing. */
    Object.keys(rules).forEach(function (name) {
      var field = fieldOf(name);
      if (!field) return;

      field.addEventListener('blur', function () {
        if (field.value.trim() || field.getAttribute('aria-invalid') === 'true') validateField(name);
      });

      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') validateField(name);
      });

      field.addEventListener('change', function () {
        if (field.getAttribute('aria-invalid') === 'true') validateField(name);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;

      var names = Object.keys(rules);
      var invalid = names.filter(function (name) { return !validateField(name); });

      if (invalid.length) {
        setStatus('error', invalid.length === 1
          ? 'One field needs your attention before we can send this.'
          : invalid.length + ' fields need your attention before we can send this.');
        var firstField = fieldOf(invalid[0]);
        if (firstField && typeof firstField.focus === 'function') firstField.focus();
        return;
      }

      setSending(true);
      setStatus('pending', 'Sending your inquiry…');

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      })
        .then(function (res) {
          return res.json().catch(function () { return null; }).then(function (data) {
            return { res: res, data: data };
          });
        })
        .then(function (result) {
          var data = result.data;

          if (result.res.ok && data && data.ok) {
            setStatus('success',
              'Thank you — your inquiry has been received. We will reply to the email address you gave us, usually within one business day.');
            form.reset();
            Object.keys(rules).forEach(function (name) { setFieldError(name, ''); });
            return;
          }

          /* A field the server rejected is pointed at by name */
          if (result.res.status === 422 && data && data.field && rules[data.field]) {
            setFieldError(data.field, data.message || 'Please check this field.');
            var field = fieldOf(data.field);
            if (field && typeof field.focus === 'function') field.focus();
            setStatus('error', 'One field needs your attention before we can send this.');
            return;
          }

          setStatus('error', (data && data.message)
            ? data.message
            : 'We could not send your inquiry just now. Please try again, or call us at 713-255-2361.');
        })
        .catch(function () {
          setStatus('error',
            'We could not reach our server. Please check your connection and try again, or call us at 713-255-2361.');
        })
        .then(function () {
          setSending(false);
        });
    });
  }
})();
