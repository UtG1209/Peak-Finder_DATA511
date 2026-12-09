/* Choice B, "The trail continues / trailhead signpost": the page after "Start hiking". Vanilla, no requests beyond local photos. */
(function () {
  'use strict';
  var D = window.PF_CHOICE;
  var root = document.documentElement, body = document.body;
  var mqRM = matchMedia('(prefers-reduced-motion: reduce)');
  var mqPhone = matchMedia('(max-width: 860px)');
  var RM = mqRM.matches || new URLSearchParams(location.search).get('motion') === 'off';
  if (RM) root.classList.add('rm');
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* default quarter = the next one, as on Explore */
  var QI = (Math.floor(new Date().getMonth() / 3) + 1) % 4;
  var QN = 'Q' + (QI + 1);
  document.querySelectorAll('.qname').forEach(function (s) { s.textContent = QN; });

  /* ---------- theme (same key as page 1 and the app) ---------- */
  var themeBtn = $('theme');
  function syncTheme() { themeBtn.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); }
  themeBtn.addEventListener('click', function () {
    var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('peak-finder-theme', t); } catch (e) {}
    syncTheme();
  });
  syncTheme();

  /* ---------- the landscape: contours at three depths ---------- */
  var LAYERS = [
    [[260, 760, 1.5, 0.3], [1250, 140, 1.3, 1.7]],
    [[1080, 640, 1.0, 2.4], [420, 150, 0.85, 0.9]],
    [[780, 820, 0.9, 1.2], [140, 330, 0.6, 2.9]]
  ];
  LAYERS.forEach(function (centres, li) {
    var svg = $('topo' + li), out = '';
    svg.setAttribute('viewBox', '0 0 1440 900');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    centres.forEach(function (c, ci) {
      var n = li === 2 ? 9 : 13;
      for (var k = 1; k <= n; k++) {
        var r0 = k * 36 * c[2], d = '';
        for (var a = 0; a <= 120; a++) {
          var t = a / 120 * Math.PI * 2;
          var r = r0 * (1 + 0.15 * Math.sin(3 * t + c[3] + k * 0.13) + 0.07 * Math.sin(5 * t - k * 0.21 + ci + li) + 0.04 * Math.cos(8 * t + k * 0.07));
          d += (a ? 'L' : 'M') + (c[0] + r * Math.cos(t) * 1.3).toFixed(1) + ' ' + (c[1] + r * Math.sin(t) * 0.78).toFixed(1);
        }
        out += '<path pathLength="1" class="' + (k % 5 === 0 ? 'idx' : '') + '" style="animation-delay:' + (k * 60 + ci * 240 + li * 180) + 'ms" d="' + d + 'Z"/>';
      }
    });
    svg.innerHTML = out;
  });

  /* slow parallax: each depth follows the pointer by a different amount, eased; off with reduced motion and on phones */
  if (!RM) {
    var topoEls = [$('topo0'), $('topo1'), $('topo2')], DEPTH = [8, 18, 32];
    var tx = 0, ty = 0, cx = 0, cy = 0, running = false;
    function frame() {
      cx += (tx - cx) * 0.045; cy += (ty - cy) * 0.045;
      topoEls.forEach(function (s, i) { s.style.transform = 'translate3d(' + (cx * -DEPTH[i]).toFixed(2) + 'px,' + (cy * -DEPTH[i]).toFixed(2) + 'px,0)'; });
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) requestAnimationFrame(frame); else running = false;
    }
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || mqPhone.matches) return;
      tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
      if (!running) { running = true; requestAnimationFrame(frame); }
    });
  }

  /* ---------- the trail arriving from the left: the real Half Dome profile ---------- */
  var J = { x: 940, y: 640 };
  var P = D.profile.points, dMax = P[P.length - 1][0], eMin = Infinity, eMax = -Infinity;
  P.forEach(function (p) { eMin = Math.min(eMin, p[1]); eMax = Math.max(eMax, p[1]); });
  var sx = function (d) { return -10 + d / dMax * (J.x + 10); };
  var sy = function (e) { return 846 - (e - eMin) / (eMax - eMin) * (846 - J.y); };
  var dPath = P.map(function (p, i) { return (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1); }).join('');
  var ink = $('ink'), svgEl = $('trailSvg');
  ink.setAttribute('d', dPath);
  $('area').setAttribute('d', dPath + 'C' + (J.x + 60) + ' ' + J.y + ' ' + (J.x + 80) + ' 860 ' + (J.x + 200) + ' 870L-10 870Z');
  $('hiker').setAttribute('transform', 'translate(' + J.x + ' ' + J.y + ')');
  var L = ink.getTotalLength();
  var drawStarted = false, DRAW_MS = 1900;
  // the line starts hidden; startDraw runs it (Juni asks for a slower draw so she can walk it)
  function drawIn() {
    if (RM) { svgEl.classList.add('drawn'); drawStarted = true; return; }
    ink.style.strokeDasharray = L + ' ' + L;
    ink.style.strokeDashoffset = L;
  }
  function startDraw(ms) {
    if (drawStarted) return;
    drawStarted = true; DRAW_MS = ms || DRAW_MS;
    ink.getBoundingClientRect();
    ink.style.transition = 'stroke-dashoffset ' + DRAW_MS + 'ms cubic-bezier(0.45, 0, 0.2, 1)';
    ink.style.strokeDashoffset = 0;
    setTimeout(function () { svgEl.classList.add('drawn'); }, DRAW_MS * 0.8);
  }

  /* phone: the same SVG, cropped to the end of the climb and the foot of the post */
  function frameSvg() {
    svgEl.setAttribute('viewBox', mqPhone.matches ? '100 400 1000 437' : '0 0 1440 860');
    placeBranches();
  }

  /* branches: from the junction to the edge of each preview card */
  var bA = $('branchA'), bB = $('branchB'), aA = $('aheadA'), aB = $('aheadB'), scene = $('scene');
  var pvR = $('pvRandom'), pvF = $('pvFind');
  var LA = 0, LB = 0;
  function toSvg(px, py) {
    var r = scene.getBoundingClientRect();
    return { x: (px - r.left) / r.width * 1440, y: (py - r.top) / r.height * 860 };
  }
  function placeBranches() {
    if (mqPhone.matches) return;
    var ra = pvR.getBoundingClientRect(), rb = pvF.getBoundingClientRect();
    var ea = toSvg(ra.right + 8, ra.top + ra.height * 0.55), eb = toSvg(rb.left - 8, rb.top + rb.height * 0.32);
    var da = 'M' + J.x + ' ' + J.y + ' C ' + (J.x - 60) + ' ' + J.y + ', ' + (ea.x + 120) + ' ' + ea.y + ', ' + ea.x.toFixed(1) + ' ' + ea.y.toFixed(1);
    var db = 'M' + J.x + ' ' + J.y + ' C ' + (J.x + 70) + ' ' + J.y + ', ' + (eb.x - 90) + ' ' + eb.y + ', ' + eb.x.toFixed(1) + ' ' + eb.y.toFixed(1);
    bA.setAttribute('d', da); aA.setAttribute('d', da);
    bB.setAttribute('d', db); aB.setAttribute('d', db);
    LA = bA.getTotalLength(); LB = bB.getTotalLength();
    [[bA, LA], [bB, LB]].forEach(function (x) {
      x[0].style.transition = 'none';
      x[0].style.strokeDasharray = x[1] + ' ' + x[1];
      x[0].style.strokeDashoffset = (body.dataset.show === (x[0] === bA ? 'random' : 'find')) ? 0 : x[1];
      x[0].getBoundingClientRect();
      x[0].style.transition = RM ? 'none' : 'stroke-dashoffset 800ms cubic-bezier(0.3, 0, 0.2, 1), stroke var(--dur) var(--ease), stroke-width var(--dur) var(--ease)';
    });
  }

  /* ---------- show / hide a branch and its preview ---------- */
  var arms = { random: $('armRandom'), find: $('armFind') }, hideT = null, chosen = false;
  function show(which) {
    clearTimeout(hideT);
    if (chosen && which !== body.dataset.show) return;
    if (which) body.dataset.show = which; else delete body.dataset.show;
    Object.keys(arms).forEach(function (k) { arms[k].classList.toggle('on', k === which); });
    bA.style.strokeDashoffset = which === 'random' ? 0 : LA;
    bB.style.strokeDashoffset = which === 'find' ? 0 : LB;
    if (which === 'random') ring.start(); else if (!mqPhone.matches) ring.stop();
    if (which === 'find') limits.start(); else if (!mqPhone.matches) limits.stop();
  }
  function hideSoon() { clearTimeout(hideT); hideT = setTimeout(function () { if (!chosen) show(null); }, 260); }
  Object.keys(arms).forEach(function (k) {
    var a = arms[k], pv = k === 'random' ? pvR : pvF;
    a.addEventListener('mouseenter', function () { if (!mqPhone.matches) show(k); });
    a.addEventListener('focus', function () { if (!mqPhone.matches) show(k); });
    a.addEventListener('mouseleave', function () { if (!mqPhone.matches) hideSoon(); });
    a.addEventListener('blur', function () { if (!mqPhone.matches) hideSoon(); });
    pv.addEventListener('mouseenter', function () { if (!mqPhone.matches && body.dataset.show === k) clearTimeout(hideT); });
    pv.addEventListener('mouseleave', function () { if (!mqPhone.matches) hideSoon(); });
    /* choose: the line draws on, then we walk down that branch */
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var href = a.getAttribute('href');
      if (!mqPhone.matches) show(k);
      chosen = true;
      body.classList.add('chosen'); a.classList.add('chosen');
      setTimeout(function () { location.href = href; }, RM ? 120 : 850);
    });
  });
  // coming Back from the next page (bfcache): stand at the junction again
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    chosen = false; body.classList.remove('chosen');
    Object.keys(arms).forEach(function (k) { arms[k].classList.remove('chosen'); });
    show(null);
  });

  /* ---------- preview 1: the ring of photos that spins and settles ---------- */
  var ringIds = ['angels-landing', 'cascade-pass-sahale', 'delicate-arch', 'grinnell-glacier', 'zion-narrows', 'mesa-arch', 'longs-peak', 'fairy-falls-grand-prismatic'];
  var byId = {}; D.hikes.forEach(function (h) { byId[h.id] = h; });
  var RH = ringIds.map(function (id) { return byId[id]; }).filter(Boolean);
  var ring = (function () {
    var svg = $('ring'), N = RH.length, SEG = 360 / N, R = 100, r0 = 34, built = false;
    var spin, hubImg, rot = 0, cur = 0, timer = null, on = false;
    var pt = function (rad, deg) { var a = deg * Math.PI / 180; return [rad * Math.sin(a), -rad * Math.cos(a)]; };
    function wedge(i, ro, ri) {
      var a0 = i * SEG - SEG / 2, a1 = a0 + SEG, p = [pt(ro, a0), pt(ro, a1), pt(ri, a1), pt(ri, a0)];
      return 'M' + p[0].join(' ') + 'A' + ro + ' ' + ro + ' 0 0 1 ' + p[1].join(' ') + 'L' + p[2].join(' ') + 'A' + ri + ' ' + ri + ' 0 0 0 ' + p[3].join(' ') + 'Z';
    }
    function build() {
      if (built) return; built = true;
      var defs = el('defs', {}, svg);
      spin = el('g', { class: 'spin' }, svg);
      spin.style.transformOrigin = '0 0';
      RH.forEach(function (h, i) {
        var cp = el('clipPath', { id: 'w' + i }, defs);
        el('path', { d: wedge(i, R, r0) }, cp);
        var c = pt(68, i * SEG);
        el('image', { href: h.photo, x: (c[0] - 52).toFixed(1), y: (c[1] - 52).toFixed(1), width: 104, height: 104, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#w' + i + ')' }, spin);
        el('path', { d: wedge(i, R, r0), class: 'wedge-line' }, spin);
        var a0 = i * SEG - SEG / 2 + 1.5, a1 = i * SEG + SEG / 2 - 1.5, p0 = pt(R + 6, a0), p1 = pt(R + 6, a1);
        el('path', { d: 'M' + p0.join(' ') + 'A' + (R + 6) + ' ' + (R + 6) + ' 0 0 1 ' + p1.join(' '), class: 'rim t-' + h.diff }, spin);
      });
      var hc = el('clipPath', { id: 'hubc' }, defs);
      el('circle', { r: r0 - 4 }, hc);
      el('circle', { r: r0, class: 'hub' }, svg);
      hubImg = el('image', { x: -r0, y: -r0, width: r0 * 2, height: r0 * 2, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#hubc)' }, svg);
      el('circle', { r: r0 - 2, class: 'hub-ring' }, svg);
      el('path', { d: 'M-8 -114H8L0 -99Z', class: 'pointer' }, svg);
      land(0, true);
    }
    function land(k, quiet) {
      cur = k;
      var h = RH[k], q = h.q[QI];
      hubImg.setAttribute('href', h.photo);
      $('lName').textContent = h.name;
      $('lMeta').innerHTML = '<span class="tri t-' + h.diff + '" aria-hidden="true"></span>' + cap(h.diff) + ' &middot; ' + esc(h.park) + ', ' + h.state + '<br>Typical high ' + q[0] + '&deg;F in ' + QN + ', ' + q[1] + ' crowds, past years';
      $('lCredit').textContent = 'Photo: ' + h.author + ', ' + h.lic + ', Wikimedia Commons';
      if (!quiet && !RM) { var b = $('lName').parentNode; b.classList.remove('swap'); void b.offsetWidth; b.classList.add('swap'); }
    }
    function spinOnce() {
      var k = cur; while (k === cur) k = Math.floor(Math.random() * N);
      var want = ((-k * SEG) % 360 + 360) % 360, base = rot + 720;
      rot = base + ((want - base) % 360 + 360) % 360;
      if (RM) { spin.style.transform = 'rotate(' + rot + 'deg)'; land(k); return; }
      spin.style.transform = 'rotate(' + rot + 'deg)';
      timer = setTimeout(function () { land(k); if (on) timer = setTimeout(spinOnce, 1700); }, 2650);
    }
    return {
      build: build,
      start: function () { build(); if (on) return; on = true; clearTimeout(timer); if (RM) { spinOnce(); return; } timer = setTimeout(spinOnce, 250); },
      stop: function () { on = false; clearTimeout(timer); }
    };
  })();

  /* ---------- preview 2: three limits move, the peaks resize (the app's match rule, real typical values) ---------- */
  var limits = (function () {
    var H = D.hikes.map(function (h) { var q = h.q[QI]; return { h: h, t: q[0], s: q[2], w: q[3] }; });
    var temps = H.map(function (x) { return x.t; }), smokes = H.map(function (x) { return x.s; }), wets = H.map(function (x) { return x.w; });
    var tLo = Math.floor(Math.min.apply(null, temps) / 5) * 5, tHi = Math.ceil(Math.max.apply(null, temps) / 5) * 5;
    var sMax = Math.max(5, Math.ceil(Math.max.apply(null, smokes))), wMax = Math.max(10, Math.ceil(Math.max.apply(null, wets)));
    var sortedW = wets.slice().sort(function (a, b) { return a - b; }), wMed = Math.round(sortedW[Math.floor(sortedW.length * 0.45)]);
    var r5 = function (v) { return Math.round(v / 5) * 5; };
    var bandLo = r5(tLo + (tHi - tLo) * 0.4), bandHi = r5(tHi - (tHi - tLo) * 0.1);
    var STATES = [
      {},
      { t: [bandLo, bandHi] },
      { t: [bandLo, bandHi], s: 1 },
      { t: [bandLo, bandHi], s: 1, w: wMed }
    ];
    var pj = function (lon, lat) { var m = D.map; return [(lon - m.lon0) / (m.lon1 - m.lon0) * m.w, (m.lat1 - lat) / (m.lat1 - m.lat0) * m.h]; };
    var svg = $('miniMap'), pks = [];
    el('path', { d: D.us, class: 'us' }, svg);
    H.slice().sort(function (a, b) { return a.h.lat - b.h.lat; }).forEach(function (x) {
      var p = pj(x.h.lon, x.h.lat);
      var g = el('g', { class: 'pk t-' + x.h.diff, transform: 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')' }, svg);
      el('circle', { r: 3.2 }, g);
      x.tri = el('path', { d: 'M0 -15L8.6 2H-8.6Z' }, g);
      x.g = g; pks.push(x);
    });
    function match(x, S) {
      var sc = [];
      if (S.t) sc.push(Math.max(0, 1 - Math.max(S.t[0] - x.t, x.t - S.t[1], 0) / 10));
      if (S.s != null) sc.push(Math.max(0, 1 - Math.max(0, x.s - S.s) / 5));
      if (S.w != null) sc.push(Math.max(0, 1 - Math.max(0, x.w - S.w) / 10));
      if (!sc.length) return { m: 100, out: false };
      return { m: 100 * sc.reduce(function (a, b) { return a + b; }, 0) / sc.length, out: sc.some(function (v) { return v === 0; }) };
    }
    var pct = function (v, lo, hi) { return ((v - lo) / (hi - lo) * 100).toFixed(1); };
    function apply(S) {
      var a = S.t ? pct(S.t[0], tLo, tHi) : 0, b = S.t ? pct(S.t[1], tLo, tHi) : 100;
      $('fTemp').style.setProperty('--a', a); $('fTemp').style.setProperty('--b', b);
      $('kTlo').style.setProperty('--p', a); $('kThi').style.setProperty('--p', b);
      $('vTemp').textContent = S.t ? S.t[0] + '–' + S.t[1] + '°F' : 'Any, ' + tLo + '–' + tHi + '°F';
      var sp = S.s != null ? pct(S.s, 0, sMax) : 100, wp = S.w != null ? pct(S.w, 0, wMax) : 100;
      $('fSmoky').style.setProperty('--b', sp); $('kSmoky').style.setProperty('--p', sp);
      $('fWet').style.setProperty('--b', wp); $('kWet').style.setProperty('--p', wp);
      $('vSmoky').textContent = S.s != null ? S.s + (S.s === 1 ? ' day' : ' days') : 'Any';
      $('vWet').textContent = S.w != null ? S.w + ' days' : 'Any';
      var n = 0;
      pks.forEach(function (x) {
        var r = match(x, S);
        if (!r.out) n++;
        x.g.classList.toggle('out', r.out);
        x.tri.style.transform = r.out ? '' : 'scale(' + Math.max(0.35, Math.sqrt(r.m / 100)).toFixed(3) + ')';
      });
      $('fitN').textContent = n;
    }
    var k = 0, timer = null, on = false;
    function step() { apply(STATES[k]); k = (k + 1) % STATES.length; if (on) timer = setTimeout(step, k === 1 ? 2600 : 1900); }
    apply(RM ? STATES[3] : STATES[0]);
    return {
      start: function () { if (on) return; if (RM) { apply(STATES[3]); return; } on = true; k = 1; clearTimeout(timer); timer = setTimeout(step, 350); },
      stop: function () { on = false; clearTimeout(timer); apply(STATES[0]); k = 0; }
    };
  })();

  /* phone: both previews sit inline and play while they are on screen */
  var io = null;
  function phoneMode() {
    if (io) { io.disconnect(); io = null; }
    if (mqPhone.matches) {
      ring.build();
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          var api = e.target === pvR ? ring : limits;
          if (e.isIntersecting) api.start(); else api.stop();
        });
      }, { threshold: 0.4 });
      io.observe(pvR); io.observe(pvF);
    } else { ring.stop(); limits.stop(); show(null); }
    frameSvg();
  }
  mqPhone.addEventListener('change', phoneMode);
  addEventListener('resize', placeBranches);

  /* ---------- credits for the ring photos ---------- */
  $('crList').innerHTML = RH.map(function (h) {
    return '<li><strong>' + esc(h.name) + '</strong>, ' + esc(h.park) + '<br>Photo: ' + esc(h.author) + ', <a href="' + h.licUrl + '">' + esc(h.lic) + '</a>, <a href="' + h.page + '">Wikimedia Commons</a></li>';
  }).join('');

  /* ---------- go ---------- */
  phoneMode();
  drawIn();
  // draw once the page has loaded: at once if Juni is not coming, else when she is ready (she walks it)
  if (!RM) { var drawT = function () { setTimeout(function () { startDraw(); }, 1200); }; if (document.readyState === 'complete') drawT(); else addEventListener('load', drawT); }
  // build the ring once the page has loaded, so the first hover spins at once
  addEventListener('load', function () { setTimeout(ring.build, 200); });
  // ?show=random|find holds a preview open (for screenshots and review)
  var hold = new URLSearchParams(location.search).get('show');
  if (hold === 'random' || hold === 'find') setTimeout(function () { show(hold); }, RM ? 0 : 400);

  /* ---------- Juni, the guide: loaded after load + idle; the page works without her ---------- */
  function loadJuni(fn) {
    function go() {
      var s = document.createElement('script');
      s.src = '../../juni/juni2d.js'; s.async = true;
      window.addEventListener('juni:ready', function () { fn(window.JuniGuide); }, { once: true });
      document.head.appendChild(s);
    }
    function idle() { (window.requestIdleCallback || function (f) { setTimeout(f, 600); })(go); }
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle);
  }
  loadJuni(function (J) {
    var phone = matchMedia('(max-width: 860px)').matches, walking = false;
    var final = { anchor: 'post', pose: 'compass', say: 'choice.intro', side: phone ? 'near-below' : 'auto' }; // phone: under the post, not docked over the wheel preview
    var upT = 0; // she checks her compass at the post, then puts her hands up as before
    function up() { clearTimeout(upT); if (!walking) J.pose('hands-up'); }
    // the arm's own side decides which hand rises: random arm is left of the post, find arm right of it
    function hand(k) { if (walking) return; clearTimeout(upT); J.pose(k === 'random' ? 'point-l' : 'point-r'); J.say('choice.' + (k === 'random' ? 'random' : 'find'), { once: false }); }
    function progress() { var o = parseFloat(getComputedStyle(ink).strokeDashoffset); return isNaN(o) ? 1 : 1 - o / L; }
    function atPost(enter) { J.stand(Object.assign({ enter: enter }, final)).then(function () { upT = setTimeout(up, 2400); }); }
    function finish() { walking = false; atPost('walk'); }
    // late, restored by Back, or reduced motion: no walk, she stands at the post with her compass, then hands up
    if (RM || (drawStarted && progress() > 0.85)) atPost('fall');
    else {
      walking = true;
      var fw = 0.5 * (phone ? 56 : 102), feet = { isConnected: true, getBoundingClientRect: function () {
        var q = ink.getPointAtLength(Math.max(0, progress()) * L), m = ink.getScreenCTM();
        var x = Math.max(fw, m.a * q.x + m.c * q.y + m.e), y = m.b * q.x + m.d * q.y + m.f + fw * 0.08; // her feet on the drawn line, kept on screen
        return { left: x + fw + 8, right: x + fw + 9, top: y - 1, bottom: y, width: 1, height: 1 };
      } };
      startDraw(2600);
      J.stand({ anchor: feet, pose: 'walk', enter: 'pop', side: phone ? 'near-left' : 'left' });
      (function tick() { if (progress() >= 0.995) return finish(); J.relayout(); requestAnimationFrame(tick); })();
    }
    Object.keys(arms).forEach(function (k) {
      arms[k].addEventListener('mouseenter', function () { hand(k); });
      arms[k].addEventListener('focus', function () { hand(k); });
      arms[k].addEventListener('mouseleave', up);
      arms[k].addEventListener('blur', up);
      arms[k].addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') hand(k); });
    });
  });
})();
