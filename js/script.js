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
        /* One flag for every overlay: floating page furniture hides
           and leaves the tab order instead of relying on z-index. */
        document.body.classList.add('has-overlay');
      },
      isActive: function () {
        return depth > 0;
      },
      off: function () {
        if (depth === 0) return;
        if (--depth > 0) return;
        document.body.classList.remove('is-scroll-locked');
        document.body.classList.remove('has-overlay');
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

     The movement itself was the one part of this section that did
     not hold up on a phone, and it took two passes to understand
     why. The row's backdrop-filter went first: it had to re-sample
     everything behind a box whose geometry was changing. That was
     a real cost, but it was not the whole of it, and the panel
     contents were then promoted with will-change for the length of
     the animation to make up the difference.

     The promotion was the wrong instrument. This animation changes
     layout on every frame, so the contents have to be rasterised
     again each time whether they sit on their own compositor layer
     or not; all the layer added was a full-size texture per moving
     panel. Measured on a 375 px viewport, a burst of fast taps had
     all five panels promoted at once. It is gone, with the timers
     and the class that drove it: there is no longer any animation
     state to leave behind.

     What the frames were really spending went to the photograph.
     Each figure is drawn at 271-722 CSS px wide on a phone, and
     each was decoding a 1672x941 file to fill it — 30 MB of
     bitmap across the five figures, resampled into a window that
     was growing a few pixels at a time. The images now carry
     srcset and sizes, so a phone fetches and decodes a file that
     matches the box.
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
           keeps the visual weight of the section.

           Only a row that is actually open is written to. The earlier
           version put all five rows through the same state change on
           every click, including the four that were not moving; under
           fast repeated taps that left the whole section marked as
           animating at once. A click now touches the row the visitor
           pressed and, at most, the one that was open. */
        svcHeads.forEach(function (other) {
          var otherRow = other.closest('.svc-row');
          if (!otherRow || otherRow === row) return;
          if (!otherRow.classList.contains('is-open')) return;
          otherRow.classList.remove('is-open');
          other.setAttribute('aria-expanded', 'false');
          closeLearn(otherRow);
        });

        row.classList.toggle('is-open', willOpen);
        head.setAttribute('aria-expanded', String(willOpen));

        /* The explanation is an aside, not a setting: closing the
           service — or opening another — puts it back to closed, so a
           service always reopens showing its own description first. */
        if (!willOpen) closeLearn(row);
      });
    });
  }

  /* ---------------------------------------------------------
     Service photographs ship with loading="lazy", but a closed
     panel clips them to no height, so the browser never sees
     them approach the viewport and holds the fetch until the
     panel opens — the one moment the visitor is waiting on the
     image. Warming them as the section comes near keeps what the
     attribute saves for visitors who never reach Services, and
     removes the empty frame for those who do. Without the
     observer they simply load, which is the old behaviour.
  --------------------------------------------------------- */
  var svcSection = document.getElementById('services');

  if (svcSection) {
    var svcFigures = Array.prototype.slice.call(
      svcSection.querySelectorAll('.svc-figure img[loading="lazy"]')
    );

    if (svcFigures.length) {
      var warmServiceFigures = function () {
        svcFigures.forEach(function (img) { img.loading = 'eager'; });
        svcFigures.length = 0;
      };

      if ('IntersectionObserver' in window) {
        var svcFigureObserver = new IntersectionObserver(function (entries) {
          for (var i = 0; i < entries.length; i++) {
            if (!entries[i].isIntersecting) continue;
            warmServiceFigures();
            svcFigureObserver.disconnect();
            return;
          }
        }, { rootMargin: '600px 0px' });

        svcFigureObserver.observe(svcSection);
      } else {
        warmServiceFigures();
      }
    }
  }

  /* ---------------------------------------------------------
     Optional explanation inside a service panel. A plain
     disclosure: the button owns the state, CSS owns the height,
     and the reference below it only enters the tab order once the
     explanation is open.
  --------------------------------------------------------- */
  function closeLearn(scope) {
    if (!scope) return;
    Array.prototype.forEach.call(
      scope.querySelectorAll('.svc-learn__toggle[aria-expanded="true"]'),
      function (toggle) { toggle.setAttribute('aria-expanded', 'false'); }
    );
  }

  Array.prototype.forEach.call(
    document.querySelectorAll('.svc-learn__toggle'),
    function (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.addEventListener('click', function (e) {
        /* Never let the aside reach the service header above it */
        e.stopPropagation();
        var open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      });
    }
  );

  /* ---------------------------------------------------------
     Service CTA -> the inquiry's subject of interest.

     The form asks the visitor who they are, not what they want
     installed, so a service CTA no longer fills a field in front of
     them. It records which CTA was used in a hidden field, and the
     e-mail PB4 receives carries that one extra line.

     Every link to Contact is wired, not only the service ones: a
     generic CTA clears the field, so an interest picked up earlier
     in the visit cannot ride along with an unrelated inquiry. The
     visitor's own answers are never touched.

     The identifiers are stable internal names, mirrored in
     contact-handler.php, which refuses anything outside its own
     list. Nothing here is trusted on the server.
  --------------------------------------------------------- */
  var interestField = document.getElementById('interest');

  if (interestField) {
    var ALLOWED_INTERESTS = [
      'solar_installation',
      'solar_maintenance',
      'energy_storage',
      'electrical',
      'construction',
      'partner_programs'
    ];

    document.querySelectorAll('a[href="#contact"]').forEach(function (link) {
      var interest = link.getAttribute('data-interest') || '';
      /* An unrecognised identifier is treated as no interest at all */
      if (ALLOWED_INTERESTS.indexOf(interest) === -1) interest = '';

      link.addEventListener('click', function () {
        interestField.value = interest;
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

    var lbSeq = document.getElementById('lbSeq');

    /* A project may have been photographed more than once. The card
       still shows one cover; the viewer is what holds the series. Each
       extra photograph is declared on the card as a [data-frame] and
       lands here directly after its cover, so prev/next walks the job
       in the order it was approved and then carries on to the next
       project. lbStart remembers where each card begins, which is
       where a click on it opens. */
    var lbItems = [];
    var lbStart = [];

    projectLinks.forEach(function (link) {
      var img = link.querySelector('img');
      var category = link.getAttribute('data-category') || '';
      var title = link.getAttribute('data-title') || '';
      var frames = Array.prototype.slice.call(link.querySelectorAll('[data-frame]'));
      var total = frames.length + 1;

      lbStart.push(lbItems.length);

      lbItems.push({
        src: link.getAttribute('href') || (img && img.src),
        alt: (img && img.getAttribute('alt')) || '',
        category: category,
        title: title,
        note: link.getAttribute('data-note') || '',
        seq: total > 1 ? 1 : 0,
        seqTotal: total
      });

      frames.forEach(function (frame, i) {
        lbItems.push({
          src: frame.getAttribute('data-src') || '',
          alt: frame.getAttribute('data-alt') || '',
          category: category,
          title: title,
          note: frame.getAttribute('data-note') || '',
          seq: i + 2,
          seqTotal: total
        });
      });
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
      if (lbSeq) {
        lbSeq.textContent = item.seq ? 'Photo ' + item.seq + ' of ' + item.seqTotal + ' in this project' : '';
        lbSeq.hidden = !item.seq;
      }
      if (lbIndexEl) lbIndexEl.textContent = String(index + 1);
      if (lbLive) {
        lbLive.textContent = item.title
          + (item.seq ? ', photo ' + item.seq + ' of ' + item.seqTotal : '')
          + ', ' + (index + 1) + ' of ' + lbItems.length;
      }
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
        lbOpen(lbStart[index], link);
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
     Welcome modal.

     Opens a couple of seconds into a visit and only once per
     browsing session: a reload, a second anchor or a return to the
     tab does not bring it back. The timer is a suggestion, not a
     claim on the visitor — if they are already busy when it fires
     (a photograph open, the menu open, the contact form started)
     the welcome is dropped for that visit rather than interrupting.

     Scroll locking is the shared counted lock, so the modal and
     the lightbox can never unlock the page from under each other.
  --------------------------------------------------------- */
  var welcome = document.getElementById('popupModal');

  if (welcome) {
    var welFrame = welcome.querySelector('.wel__frame');
    var welClose = document.getElementById('popupModalClose');
    var welCta = document.getElementById('popupModalCta');
    var welLastFocused = null;
    var welHideTimer = null;
    var WELCOME_DELAY = 2500;
    var WELCOME_KEY = 'pb4:welcome-shown';

    function welSeen() {
      try {
        return window.sessionStorage.getItem(WELCOME_KEY) === '1';
      } catch (err) {
        /* Private modes can refuse storage. The modal then behaves as
           it always has: once per page load, never in a loop. */
        return false;
      }
    }

    function welMarkSeen() {
      try {
        window.sessionStorage.setItem(WELCOME_KEY, '1');
      } catch (err) { /* nothing to do */ }
    }

    /* Anything that means the visitor is in the middle of something */
    function welVisitorIsBusy() {
      if (scrollLock.isActive()) return true;
      if (navMenu && navMenu.classList.contains('is-open')) return true;

      var contactForm = document.getElementById('contactForm');
      if (contactForm) {
        if (contactForm.contains(document.activeElement)) return true;
        /* Only what the visitor can actually see and fill counts. The
           honeypot and the hidden interest field are not them typing. */
        var started = Array.prototype.some.call(
          contactForm.querySelectorAll('input, select, textarea'),
          function (field) {
            if (field.type === 'hidden' || field.name === 'company') return false;
            return String(field.value || '').trim() !== '';
          }
        );
        if (started) return true;
      }
      return false;
    }

    function welFocusable() {
      return Array.prototype.filter.call(
        welcome.querySelectorAll('a[href], button:not([disabled])'),
        function (el) { return el.offsetParent !== null; }
      );
    }

    function welOpen() {
      if (welcome.classList.contains('is-open')) return;
      welMarkSeen();
      welLastFocused = document.activeElement;

      window.clearTimeout(welHideTimer);
      welcome.hidden = false;
      /* Lets the browser register the hidden state before the
         transition starts, so the entrance actually plays */
      void welcome.offsetWidth;
      welcome.classList.add('is-open');
      scrollLock.on();

      if (welFrame) welFrame.focus({ preventScroll: true });
    }

    function welHide() {
      if (!welcome.classList.contains('is-open')) return;
      welcome.classList.remove('is-open');
      scrollLock.off();
      welHideTimer = window.setTimeout(function () {
        if (!welcome.classList.contains('is-open')) welcome.hidden = true;
      }, 280);
    }

    /* Closing by the visitor's own choice: the page gets its focus
       back exactly where it was, without moving the viewport. */
    function welDismiss() {
      if (!welcome.classList.contains('is-open')) return;
      welHide();
      if (welLastFocused && typeof welLastFocused.focus === 'function') {
        welLastFocused.focus({ preventScroll: true });
      }
      welLastFocused = null;
    }

    if (welClose) welClose.addEventListener('click', welDismiss);

    welcome.addEventListener('click', function (e) {
      /* Only the backdrop dismisses; a click inside the composition
         can never reach it. */
      if (e.target.hasAttribute('data-wel-dismiss')) welDismiss();
    });

    document.addEventListener('keydown', function (e) {
      if (!welcome.classList.contains('is-open')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        welDismiss();
        return;
      }

      if (e.key !== 'Tab') return;

      var items = welFocusable();
      if (!items.length) {
        e.preventDefault();
        if (welFrame) welFrame.focus({ preventScroll: true });
        return;
      }

      var first = items[0];
      var last = items[items.length - 1];

      if (e.shiftKey && (document.activeElement === first || document.activeElement === welFrame)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!welcome.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });

    if (welCta) {
      welCta.addEventListener('click', function (e) {
        var about = document.getElementById('about');
        if (!about) return;
        e.preventDefault();

        welHide();
        welLastFocused = null;

        /* The scroll lock has just restored the saved position; the
           anchor is reached from there, clearing the fixed bar
           through the section's own scroll-margin. */
        about.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });

        /* Keyboard and screen-reader users continue from the section
           they were sent to, not from the top of the document. */
        if (!about.hasAttribute('tabindex')) about.setAttribute('tabindex', '-1');
        about.focus({ preventScroll: true });
      });
    }

    function welTryOpen() {
      if (welSeen()) return;
      if (welVisitorIsBusy()) {
        /* Their visit, their attention: it is not shown later in the
           same session either. */
        welMarkSeen();
        return;
      }
      welOpen();
    }

    if (!welSeen()) {
      window.setTimeout(function () {
        if (document.hidden) {
          /* The wait should be time spent on the visit, not time spent
             as a tab sitting in the background. */
          document.addEventListener('visibilitychange', function onVisible() {
            if (document.hidden) return;
            document.removeEventListener('visibilitychange', onVisible);
            window.setTimeout(welTryOpen, 600);
          });
          return;
        }
        welTryOpen();
      }, WELCOME_DELAY);
    }
  }

  /* ---------------------------------------------------------
     Contact form.

     The browser's own validation is turned off (novalidate) so the
     messages read in PB4's voice and sit next to the field they
     belong to. This layer is a courtesy only: contact-handler.php
     validates every one of the same fields again, independently, and
     is the only thing that decides whether an inquiry was accepted.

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

    /* The one source of truth for the answers the form offers, read
       from the markup itself. The values are stable internal
       identifiers, not the labels on screen, and they are mirrored on
       the server, which refuses anything outside its own list. */
    function optionValues(selector) {
      return Array.prototype.map.call(
        form.querySelectorAll(selector + ' option'),
        function (opt) { return opt.value; }
      ).filter(function (value) { return value !== ''; });
    }

    var allowedPurposes = optionValues('#purpose');
    var allowedPositions = optionValues('#position');

    var purposeField = form.elements.purpose;
    var positionField = form.elements.position;
    var positionWrap = document.getElementById('positionField');
    var messageLabel = document.getElementById('messageLabel');

    function currentPurpose() {
      return (purposeField && purposeField.value) || '';
    }

    /* The position question belongs to one answer only */
    function joinSelected() {
      return currentPurpose() === 'join';
    }

    /* The form asks the same four things of everyone; what changes with
       the purpose is what the message field is asking for. A candidate
       is never asked to describe a project, and nobody describing a
       project is asked about a position. */
    var MESSAGE_LABEL = {
      join: 'Tell us about yourself',
      project: 'Tell us about your project',
      partnership: 'Tell us about the partnership'
    };

    var MESSAGE_EMPTY = {
      join: 'Please tell us a little about yourself.',
      project: 'Please tell us a little about your project.',
      partnership: 'Please tell us a little about the partnership you have in mind.'
    };

    var MESSAGE_SHORT = {
      join: 'A sentence or two about your experience helps us answer properly.'
    };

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
      purpose: function (value) {
        if (!value) return 'Please tell us what you are looking to do.';
        if (allowedPurposes.indexOf(value) === -1) return 'Please choose one of the listed options.';
        return '';
      },
      position: function (value) {
        /* Not asked for, and never a reason to stop a submission, unless
           the visitor is looking to join PB4 */
        if (!joinSelected()) return '';
        if (!value) return 'Please choose the position you are interested in.';
        if (allowedPositions.indexOf(value) === -1) return 'Please choose one of the listed positions.';
        return '';
      },
      message: function (value) {
        var purpose = currentPurpose();
        if (!value) return MESSAGE_EMPTY[purpose] || 'Please tell us a little about your project.';
        if (value.length < 10) {
          return MESSAGE_SHORT[purpose] || 'A sentence or two about the work helps us answer properly.';
        }
        if (value.length > 2000) return 'Please keep your message under 2,000 characters.';
        return '';
      }
    };

    /* The fields the form is asking for right now */
    function activeNames() {
      return Object.keys(rules).filter(function (name) {
        return name !== 'position' || joinSelected();
      });
    }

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

      /* Where the page draws the control itself, the native select is
         off screen: the state has to reach what the visitor sees. */
      var custom = field.closest && field.closest('.contact__select.is-enhanced');
      var trigger = custom && custom.querySelector('.contact__select-btn');

      if (trigger) {
        if (message) {
          trigger.setAttribute('aria-invalid', 'true');
        } else {
          trigger.removeAttribute('aria-invalid');
        }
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

    /* ---------------------------------------------------------
       The position list, drawn by the page.

       The native select stays the form control: it holds the value,
       it is what gets submitted and it is what the rules above
       validate. This only draws over it and keeps the two in step,
       which is why the field still works with scripting off — there
       the browser's own control is simply left in place.

       Focus never leaves the trigger. The active option is announced
       through aria-activedescendant, which is what a select-only
       listbox is expected to do, and a click, Enter or Space commits
       it.
    --------------------------------------------------------- */
    function enhanceSelect(wrap) {
      var native = wrap && wrap.querySelector('select');

      if (!native || !native.id || wrap.classList.contains('is-enhanced')) return null;

      var choices = Array.prototype.filter.call(native.options, function (opt) {
        return opt.value !== '';
      });

      if (!choices.length) return null;

      var blank = Array.prototype.filter.call(native.options, function (opt) {
        return opt.value === '';
      })[0];
      var placeholder = blank ? blank.textContent : 'Select an option';

      var label = document.querySelector('label[for="' + native.id + '"]');
      var trigger = document.createElement('button');
      var list = document.createElement('div');
      var valueText = document.createElement('span');
      var active = -1;
      var typed = '';
      var typedAt = 0;

      trigger.type = 'button';
      trigger.className = 'contact__select-btn';
      trigger.id = native.id + 'Trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', native.id + 'List');
      if (label && label.id) trigger.setAttribute('aria-labelledby', label.id);
      if (native.getAttribute('aria-describedby')) {
        trigger.setAttribute('aria-describedby', native.getAttribute('aria-describedby'));
      }

      valueText.className = 'contact__select-value';
      trigger.appendChild(valueText);
      trigger.insertAdjacentHTML('beforeend',
        '<svg class="contact__select-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke-linecap="round" ' +
        'stroke-linejoin="round" /></svg>');

      list.className = 'contact__select-list';
      list.id = native.id + 'List';
      list.setAttribute('role', 'listbox');
      if (label && label.id) list.setAttribute('aria-labelledby', label.id);

      var items = choices.map(function (opt, index) {
        var item = document.createElement('div');
        item.className = 'contact__select-option';
        item.id = native.id + 'Option' + index;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.setAttribute('data-value', opt.value);
        item.textContent = opt.textContent;
        list.appendChild(item);
        return item;
      });

      wrap.appendChild(trigger);
      wrap.appendChild(list);
      wrap.classList.add('is-enhanced');
      /* The label now points at the control the visitor can actually use */
      if (label) label.setAttribute('for', trigger.id);
      native.setAttribute('tabindex', '-1');

      function paint() {
        var value = native.value;
        var chosen = null;

        items.forEach(function (item) {
          var on = item.getAttribute('data-value') === value && value !== '';
          item.setAttribute('aria-selected', on ? 'true' : 'false');
          if (on) chosen = item;
        });

        valueText.textContent = chosen ? chosen.textContent : placeholder;
        trigger.setAttribute('data-empty', chosen ? 'false' : 'true');
      }

      function setActive(index) {
        if (!items.length) return;
        active = Math.max(0, Math.min(items.length - 1, index));
        items.forEach(function (item, i) { item.classList.toggle('is-active', i === active); });
        trigger.setAttribute('aria-activedescendant', items[active].id);
        if (items[active].scrollIntoView) items[active].scrollIntoView({ block: 'nearest' });
      }

      function isOpen() { return wrap.classList.contains('is-open'); }

      function open() {
        if (isOpen()) return;
        wrap.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        var current = items.map(function (item) { return item.getAttribute('data-value'); })
          .indexOf(native.value);
        setActive(current === -1 ? 0 : current);
      }

      function close() {
        if (!isOpen()) return;
        wrap.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.removeAttribute('aria-activedescendant');
        items.forEach(function (item) { item.classList.remove('is-active'); });
        active = -1;
      }

      function commit(index) {
        var item = items[index];
        if (!item) return;
        native.value = item.getAttribute('data-value');
        paint();
        close();
        trigger.focus();
        /* The rules above listen on the native control, not on this one */
        native.dispatchEvent(new Event('change', { bubbles: true }));
      }

      trigger.addEventListener('click', function () {
        if (isOpen()) close(); else open();
      });

      trigger.addEventListener('keydown', function (e) {
        var key = e.key;

        if (key === 'Escape') {
          if (isOpen()) { e.preventDefault(); close(); }
          return;
        }

        if (key === 'ArrowDown' || key === 'ArrowUp') {
          e.preventDefault();
          if (!isOpen()) { open(); return; }
          setActive(active + (key === 'ArrowDown' ? 1 : -1));
          return;
        }

        if (key === 'Home' || key === 'End') {
          if (!isOpen()) return;
          e.preventDefault();
          setActive(key === 'Home' ? 0 : items.length - 1);
          return;
        }

        if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
          e.preventDefault();
          if (!isOpen()) { open(); return; }
          commit(active);
          return;
        }

        if (key === 'Tab') {
          close();
          return;
        }

        /* Typing the first letters of an answer jumps to it, the way a
           native select does */
        if (key && key.length === 1 && /\S/.test(key)) {
          var now = Date.now();
          typed = (now - typedAt < 900) ? typed + key.toLowerCase() : key.toLowerCase();
          typedAt = now;

          for (var i = 0; i < items.length; i++) {
            if (items[i].textContent.toLowerCase().indexOf(typed) === 0) {
              if (!isOpen()) open();
              setActive(i);
              break;
            }
          }
        }
      });

      items.forEach(function (item, index) {
        item.addEventListener('click', function () { commit(index); });
        item.addEventListener('mousemove', function () { setActive(index); });
      });

      document.addEventListener('click', function (e) {
        if (isOpen() && !wrap.contains(e.target)) close();
      });

      document.addEventListener('focusin', function (e) {
        if (isOpen() && !wrap.contains(e.target)) close();
      });

      paint();

      return { paint: paint, close: close, trigger: trigger };
    }

    var positionSelect = positionField && positionField.closest
      ? enhanceSelect(positionField.closest('[data-select]'))
      : null;

    /* ---------------------------------------------------------
       One answer governs the rest of the form: it decides whether the
       position question is asked at all, and what the message field is
       asking the visitor to describe.
    --------------------------------------------------------- */
    var positionClip = positionWrap && positionWrap.querySelector('.contact__conditional-clip');
    var settleTimer = null;

    var CONDITIONAL_MS = 340;
    var primed = false;

    /* What happens at the two ends of the movement.

       Arriving: once the field has stopped growing, the clip has to
       stop clipping — an overflow box cuts the open position list off
       at the field's edge and, less obviously, the browser is free to
       scroll it, which it does when the control inside takes focus,
       carrying the label out of sight.

       Leaving: once it has finished collapsing, the field comes out of
       the form's grid, so the gap the grid reserves for it goes too. */
    function settleConditional(shown, now) {
      window.clearTimeout(settleTimer);

      if (!positionWrap) return;

      if (shown) {
        settleTimer = window.setTimeout(function () {
          positionWrap.classList.add('is-settled');
          if (positionClip) positionClip.scrollTop = 0;
        }, CONDITIONAL_MS);
        return;
      }

      positionWrap.classList.remove('is-settled');
      if (positionClip) positionClip.scrollTop = 0;

      if (now) {
        positionWrap.classList.add('is-collapsed');
        return;
      }

      settleTimer = window.setTimeout(function () {
        positionWrap.classList.add('is-collapsed');
      }, CONDITIONAL_MS);
    }

    function syncPurpose() {
      var join = joinSelected();

      if (positionWrap) {
        if (join) {
          /* Back into the grid first: a row cannot grow from display
             none, so the collapsed state has to be gone, and read back,
             before the class that starts the movement is added. */
          positionWrap.classList.remove('is-collapsed');
          void positionWrap.offsetHeight;
          positionWrap.classList.add('is-shown');
          settleConditional(true);
        } else {
          positionWrap.classList.remove('is-shown');
          /* On the first pass there is nothing to animate away from:
             the form has only just been read. */
          settleConditional(false, !primed);
        }
      }

      primed = true;

      if (positionField) {
        positionField.required = join;

        /* A position chosen and then abandoned must not travel with an
           inquiry that is no longer about joining PB4 */
        if (!join && positionField.value !== '') {
          positionField.value = '';
          if (positionSelect) positionSelect.paint();
        }

        if (!join) {
          setFieldError('position', '');
          if (positionSelect) positionSelect.close();
        }
      }

      if (messageLabel && messageLabel.firstChild) {
        messageLabel.firstChild.nodeValue = MESSAGE_LABEL[currentPurpose()] || 'Message';
      }
    }

    if (purposeField) purposeField.addEventListener('change', syncPurpose);
    syncPurpose();

    /* ---------------------------------------------------------
       A CTA elsewhere on the page can answer the first question for
       the visitor — About's "Come join our team" is the one that does.
       It only ever sets an answer the form itself offers, and then lets
       the ordinary change handling above open the position question.
    --------------------------------------------------------- */
    if (purposeField) {
      Array.prototype.forEach.call(
        document.querySelectorAll('[data-contact-purpose]'),
        function (link) {
          var value = link.getAttribute('data-contact-purpose') || '';
          if (allowedPurposes.indexOf(value) === -1) return;

          link.addEventListener('click', function () {
            if (purposeField.value === value) return;
            purposeField.value = value;
            purposeField.dispatchEvent(new Event('change', { bubbles: true }));
            setFieldError('purpose', '');
          });
        }
      );
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;

      var names = activeNames();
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
            /* reset() restores the hidden field's markup value; this makes
               the intent explicit — the interest belonged to the inquiry
               that has just been sent, and to nothing after it. */
            if (interestField) interestField.value = '';
            Object.keys(rules).forEach(function (name) { setFieldError(name, ''); });
            /* reset() puts the purpose back to no answer, so the position
               question and the message label have to follow it back. */
            syncPurpose();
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

  /* ---------------------------------------------------------
     Floating Instagram button.

     Overlays hide it through body.has-overlay. Beyond that the
     button retracts while certain regions are on screen, and there
     are two kinds of region.

     Contact and the footer retract it always: the same profile is
     already linked twice inside them, so the button has nothing to
     add there.

     Services and Projects retract it only where the two would
     actually collide. Both sections carry a small mark hard against
     the right edge of the text column — the accordions' open/close
     marker, and the zoom mark on each gallery tile. The page gutter
     is clamp(20px, 5vw, 80px), so on a narrow viewport it is
     thinner than the button's own footprint and the button comes to
     rest on top of those marks rather than beside them. Rather than
     guess a breakpoint, the collision is measured: the button's
     resting column is compared with the mark's, and the section
     counts as a retracting zone only while they overlap. On a wide
     screen nothing overlaps, nothing is observed differently, and
     the behaviour is exactly what it was.

     What is deliberately NOT treated as a collision: wrapped body
     text. At 320px a paragraph fills the column to within 20px of
     the edge, so some line of text sits under the button in every
     section of the page. That is what a floating control does, and
     hiding it everywhere would be removing the feature rather than
     fixing it. The rule here protects controls and marks — things a
     visitor reaches for — not the last word of a wrapped line.
  --------------------------------------------------------- */
  var igFloat = document.querySelector('.ig-float');

  if (igFloat && 'IntersectionObserver' in window) {
    var igAlways = Array.prototype.filter.call(
      [document.getElementById('contact'), document.querySelector('.footer')],
      function (el) { return !!el; }
    );

    /* zone element -> selector of the right-most mark it must not lose */
    var igConditional = [
      { zone: document.getElementById('services'), mark: '.svc-row__marker' },
      { zone: document.getElementById('projects'), mark: '.pj-item__zoom' }
    ].filter(function (entry) { return !!entry.zone; });

    var igZones = igAlways.concat(igConditional.map(function (e) { return e.zone; }));

    if (igZones.length) {
      /* Visibility per zone, by the same index as igZones */
      var igSeen = [];

      /* Where the button sits when it is not retracted. Read from the
         computed style, not from the box: while it is retracted the
         box carries a transform and would measure the wrong place. */
      function igRestingLeft() {
        var cs = window.getComputedStyle(igFloat);
        var right = parseFloat(cs.right);
        var width = parseFloat(cs.width);
        if (isNaN(right) || isNaN(width)) return Infinity;

        return document.documentElement.clientWidth - right - width;
      }

      function igMeasureCollisions() {
        var resting = igRestingLeft();

        igConditional.forEach(function (entry) {
          /* The right-most of them, not the first: the gallery is a
             single column on a phone but a grid further up, where the
             mark that matters belongs to a tile on the right. */
          var furthest = 0;

          Array.prototype.forEach.call(
            entry.zone.querySelectorAll(entry.mark),
            function (mark) {
              var box = mark.getBoundingClientRect();
              if (box.width && box.right > furthest) furthest = box.right;
            }
          );

          entry.collides = furthest > resting;
        });
      }

      function igApply() {
        var tuck = false;

        for (var i = 0; i < igZones.length; i++) {
          if (!igSeen[i]) continue;

          var conditional = null;
          for (var j = 0; j < igConditional.length; j++) {
            if (igConditional[j].zone === igZones[i]) { conditional = igConditional[j]; break; }
          }
          if (conditional && !conditional.collides) continue;

          tuck = true;
          break;
        }

        igFloat.classList.toggle('is-tucked', tuck);
      }

      var igObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var i = igZones.indexOf(entry.target);
          if (i === -1) return;
          igSeen[i] = entry.isIntersecting;
        });
        igApply();
      }, { rootMargin: '0px 0px -8% 0px' });

      igZones.forEach(function (zone) { igObserver.observe(zone); });

      igMeasureCollisions();

      /* Only a change of width can change the answer, and the answer
         is only re-read when the resize has settled: nothing here runs
         during a scroll, so the button cannot flicker. */
      var igResizeTimer = null;
      var igLastWidth = document.documentElement.clientWidth;

      window.addEventListener('resize', function () {
        var width = document.documentElement.clientWidth;
        if (width === igLastWidth) return;
        igLastWidth = width;

        window.clearTimeout(igResizeTimer);
        igResizeTimer = window.setTimeout(function () {
          igMeasureCollisions();
          igApply();
        }, 150);
      });
    }
  }
})();
