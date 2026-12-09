/* Concept C landing mockup: photo stack, topo lines, the scroll-drawn trail with three waypoints, the fork with previews of its two paths. Vanilla, no requests. */
(function () {
  'use strict';
  var D = window.PF_DATA;
  var root = document.documentElement;
  var mqRM = matchMedia('(prefers-reduced-motion: reduce)');
  var mqPhone = matchMedia('(max-width: 860px)');
  var RM = mqRM.matches || new URLSearchParams(location.search).get('motion') === 'off';
  if (RM) root.classList.add('rm');
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var shortPark = function (p) { return p.replace(' National Parks', ' NPs').replace(' National Park', ' NP'); };
  var QM = ['Jan&ndash;Mar', 'Apr&ndash;Jun', 'Jul&ndash;Sep', 'Oct&ndash;Dec'];

  /* ---------- theme ---------- */
  var themeBtn = $('theme');
  function syncTheme() {
    var t = root.getAttribute('data-theme');
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
  themeBtn.addEventListener('click', function () {
    var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('peak-finder-theme', t); } catch (e) {}
    syncTheme();
  });
  syncTheme();


  /* ---------- hero: photo stack ---------- */
  var hikes = D.hikes, cur = 0, SLIDE_MS = 7000, timer = null, paused = RM, hoverHold = false;
  var inner = $('photosInner'), ticks = $('ticks'), ticksBox = ticks.parentNode;
  ticksBox.style.setProperty('--slide-ms', SLIDE_MS + 'ms');
  hikes.forEach(function (h, i) {
    var f = document.createElement('figure');
    f.className = 'slide' + (i === 0 ? ' on' : '');
    f.setAttribute('aria-hidden', i === 0 ? 'false' : 'true');
    f.innerHTML = '<img src="' + h.photo + '" alt="' + esc(h.name + ', ' + h.park) + '"' + (i > 1 ? ' loading="lazy"' : '') + ' decoding="async">';
    inner.appendChild(f);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tick';
    b.innerHTML = '<span aria-hidden="true">0' + (i + 1) + '</span><span class="sr-only">Photo ' + (i + 1) + ': ' + esc(h.name) + '</span><span class="fill"></span>';
    b.addEventListener('click', function () { show(i, true); });
    ticks.appendChild(b);
  });

  function show(i, user) {
    cur = (i + hikes.length) % hikes.length;
    Array.prototype.forEach.call(inner.children, function (f, k) { f.classList.toggle('on', k === cur); f.setAttribute('aria-hidden', k === cur ? 'false' : 'true'); });
    Array.prototype.forEach.call(ticks.children, function (b, k) {
      b.setAttribute('aria-current', k === cur ? 'true' : 'false');
      var fl = b.querySelector('.fill'); fl.style.animation = 'none'; void fl.offsetWidth; fl.style.animation = '';
    });
    renderCaption(); renderLines();
    if (user) restart();
  }
  function restart() {
    clearTimeout(timer);
    ticksBox.classList.toggle('auto', !paused && !hoverHold);
    if (!paused && !hoverHold) timer = setTimeout(function () { show(cur + 1); restart(); }, SLIDE_MS);
  }
  var pauseBtn = $('pause');
  function syncPause() { pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false'); pauseBtn.setAttribute('aria-label', paused ? 'Play the photos' : 'Pause the photos'); }
  pauseBtn.addEventListener('click', function () { paused = !paused; syncPause(); restart(); });
  syncPause();
  // WCAG 2.2.2: moving content pauses while the pointer or focus is on it
  var hero = $('hero');
  ['mouseenter', 'focusin'].forEach(function (ev) { $('caption').addEventListener(ev, function () { hoverHold = true; restart(); }); ticksBox.addEventListener(ev, function () { hoverHold = true; restart(); }); });
  ['mouseleave', 'focusout'].forEach(function (ev) { $('caption').addEventListener(ev, function () { hoverHold = false; restart(); }); ticksBox.addEventListener(ev, function () { hoverHold = false; restart(); }); });

  function renderCaption() {
    var h = hikes[cur], c = $('caption');
    $('capTri').className = 'tri t-' + h.diff;
    $('capName').textContent = h.name;
    $('capPark').textContent = shortPark(h.park) + ', ' + h.state;
    $('capData').innerHTML = cap(h.diff) + ' &middot; ' + h.len.toFixed(1) + ' mi &middot; ' + fmt(h.gain) + ' ft gain &middot; top ' + fmt(h.top) + ' ft';
    $('capCredit').innerHTML = 'Photo: ' + esc(h.author) + ', <a href="' + h.license_url + '">' + esc(h.license) + '</a>, via <a href="' + h.page + '">Wikimedia Commons</a>';
    c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap');
    $('exName').textContent = h.name;
  }

  /* ---------- hero: topographic contours ---------- */
  (function topo() {
    var svg = $('topo'), W = 1440, H = 900, out = '';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    var centres = [[230, 700, 1.0, 0.4], [520, 180, 0.8, 2.1]];
    centres.forEach(function (c, ci) {
      for (var k = 1; k <= 16; k++) {
        var r0 = k * 34 * c[2], d = '';
        for (var a = 0; a <= 96; a++) {
          var t = a / 96 * Math.PI * 2;
          var r = r0 * (1 + 0.16 * Math.sin(3 * t + c[3] + k * 0.11) + 0.08 * Math.sin(5 * t - k * 0.2 + ci) + 0.05 * Math.cos(7 * t + k * 0.05));
          var x = c[0] + r * Math.cos(t) * 1.25, y = c[1] + r * Math.sin(t) * 0.82;
          d += (a ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }
        out += '<path pathLength="1" class="' + (k % 5 === 0 ? 'idx' : '') + '" style="animation-delay:' + (k * 70 + ci * 300) + 'ms" d="' + d + 'Z"/>';
      }
    });
    svg.innerHTML = out;
  })();

  /* ---------- hero: parallax (scroll and pointer), off with reduced motion ---------- */
  if (!RM) {
    var px = 0, py = 0, sy = 0, ticking = false;
    var topoEl = $('topo');
    function paint() {
      ticking = false;
      if (sy > innerHeight * 1.4 || mqPhone.matches) return;
      inner.style.transform = 'translate3d(' + (px * -10).toFixed(1) + 'px,' + (sy * 0.22 + py * -8).toFixed(1) + 'px,0)';
      topoEl.style.transform = 'translate3d(' + (px * 14).toFixed(1) + 'px,' + (sy * -0.12 + py * 10).toFixed(1) + 'px,0)';
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
    addEventListener('scroll', function () { sy = scrollY; req(); }, { passive: true });
    hero.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; req(); });
  }

  /* ---------- the reading lines (example = the hike in the photo) ---------- */
  function renderLines() {
    var h = hikes[cur];
    $('d0').innerHTML = '<span class="tri t-' + h.diff + '" aria-hidden="true"></span> ' + esc(h.name) + ' &middot; ' + esc(shortPark(h.park)) + ' &middot; ' + cap(h.diff) + ' &middot; ' + h.len.toFixed(1) + ' mi<br>' +
      '<span class="muted">Typical door to trailhead from Seattle:</span> ' + h.hours.toFixed(1) + ' h, ' + (h.mode === 'fly' ? 'flying' : 'driving');
    var q = h.q;
    $('d1').innerHTML = q.map(function (x, i) {
      return '<div class="qc"><span class="ql"><b>Q' + (i + 1) + '</b> ' + QM[i] + '</span><span class="qv">' + x.high + '&deg;F</span><span class="qs">' + cap(x.crowd) + ' &middot; ' + (x.smoky < 0.5 ? 'no' : x.smoky.toFixed(1)) + ' smoky</span></div>';
    }).join('') + '<p class="foot" style="grid-column:1/-1;padding-top:4px">Typical high and smoky days, past years.</p>';
    var max = Math.max.apply(null, q.map(function (x) { return x.cost; }));
    var min = Math.min.apply(null, q.map(function (x) { return x.cost; }));
    var allSame = max === min;
    $('d2').innerHTML = q.map(function (x, i) {
      var w = (x.cost / max * 72).toFixed(1);
      var isMin = x.cost === min && !allSame;
      return '<div class="bar' + (isMin ? ' min' : '') + '"><span>Q' + (i + 1) + '</span><span class="bt"><span class="bf" style="--w:' + w + '"></span><span class="bn" style="--w:' + w + '">$' + fmt(x.cost) + (isMin ? '<span class="tag">cheapest</span>' : '') + '</span></span></div>';
    }).join('') + '<p class="foot">Typical, one traveller, 2 nights, from Seattle' + (allSame ? '; driving, so every quarter costs the same' : '') + '. Not a price quote.</p>';
  }

  /* ---------- the trail: real profile -> path ---------- */
  var P = D.profile.points, X0 = 30, X1 = 760, YLO = 430, YHI = 110;
  var dMax = P[P.length - 1][0], eMin = P[0][1], eMax = P[0][1];
  P.forEach(function (p) { eMin = Math.min(eMin, p[1]); eMax = Math.max(eMax, p[1]); });
  var sx = function (d) { return X0 + d / dMax * (X1 - X0); };
  var syE = function (e) { return YLO - (e - eMin) / (eMax - eMin) * (YLO - YHI); };
  var d = P.map(function (p, i) { return (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + syE(p[1]).toFixed(1); }).join('');
  var ink = $('ink'), ghost = $('ghost'), area = $('area');
  ink.setAttribute('d', d); ghost.setAttribute('d', d);
  area.setAttribute('d', d + 'L' + X1 + ' 460L' + X0 + ' 460Z');
  var bA = $('branchA'), bB = $('branchB');
  var top = { x: X1, y: YHI }, ya = 70, yb = 300;
  bA.setAttribute('d', 'M' + top.x + ' ' + top.y + ' C ' + (top.x + 70) + ' ' + top.y + ', ' + (top.x + 70) + ' ' + ya + ', ' + 912 + ' ' + ya);
  bB.setAttribute('d', 'M' + top.x + ' ' + top.y + ' C ' + (top.x + 80) + ' ' + top.y + ', ' + (top.x + 50) + ' ' + yb + ', ' + 912 + ' ' + yb);
  var fork = $('fork');
  fork.style.setProperty('--ya', (ya / 470 * 100).toFixed(2));
  fork.style.setProperty('--yb', (yb / 470 * 100).toFixed(2));
  $('profName').textContent = D.profile.name;

  // grid: elevation lines in feet, a distance axis in miles
  var M2FT = 3.28084, grid = '';
  for (var ft = 5000; ft <= 8000; ft += 1000) {
    var y = syE(ft / M2FT);
    grid += '<line x1="' + X0 + '" x2="' + X1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text x="' + X0 + '" y="' + (y - 6).toFixed(1) + '">' + fmt(ft) + ' ft</text>';
  }
  grid += '<line x1="' + X0 + '" x2="' + X1 + '" y1="460" y2="460"/>';
  var miMax = dMax / 1609.34;
  for (var mi = 0; mi <= miMax; mi += 2) {
    var x = sx(mi * 1609.34);
    grid += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="456" y2="464"/><text x="' + x.toFixed(1) + '" y="482" text-anchor="middle">' + mi + ' mi</text>';
  }
  $('grid').innerHTML = grid;

  var L = ink.getTotalLength();
  ink.style.strokeDasharray = L + ' ' + L;
  var LA = bA.getTotalLength(), LB = bB.getTotalLength();
  bA.style.strokeDasharray = LA + ' ' + LA; bB.style.strokeDasharray = LB + ' ' + LB;
  var clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
  clip.id = 'drawn'; clip.innerHTML = '<rect x="0" y="0" width="0" height="500"/>';
  $('trailSvg').insertBefore(clip, $('grid'));
  area.setAttribute('clip-path', 'url(#drawn)');
  var clipRect = clip.firstChild;

  // waypoints at fixed fractions of the walk
  var WPF = [0.17, 0.5, 0.83];
  var wps = Array.prototype.slice.call(document.querySelectorAll('.wp'));
  var lines = [$('line0'), $('line1'), $('line2')];
  wps.forEach(function (b, k) {
    var pt = ink.getPointAtLength(L * WPF[k]);
    b.style.setProperty('--x', (pt.x / 1200 * 100).toFixed(2));
    b.style.setProperty('--y', (pt.y / 470 * 100).toFixed(2));
    function peek(on) { lines[k].classList.toggle('peek', on); b.classList.toggle('peek', on); b.setAttribute('aria-expanded', on || lines[k].classList.contains('on') ? 'true' : 'false'); }
    b.addEventListener('mouseenter', function () { peek(true); });
    b.addEventListener('mouseleave', function () { peek(false); });
    b.addEventListener('focus', function () { peek(true); });
    b.addEventListener('blur', function () { peek(false); });
    b.addEventListener('click', function () {
      if (scrollMode) { scrollTo({ top: trailTop() + (WPF[k] * DRAW_END + 0.02) * trailRun(), behavior: RM ? 'auto' : 'smooth' }); }
      else { peek(true); }
    });
  });

  var hiker = $('hiker'), readout = $('readout'), readText = $('readText'), svgEl = $('trailSvg');
  var DRAW_END = 0.66, FORK_END = 0.8;
  function setProgress(p) {
    var f = Math.max(0, Math.min(1, p / DRAW_END));
    ink.style.strokeDashoffset = (L * (1 - f)).toFixed(1);
    clipRect.setAttribute('width', (X0 + f * (X1 - X0)).toFixed(1));
    var pt = ink.getPointAtLength(L * f);
    hiker.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
    var dist = f * dMax / 1609.34, elev = eMin + (YLO - pt.y) / (YLO - YHI) * (eMax - eMin);
    readText.textContent = dist.toFixed(1) + ' mi  ·  ' + fmt(elev * M2FT) + ' ft';
    readout.setAttribute('transform', 'translate(' + (pt.x + 18).toFixed(1) + ' ' + (pt.y + 44).toFixed(1) + ')');
    wps.forEach(function (b, k) {
      var on = f >= WPF[k] - 0.002;
      b.classList.toggle('reached', on); lines[k].classList.toggle('on', on);
      b.setAttribute('aria-expanded', on || b.classList.contains('peek') ? 'true' : 'false');
    });
    var g = Math.max(0, Math.min(1, (p - DRAW_END) / (FORK_END - DRAW_END)));
    bA.style.strokeDashoffset = (LA * (1 - g)).toFixed(1);
    bB.style.strokeDashoffset = (LB * (1 - g)).toFixed(1);
    fork.classList.toggle('on', g >= 0.6);
    svgEl.classList.toggle('at-end', f >= 1);
  }

  // scroll-driven on desktop; on phones and with reduced motion, simpler
  var trail = $('trail'), scrollMode = false;
  function trailTop() { return trail.getBoundingClientRect().top + scrollY; }
  function trailRun() { return trail.offsetHeight - innerHeight; }
  function onScroll() {
    if (!scrollMode) return;
    var p = (scrollY - trailTop()) / trailRun();
    setProgress(Math.max(0, Math.min(1, p)));
  }
  var io = null, played = false;
  function playOnce() {
    if (played) return; played = true;
    var t0 = performance.now(), DUR = 2600;
    (function step(now) {
      var k = Math.min(1, (now - t0) / DUR);
      setProgress((1 - Math.pow(1 - k, 3)) * 1);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function mode() {
    scrollMode = !RM && !mqPhone.matches;
    if (io) { io.disconnect(); io = null; }
    if (RM) { setProgress(1); return; }
    if (scrollMode) { onScroll(); return; }
    setProgress(played ? 1 : 0);
    io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) playOnce(); }, { threshold: 0.35 });
    io.observe(document.querySelector('.plot'));
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  mqPhone.addEventListener('change', mode);
  mode();
  // keyboard: when focus lands on the fork, show the end of the walk too
  fork.addEventListener('focusin', function () { if (scrollMode && fork.getBoundingClientRect().top > innerHeight) return; bA.style.strokeDashoffset = 0; bB.style.strokeDashoffset = 0; });

  /* ---------- the fork: previews ---------- */
  var strip = $('strip'), locked = null;
  var pvR = $('pvRandom'), pvF = $('pvFilters');
  function preview(which) {
    which = which || locked;
    if (which === 'random') ring();
    if (which) { strip.dataset.show = which; svgEl.dataset.show = which; } else { delete strip.dataset.show; delete svgEl.dataset.show; }
    pvR.setAttribute('aria-hidden', which === 'random' ? 'false' : 'true');
    pvF.setAttribute('aria-hidden', which === 'filters' ? 'false' : 'true');
    document.querySelectorAll('.branch-btn').forEach(function (b) { b.classList.toggle('on', b.dataset.b === which); });
  }
  document.querySelectorAll('.branch-btn').forEach(function (b) {
    var w = b.dataset.b;
    b.addEventListener('mouseenter', function () { preview(w); });
    b.addEventListener('focus', function () { preview(w); });
    b.addEventListener('mouseleave', function () { preview(null); });
    b.addEventListener('blur', function () { preview(null); });
    b.addEventListener('click', function () { locked = w; preview(w); }); // the link itself navigates
  });

  // random-selector preview: a ring of 12 hike photos (from data.js), pointer at the top on the picked one.
  // Built on the first preview, so the photos load only when someone looks.
  var ringSet = hikes.concat(D.all.filter(function (a) { return !hikes.some(function (h) { return h.id === a.id; }); })).slice(0, 12);
  var ringBuilt = false;
  function ring() {
    if (ringBuilt) return; ringBuilt = true;
    var N = ringSet.length, C = 110, R = 78, r = 19, s = '<defs>';
    var set = ringSet;
    set.forEach(function (h, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / N, x = C + R * Math.cos(a), y = C + R * Math.sin(a);
      s += '<clipPath id="rc' + i + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '"/></clipPath>';
    });
    s += '</defs><g class="spin"><circle class="rim" cx="' + C + '" cy="' + C + '" r="' + R + '"/>';
    set.forEach(function (h, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / N, x = C + R * Math.cos(a), y = C + R * Math.sin(a);
      s += '<line class="spoke" x1="' + C + '" y1="' + C + '" x2="' + (C + (R - r) * Math.cos(a)).toFixed(1) + '" y2="' + (C + (R - r) * Math.sin(a)).toFixed(1) + '"/>';
      s += '<circle class="ph" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '"/>';
      s += '<image href="' + h.photo + '" x="' + (x - r).toFixed(1) + '" y="' + (y - r).toFixed(1) + '" width="' + 2 * r + '" height="' + 2 * r + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#rc' + i + ')"/>';
      if (i === 0) s += '<circle class="pick-ring" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '"/>';
    });
    s += '</g><circle class="hub" cx="' + C + '" cy="' + C + '" r="22"/><circle class="hub-dot" cx="' + C + '" cy="' + C + '" r="4"/>';
    s += '<path class="pointer" d="M' + (C - 8) + ' 2h16l-8 ' + 10 + 'Z"/>';
    $('ring').innerHTML = s;
  }

  // filter-rail preview: tiny histograms from the real Q1 values of all 23 hikes
  function hist(id, vals, lo, hi, bins) {
    var c = new Array(bins).fill(0), w = (hi - lo) / bins;
    vals.forEach(function (v) { c[Math.max(0, Math.min(bins - 1, Math.floor((v - lo) / w)))]++; });
    var m = Math.max.apply(null, c), bw = 120 / bins, s = '';
    c.forEach(function (n, i) { var h = n / m * 30; s += '<rect x="' + (i * bw + 1).toFixed(1) + '" y="' + (32 - h).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="1"/>'; });
    $(id).innerHTML = s + '<line x1="0" x2="120" y1="33.2" y2="33.2"/>';
  }
  var ht = D.hist_q1;
  var tlo = Math.floor(Math.min.apply(null, ht.temp) / 5) * 5, thi = Math.ceil(Math.max.apply(null, ht.temp) / 5) * 5;
  hist('hTemp', ht.temp, tlo, thi, 10);
  $('hTempV').textContent = tlo + '–' + thi + '°F, wide open';
  hist('hSmoky', ht.smoky, 0, Math.max(5, Math.ceil(Math.max.apply(null, ht.smoky))), 8);
  hist('hWet', ht.wet, 0, Math.ceil(Math.max.apply(null, ht.wet)), 10);

  /* ---------- credits ---------- */
  $('crList').innerHTML = ringSet.map(function (h) {
    return '<li><img src="' + h.photo + '" alt="" loading="lazy"><span><strong>' + esc(h.name) + '</strong>' + esc(h.park) + '<br>Photo: ' + esc(h.author) + ', <a href="' + h.license_url + '">' + esc(h.license) + '</a>, <a href="' + h.page + '">Wikimedia Commons</a></span></li>';
  }).join('');

  /* ---------- where the links go ----------
     "Start hiking" opens the choice page (Random hike selector or Find your own hike).
     ?next=a|b|c picks which choice-page design opens (the review page sets it); default a.
     The two fork branches skip the choice page and go straight to the random selector and the filters page. */
  var nextOpt = (new URLSearchParams(location.search).get('next') || 'b').replace(/[^abc]/g, '') || 'a';
  $('start').setAttribute('href', '../choice/index.html');

  /* ---------- go ---------- */
  show(0);
  restart();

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
  loadJuni(function (J) { // beside the Start button; on a wide screen the bubble goes to her right so it never covers the lede
    // she lands blowing her trail whistle, then points at Start hiking
    J.stand({ anchor: 'start', pose: 'whistle', side: 'near-right', bubble: 'right', enter: 'fall', say: mqPhone.matches ? undefined : 'landing' }) // phone: no bubble, it would cover the lede
      .then(function () { setTimeout(function () { J.pose('auto'); }, 1600); }); });
})();
