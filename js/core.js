/* ==========================================================================
   core.js - comportements communs à toutes les pages
   (horloge, menu mobile, reveal au scroll, split de titres, copie d'email)
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var EY = window.EY = window.EY || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  EY.reduceMotion = reduceMotion;
  EY.canHover = canHover;
  EY.t = window.I18N ? window.I18N.t : function (s) { return s; };
  EY.lang = window.I18N ? window.I18N.lang : 'fr';

  /* ---------- Utils ---------- */
  EY.$ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  EY.$$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  EY.lerp = function (a, b, t) { return a + (b - a) * t; };
  EY.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  EY.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  EY.icon = {
    arrow: '<svg class="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" stroke-width="1.3"/></svg>',
    out: '<svg class="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" stroke="currentColor" stroke-width="1.3"/></svg>',
    down: '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v11M3.5 8.5 8 13l4.5-4.5" stroke="currentColor" stroke-width="1.3"/></svg>'
  };
  EY.tagsHTML = function (tags) {
    var L = window.PORTFOLIO.TAG_LABELS;
    return '<span class="tags">' + tags.map(function (t) {
      return '<span class="tag tag--' + t + '">' + L[t] + '</span>';
    }).join('') + '</span>';
  };

  /* ---------- Horloge (Paris) ---------- */
  function initClock() {
    var els = EY.$$('[data-clock]');
    if (!els.length) return;
    var tz = (window.PORTFOLIO && window.PORTFOLIO.person.timezone) || 'Europe/Paris';
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat(EY.lang === 'en' ? 'en-GB' : 'fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      fmt = new Intl.DateTimeFormat(EY.lang === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
    }
    function tick() {
      var t = fmt.format(new Date());
      els.forEach(function (el) { el.textContent = t; });
    }
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- Menu mobile ---------- */
  function initMenu() {
    var btn = EY.$('[data-menu-toggle]');
    var menu = EY.$('#menu');
    if (!btn || !menu) return;
    function set(open) {
      menu.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? EY.t('Fermer') : 'Menu';
      menu.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (open) { var first = EY.$('a', menu); if (first) first.focus({ preventScroll: true }); }
    }
    btn.addEventListener('click', function () { set(!menu.classList.contains('is-open')); });
    EY.$$('a', menu).forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) { set(false); btn.focus(); }
    });
  }

  /* ---------- Navigation : texte brouillé au survol ----------
     Les lettres défilent au hasard puis se fixent de gauche à droite
     (400 ms, une nouvelle lettre toutes les 20 ms). */
  var SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*+-=<>/?';
  function initNavScramble() {
    EY.$$('.site-header a.nav__item').forEach(function (link) {
      var node = Array.prototype.slice.call(link.childNodes).filter(function (n) {
        return n.nodeType === 3 && /\S/.test(n.nodeValue);
      })[0];
      if (!node) return;
      var text = node.nodeValue.trim();
      var label = document.createElement('span');
      label.className = 'nav__label';
      label.textContent = text;
      link.replaceChild(label, node);
      if (!canHover || reduceMotion) return;
      link.setAttribute('aria-label', text);

      var timer = null;
      var DURATION = 400, TICK = 20;
      function stop() {
        clearInterval(timer); timer = null;
        label.textContent = text;
      }
      function start() {
        stop();
        var n = text.length, t0 = performance.now();
        var first = DURATION / 2, stagger = n > 1 ? (DURATION - first) / (n - 1) : 0;
        timer = setInterval(function () {
          var elapsed = performance.now() - t0, out = '';
          for (var i = 0; i < n; i++) {
            var c = text.charAt(i);
            out += (c === ' ' || elapsed >= first + i * stagger) ? c : SCRAMBLE.charAt((Math.random() * SCRAMBLE.length) | 0);
          }
          label.textContent = out;
          if (elapsed >= DURATION) stop();
        }, TICK);
      }
      link.addEventListener('pointerenter', start);
      link.addEventListener('focus', start);
      link.addEventListener('pointerleave', stop);
      link.addEventListener('blur', stop);
    });
  }

  /* ---------- Logo qui suit le pointeur ----------
     Le pointeur normal reste visible ; le logo « ey » le suit, décalé en bas à
     droite. Dans les zones mises en avant (en-têtes, contact), le logo laisse
     en plus une traînée de petits logos qui s'effacent. */
  var CURSOR_ZONES = '.hero, .page-hero, .case-hero, .e404, .contact';
  function initCursorTrail() {
    if (!canHover || !Element.prototype.animate) return;
    var SIZE = 36, OX = 14, OY = 18;          // taille du logo et décalage par rapport au pointeur
    var POOL = 40, STEP = 12;                 // traînée : nombre de logos, distance entre deux
    var logo = document.createElement('span');
    logo.className = 'cursor-logo';
    logo.setAttribute('aria-hidden', 'true');
    document.body.appendChild(logo);

    var dots = [], slot = 0, last = null;
    if (!reduceMotion) {
      for (var i = 0; i < POOL; i++) {
        var d = document.createElement('span');
        d.className = 'cursor-trail';
        d.setAttribute('aria-hidden', 'true');
        document.body.appendChild(d);
        dots.push({ el: d, anim: null });
      }
    }

    var tx = 0, ty = 0, x = 0, y = 0, zone = null, running = false, shown = false;
    function drop(px, py) {
      if (!dots.length || !zone) { last = null; return; }
      if (last) {
        var dx = px - last.x, dy = py - last.y;
        if (dx * dx + dy * dy < STEP * STEP) return;
      }
      last = { x: px, y: py };
      var dot = dots[slot++ % POOL];
      if (dot.anim) dot.anim.cancel();
      dot.el.classList.toggle('cursor-trail--light', zone.classList.contains('contact'));
      var t = px + 'px,' + py + 'px';
      dot.anim = dot.el.animate([
        { opacity: .55, transform: 'translate(' + t + ') scale(1)' },
        { opacity: 0, transform: 'translate(' + t + ') scale(.3)' }
      ], { duration: 1600, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
    }
    function frame() {
      var k = reduceMotion ? 1 : 0.22;        // le logo rattrape le pointeur en douceur
      x += (tx - x) * k; y += (ty - y) * k;
      logo.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      drop(x, y);
      if (Math.abs(tx - x) > .1 || Math.abs(ty - y) > .1) requestAnimationFrame(frame);
      else running = false;
    }
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX + OX; ty = e.clientY + OY;
      if (!shown) { x = tx; y = ty; shown = true; logo.classList.add('is-visible'); }
      var z = e.target.closest ? e.target.closest(CURSOR_ZONES) : null;
      zone = z && !e.target.closest('a, button') ? z : null;
      logo.classList.toggle('cursor-logo--light', !!(z && z.classList.contains('contact')));
      if (!running) { running = true; requestAnimationFrame(frame); }
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () {
      shown = false; last = null; logo.classList.remove('is-visible');
    });
  }

  /* ---------- Bandeau défilant infini ----------
     Répète le contenu jusqu'à dépasser la largeur de l'écran, puis le double :
     l'animation (translateX -50%) boucle alors sans vide, à vitesse constante. */
  /* Texte ajusté à la largeur de son conteneur (signature géante du footer) */
  function initFitText() {
    EY.$$('[data-fit]').forEach(function (el) {
      var box = el.parentElement;
      function fit() {
        el.style.fontSize = '100px';
        var cs = getComputedStyle(box);
        var avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        el.style.fontSize = (100 * avail / el.getBoundingClientRect().width) + 'px';
        /* hero : hauteur visible du nom, pour placer les textes juste au-dessus */
        var hero = box.closest('.hero');
        if (hero) {
          var hr = hero.getBoundingClientRect(), br = box.getBoundingClientRect();
          hero.style.setProperty('--name-h', Math.max(0, hr.bottom - br.top) + 'px');
        }
      }
      fit();
      var w = window.innerWidth;
      window.addEventListener('resize', function () { if (window.innerWidth !== w) { w = window.innerWidth; fit(); } });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    });
  }

  /* Services en cartes superposées : réglage du « top » collant (cartes plus
     hautes que l'écran) et estompage des cartes recouvertes. */
  function initServiceStack() {
    var cards = EY.$$('.services .service');
    if (cards.length < 2) return;
    var mq = window.matchMedia('(min-width: 761px)');
    var tops = [];
    function measure() {
      cards.forEach(function (c) { c.style.top = ''; c.style.removeProperty('--fade'); });
      if (!mq.matches) return;
      var vh = window.innerHeight;
      tops = cards.map(function (c) {
        var t = parseFloat(getComputedStyle(c).top) || 0;
        /* carte trop haute : elle défile jusqu'à montrer son bas avant de se coller */
        var fit = Math.min(t, vh - c.offsetHeight);
        if (fit < t) c.style.top = fit + 'px';
        return fit;
      });
      update();
    }
    function cover(i) {   // 0 → 1 : la carte i+1 recouvre la carte i
      var next = cards[i + 1];
      if (!next) return 0;
      var cur = cards[i].getBoundingClientRect(), nr = next.getBoundingClientRect();
      var span = Math.max(1, cur.top + cur.height - tops[i + 1]);
      return Math.min(1, Math.max(0, 1 - (nr.top - tops[i + 1]) / span));
    }
    var ticking = false;
    function update() {
      ticking = false;
      if (!mq.matches) return;
      var p = cards.map(function (_, i) { return cover(i); });
      cards.forEach(function (c, i) {
        var f = 1 - .5 * p[i] - .38 * (p[i + 1] || 0);
        c.style.setProperty('--fade', Math.max(.12, f).toFixed(3));
      });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    var w = window.innerWidth, h = window.innerHeight, t = null;
    window.addEventListener('resize', function () {
      if (window.innerWidth === w && Math.abs(window.innerHeight - h) < 120) return;
      w = window.innerWidth; h = window.innerHeight;
      clearTimeout(t); t = setTimeout(measure, 150);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
  }

  function initMarquee() {
    EY.$$('.marquee__track').forEach(function (track) {
      var groups = EY.$$('.marquee__group', track);
      if (!groups.length) return;
      var base = groups[0].innerHTML;
      groups.slice(1).forEach(function (g) { g.remove(); });
      var group = groups[0];
      function build() {
        group.innerHTML = base;
        var guard = 0;
        while (group.scrollWidth < window.innerWidth * 1.2 && guard++ < 20) group.insertAdjacentHTML('beforeend', base);
        var twin = track.querySelector('.marquee__group + .marquee__group');
        if (twin) twin.remove();
        track.appendChild(group.cloneNode(true));
        track.style.animationDuration = Math.max(30, group.scrollWidth / 25) + 's'; // ~25 px/s
      }
      build();
      var w = window.innerWidth, t = null;
      window.addEventListener('resize', function () {
        if (window.innerWidth === w) return;
        w = window.innerWidth; clearTimeout(t); t = setTimeout(build, 200);
      });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    });
  }

  /* ---------- Split des titres en mots ---------- */
  EY.split = function (el) {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    var i = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/([ \t\n\r]+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^[ \t\n\r]+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var inner = document.createElement('span'); inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && !child.classList.contains('chip') && child.tagName !== 'BR' && child.tagName !== 'SUP') {
          walk(child);
        } else if (child.nodeType === 1 && (child.classList.contains('chip') || child.tagName === 'SUP')) {
          var wrap = document.createElement('span'); wrap.className = 'w';
          var inn = document.createElement('span'); inn.style.setProperty('--i', i++);
          child.parentNode.insertBefore(wrap, child);
          inn.appendChild(child); wrap.appendChild(inn);
        }
      });
    }
    walk(el);
  };

  /* ---------- Reveal au scroll ---------- */
  var io = null;
  EY.observe = function (scope) {
    if (scope && window.I18N) window.I18N.apply(scope);
    var els = EY.$$('[data-reveal], [data-split]', scope || document);
    els.forEach(function (el) { if (el.hasAttribute('data-split')) EY.split(el); });
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    els.forEach(function (el) { if (!el.classList.contains('is-in')) io.observe(el); });
  };

  /* ---------- Copier l'email ---------- */
  function initCopy() {
    EY.$$('[data-copy]').forEach(function (btn) {
      var label = btn.querySelector('span') || btn;
      var initial = label.textContent;
      btn.addEventListener('click', function () {
        var value = btn.getAttribute('data-copy');
        var done = function () {
          btn.classList.add('is-done'); label.textContent = EY.t('Copié !');
          setTimeout(function () { btn.classList.remove('is-done'); label.textContent = initial; }, 1800);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(value).then(done, function () { window.location.href = 'mailto:' + value; });
        } else {
          var ta = document.createElement('textarea'); ta.value = value; ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { window.location.href = 'mailto:' + value; }
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* ---------- Compteurs (données) ---------- */
  function initCounts() {
    var P = window.PORTFOLIO;
    if (!P) return;
    var map = {
      projects: P.projects.length,
      brand: P.count('brand'),
      ui: P.count('ui'),
      dev: P.count('dev'),
      web: P.projects.filter(function (p) { return p.kind === 'web' || !!p.sites || !!p.hasWeb; }).length
    };
    EY.$$('[data-count]').forEach(function (el) {
      var v = map[el.getAttribute('data-count')];
      if (v != null) el.textContent = (el.hasAttribute('data-pad') && v < 10 ? '0' : '') + v;
    });
  }

  /* ---------- Recommandations : lire en entier ---------- */
  function initRecos() {
    EY.$$('[data-reco-toggle]').forEach(function (btn) {
      var item = btn.closest('.reco');
      var region = document.getElementById(btn.getAttribute('aria-controls'));
      var label = btn.lastElementChild;
      btn.addEventListener('click', function () {
        var open = !item.classList.contains('is-open');
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        label.textContent = EY.t(open ? 'Réduire' : 'Lire en entier');
        if (region) {
          region.setAttribute('aria-hidden', open ? 'false' : 'true');
          if (open) region.removeAttribute('inert'); else region.setAttribute('inert', '');
        }
      });
    });
  }

  /* ---------- Header : masqué en descendant, visible en remontant ---------- */
  function initHeader() {
    var header = EY.$('.site-header');
    if (!header) return;
    var lastY = window.scrollY, ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        var down = y > lastY + 4, up = y < lastY - 4;
        if (document.body.classList.contains('menu-open') || y < 120 || up) header.classList.remove('is-hidden');
        else if (down) header.classList.add('is-hidden');
        if (down || up) lastY = y;
        ticking = false;
      });
    }, { passive: true });
    header.addEventListener('focusin', function () { header.classList.remove('is-hidden'); });
  }

  /* ---------- Année ---------- */
  function initYear() {
    EY.$$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }

  /* ---------- Chargement ---------- */
  function ready() {
    initClock();
    initMenu();
    initNavScramble();
    initCursorTrail();
    initMarquee();
    initFitText();
    initServiceStack();
    initCopy();
    initCounts();
    initRecos();
    initHeader();
    initYear();
    EY.observe();
    var reveal = function () { root.classList.add('is-loaded'); };
    if (EY.preloader) {
      EY.preloader.then(function () { requestAnimationFrame(reveal); });
    } else if (document.fonts && document.fonts.ready) {
      Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]).then(function () {
        requestAnimationFrame(reveal);
      });
    } else {
      reveal();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
