/* ==========================================================================
   wordsearch.js - Fond du hero en « mots mêlés »
   Une grille de lettres aléatoires ; à intervalles réguliers, un mot
   (prénom, nom ou service) est caché dans la grille à une position et dans
   une direction aléatoires, puis « trouvé » : ses lettres s'assombrissent
   et une capsule l'entoure, comme au crayon. Le mot reste ensuite dans la
   grille, qui devient peu à peu une vraie grille de mots mêlés.
   ========================================================================== */
(function () {
  'use strict';

  var EY = window.EY;
  var host = document.querySelector('.hero__dots');
  if (!host || !document.createElement("canvas").getContext) return;

  /* ---------- Réglages ---------- */
  var STEP = 64;                       // espacement entre les lettres (px)
  var WORDS = ['EXAUCÉ', 'YANGA', 'BRAND', 'IDENTITÉ', 'LOGO', 'WEB', 'DESIGN', 'FRONTEND', 'DEV', 'CODE', 'UI'];
  var FILL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];   // →  ↓  ↘  ↗ (toujours lisibles)
  var C_IDLE = 'rgba(15, 15, 15, .22)';
  var INK = [15, 15, 15];
  var PER_LETTER = 90, HOLD = 1800, FADE = 700, GAP = 500;   // ms

  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(canvas);
  host.classList.add('is-live');
  var ctx = canvas.getContext('2d');

  var W = 0, H = 0, dpr = 1, cols = 0, rows = 0, ox = 0, oy = 0;
  var grid = [];      // lettres
  var current = null; // { cells:[{c,r}], start }
  var lastWord = '';

  function rand(n) { return Math.floor(Math.random() * n); }
  function randLetter() { return FILL[rand(FILL.length)]; }

  function setup() {
    var r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var nc = Math.floor(W / STEP) + 1, nr = Math.floor(H / STEP) + 1;
    if (nc !== cols || nr !== rows) {
      cols = nc; rows = nr; grid = [];
      for (var i = 0; i < cols * rows; i++) grid.push(randLetter());
      current = null;
    }
    ox = (W - (cols - 1) * STEP) / 2;
    oy = (H - (rows - 1) * STEP) / 2;
    draw(performance.now());
  }

  function px(c) { return ox + c * STEP; }
  function py(r) { return oy + r * STEP; }

  /* Zones à éviter : là où le mot serait masqué (portrait, textes, fondu du masque) */
  function blocked() {
    var hr = host.getBoundingClientRect();
    return EY.$$('.hero__portrait, .hero__foot, .hero__meta').map(function (el) {
      var b = el.getBoundingClientRect();
      return { l: b.left - hr.left - 16, t: b.top - hr.top - 16, r: b.right - hr.left + 16, b: b.bottom - hr.top + 16 };
    });
  }
  function visible(c, r, zones) {
    var x = px(c), y = py(r);
    if (x < 8 || y < 100 || x > W - 8 || y > H - 8) return false;   // pas sous le menu
    /* même ellipse que le mask-image CSS : on reste dans la partie bien visible */
    var dx = (x - W * .5) / (W * .75), dy = (y - H * .55) / (H * .7);
    if (Math.sqrt(dx * dx + dy * dy) > .78) return false;
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      if (x > z.l && x < z.r && y > z.t && y < z.b) return false;
    }
    return true;
  }

  function place() {
    var zones = blocked();
    var pool = WORDS.filter(function (w) { return w !== lastWord; });
    for (var attempt = 0; attempt < 300; attempt++) {
      var word = pool[rand(pool.length)];
      var d = DIRS[rand(DIRS.length)];
      var c0 = rand(cols), r0 = rand(rows), cells = [], ok = true;
      for (var k = 0; k < word.length; k++) {
        var c = c0 + d[0] * k, r = r0 + d[1] * k;
        if (c < 0 || r < 0 || c >= cols || r >= rows || !visible(c, r, zones)) { ok = false; break; }
        cells.push({ c: c, r: r });
      }
      if (!ok) continue;
      cells.forEach(function (p, i) { grid[p.r * cols + p.c] = word[i]; });
      lastWord = word;
      return { word: word, cells: cells, start: performance.now() };
    }
    return null;
  }

  function capsule(x1, y1, x2, y2, rad) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.arc(x1, y1, rad, a + Math.PI / 2, a + Math.PI * 1.5);
    ctx.arc(x2, y2, rad, a - Math.PI / 2, a + Math.PI / 2);
    ctx.closePath();
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.font = '500 11px "Geist Mono", ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    var lit = {}, alpha = 0, n = 0, prog = 0;
    if (current) {
      var t = now - current.start, len = current.cells.length;
      var sweep = len * PER_LETTER;
      prog = Math.min(1, t / sweep);                       // avancée de la capsule
      alpha = t < sweep + HOLD ? 1 : Math.max(0, 1 - (t - sweep - HOLD) / FADE);
      /* une lettre est « trouvée » dès que le fond l'a recouverte */
      for (var i = 0; i < len; i++) {
        if (len === 1 || i / (len - 1) <= prog + 1e-6) lit[current.cells[i].r * cols + current.cells[i].c] = true;
      }
    }

    /* fond du sélecteur (capsule pleine), dessiné sous les lettres */
    if (current && alpha > 0) {
      var a = current.cells[0], b = current.cells[current.cells.length - 1];
      var x1 = px(a.c), y1 = py(a.r);
      var x2 = x1 + (px(b.c) - x1) * prog, y2 = y1 + (py(b.r) - y1) * prog;
      capsule(x1, y1, x2, y2, 15);
      ctx.fillStyle = 'rgba(' + INK + ',' + (.92 * alpha).toFixed(3) + ')';
      ctx.fill();
    }

    /* lettres : claires sur le fond sombre, puis retour au gris pendant le fondu */
    var lr = Math.round(15 + (238 - 15) * alpha), lg = Math.round(15 + (237 - 15) * alpha), lb = Math.round(15 + (233 - 15) * alpha);
    var litColor = 'rgba(' + lr + ',' + lg + ',' + lb + ',' + (.22 + .78 * alpha).toFixed(3) + ')';
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var idx = r * cols + c;
        ctx.fillStyle = lit[idx] ? litColor : C_IDLE;
        ctx.fillText(grid[idx], px(c), py(r) + .5);
      }
    }
  }

  /* ---------- Boucle ---------- */
  var running = false, inView = true, nextAt = 0;
  function tick(now) {
    if (!running) return;
    if (!current && now >= nextAt) current = place();
    if (current) {
      var total = current.cells.length * PER_LETTER + HOLD + FADE;
      if (now - current.start > total) { current = null; nextAt = now + GAP; }
    }
    draw(now);
    requestAnimationFrame(tick);
  }
  function start() { if (!running && inView && !document.hidden) { running = true; requestAnimationFrame(tick); } }
  function stop() { running = false; }

  setup();
  var w0 = window.innerWidth, h0 = window.innerHeight, rt = null;
  window.addEventListener('resize', function () {
    if (window.innerWidth === w0 && Math.abs(window.innerHeight - h0) < 120) return;  // barre d'adresse mobile
    w0 = window.innerWidth; h0 = window.innerHeight;
    clearTimeout(rt); rt = setTimeout(setup, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(performance.now()); });

  if (EY.reduceMotion) return;   // grille statique, sans animation

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView) start(); else stop();
    }).observe(host);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  nextAt = performance.now() + 1800;   // laisse le temps au hero d'apparaître
  start();
})();
