/* Page 2, Concept C, "the photo wall". Vanilla JS, no build, no requests.
   The wall is the ranked list; the ring in its middle is the random picker, and after it lands, the year dial.
   Match and trip cost are line-by-line ports of app/src/models/match.ts and cost.ts (as in canvas-b), so every number is the app's number. */
;(function () {
  'use strict'
  var D = window.PF_DATA
  var HIKES = D.hikes
  var root = document.documentElement
  var qs = new URLSearchParams(location.search)
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.get('motion') === 'off'
  if (RM) root.classList.add('rm')
  var phone = matchMedia('(max-width: 860px)')
  var $ = function (id) { return document.getElementById(id) }
  var SVGNS = 'http://www.w3.org/2000/svg'
  var PHOTO = '../../'

  /* ---------- words: the same everywhere (Q1 = Jan-Mar = Winter) ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  var QNAME = ['Winter', 'Spring', 'Summer', 'Autumn']
  var QSPAN = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec']
  var CITIES = [['SEA', 'Seattle'], ['SFO', 'San Francisco'], ['LAX', 'Los Angeles'], ['PHX', 'Phoenix'], ['DEN', 'Denver'], ['DFW', 'Dallas/Fort Worth'], ['ORD', 'Chicago'], ['ATL', 'Atlanta'], ['NYC', 'New York'], ['DCA', 'Washington DC']]
  var cityName = function (c) { for (var i = 0; i < CITIES.length; i++) if (CITIES[i][0] === c) return CITIES[i][1]; return c }
  var DIFF = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' }
  var CROWD = ['Quiet', 'Moderate', 'Busy', 'Any']
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US') }
  var r1 = function (n) { return Math.round(n * 10) / 10 }
  var days = function (n) { var r = r1(n); return r === 0 ? 'None' : String(r) }
  var shortPark = function (p) { return p.replace(' National Parks', ' NPs').replace(' National Park', ' NP') }
  var icon = function (id, s) { return '<svg class="icon" width="' + (s || 16) + '" height="' + (s || 16) + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>' }

  /* ---------- state (the same URL keys as Explore) ---------- */
  var nextQ = Math.floor(new Date().getMonth() / 3) + 2; if (nextQ > 4) nextQ = 1
  var ANY = { tLo: 20, tHi: 110, smoke: 20, rain: 40, travel: 16 }
  var S = {
    city: 'SEA', q: nextQ, tLo: ANY.tLo, tHi: ANY.tHi, crowd: null, smoke: ANY.smoke, rain: ANY.rain, travel: ANY.travel,
    diff: { easy: true, moderate: true, hard: true },
    mode: 'pick', landed: null, month: 0
  }
  ;(function readUrl() {
    if (qs.has('from')) S.city = qs.get('from') === 'skip' ? '' : qs.get('from')
    if (qs.get('q')) S.q = Math.min(4, Math.max(1, +qs.get('q')))
    if (qs.get('temp')) { var t = qs.get('temp').split('-'); S.tLo = +t[0]; S.tHi = +t[1] }
    if (qs.get('crowd') !== null && qs.get('crowd') !== '') S.crowd = +qs.get('crowd')
    if (qs.get('smoke')) S.smoke = +qs.get('smoke')
    if (qs.get('rain')) S.rain = +qs.get('rain')
    if (qs.get('travel')) S.travel = +qs.get('travel')
    if (qs.get('diff')) { var d = qs.get('diff').split(','); S.diff = { easy: d.indexOf('easy') >= 0, moderate: d.indexOf('moderate') >= 0, hard: d.indexOf('hard') >= 0 } }
  })()
  var PATH = qs.get('path')

  /* ---------- the models ---------- */
  var TOL = { temp: 10, crowd: 2, smoky: 5, wet: 10, travel: 2 }
  function crowdLevel(r) { return r <= 0.4 ? r / 0.4 : r <= 0.7 ? 1 + (r - 0.4) / 0.3 : 2 + (r - 0.7) / 0.3 }
  function crowdBand(r) { return r < 0.4 ? 'Quiet' : r < 0.7 ? 'Moderate' : 'Busy' }
  function mo(h, i) { var m = h.m[i]; return { p25: m[0], p50: m[1], p75: m[2], crowd: m[3], smoky: m[4], wet: m[5], snow: m[6], heat: m[7], day: m[8], rise: m[9], set: m[10], closed: !!m[11], missing: m[12] || [] } }
  function qMonths(h, q) { return [0, 1, 2].map(function (k) { return mo(h, (q - 1) * 3 + k) }) }
  function travelHours(h, city) { var t = h.travel[city]; if (!t) return null; return t[2] === 'fly' ? t[1] : t[0] }
  function active() {
    return {
      temp: S.tLo > ANY.tLo || S.tHi < ANY.tHi, crowd: S.crowd != null, smoky: S.smoke < ANY.smoke,
      wet: S.rain < ANY.rain, travel: !!S.city && S.travel < ANY.travel
    }
  }
  function qValues(h, q) {
    var ms = qMonths(h, q), miss = {}
    ms.forEach(function (m) { m.missing.forEach(function (k) { miss[k] = 1 }) })
    var sum = function (k) { return ms.reduce(function (s, m) { return s + m[k] }, 0) }
    return {
      temp: miss.temp || ms.some(function (m) { return m.p50 == null }) ? null : sum('p50') / 3,
      crowd: miss.crowd ? null : sum('crowd') / 3,
      smoky: miss.smoky ? null : sum('smoky'),
      wet: miss.wet || ms.some(function (m) { return m.wet == null }) ? null : sum('wet'),
      trav: S.city ? travelHours(h, S.city) : null,
      closed: ms.some(function (m) { return m.closed })
    }
  }
  function match(h, q, lim) {
    var L = lim || S, A = lim ? lim.act : active()
    var v = qValues(h, q), f = []
    var add = function (key, label, value, past) {
      if (!A[key]) return
      if (value == null) return f.push({ key: key, label: label, value: null, score: null })
      var d = Math.max(0, past(value))
      f.push({ key: key, label: label, value: value, d: d, score: Math.max(0, 1 - d / TOL[key]) })
    }
    add('temp', 'heat or cold', v.temp, function (x) { return Math.max(L.tLo - x, x - L.tHi) })
    add('crowd', 'crowds', v.crowd == null ? null : crowdLevel(v.crowd), function (x) { return x - (L.crowd + 1) })
    add('smoky', 'smoky days', v.smoky, function (x) { return x - L.smoke })
    add('wet', 'wet days', v.wet, function (x) { return x - L.rain })
    add('travel', 'travel time', v.trav, function (x) { return x - L.travel })
    var act = f.filter(function (x) { return x.score != null })
    var score = act.length ? (100 * act.reduce(function (s, x) { return s + x.score }, 0)) / act.length : 100
    var zero = act.some(function (x) { return x.score === 0 })
    return { match: score, f: f, v: v, none: !f.length, zero: zero, skipped: f.filter(function (x) { return x.score == null }) }
  }
  // cost.ts: 1 traveller, 2 nights, the shorter door-to-trailhead mode; a $0 fare means DOT has no fare, so drive.
  function trip(h, q, city) {
    if (!city || !h.cost || !h.cost[city]) return null
    var r = h.cost[city][q - 1]; if (!r) return null
    var t = h.travel[city]
    var mode = t && t[2] === 'fly' && r[0] > 0 ? 'fly' : 'drive'
    var travellers = 1, nights = 2, vehicles = 1, rooms = 1
    var transport = mode === 'fly' ? r[0] * 2 * travellers + r[1] * (nights + 1) : ((r[2] * 2) / r[4]) * r[3] * vehicles
    var sub = transport + r[5] * nights * rooms * 1.12 + r[6] * (nights + 0.5) * travellers + Math.min(r[7] * vehicles, 80) + r[8]
    return { total: sub * 1.15, mode: mode }
  }

  /* ---------- ranking: who is on the wall, who is on the ring ---------- */
  var ranked = [] // [{h, i, r, fits, cost}]
  function rank() {
    ranked = HIKES.map(function (h, i) {
      var r = match(h, S.q)
      var fits = S.diff[h.diff] && !r.zero
      return { h: h, i: i, r: r, fits: fits, cost: trip(h, S.q, S.city) }
    })
    ranked.sort(function (a, b) {
      if (a.fits !== b.fits) return a.fits ? -1 : 1
      var d = Math.round(b.r.match) - Math.round(a.r.match); if (d) return d
      var ca = a.cost ? a.cost.total : Infinity, cb = b.cost ? b.cost.total : Infinity // tie: cheaper first (the app's rule)
      if (ca !== cb) return ca - cb
      return a.h.name < b.h.name ? -1 : 1
    })
    return ranked
  }
  var onRing = function () { return ranked.filter(function (x) { return x.fits }).slice(0, 12) }

  /* ---------- theme ---------- */
  var themeBtn = $('theme')
  function syncTheme() { themeBtn.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'Switch to light theme' : 'Switch to dark theme') }
  themeBtn.addEventListener('click', function () {
    var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
    root.setAttribute('data-theme', t)
    try { localStorage.setItem('peak-finder-theme', t) } catch (e) {}
    syncTheme()
  })
  syncTheme()

  /* ---------- the top bar ---------- */
  var cityOpts = CITIES.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + ' (' + c[0] + ')</option>' }).join('') + '<option value="">Skip, no home city</option>'
  $('city').innerHTML = cityOpts; $('gCity').innerHTML = cityOpts
  $('city').value = S.city
  $('city').addEventListener('change', function () { S.city = $('city').value; $('gCity').value = S.city; changed() })

  $('qchips').insertAdjacentHTML('beforeend', [1, 2, 3, 4].map(function (q) {
    return '<label class="qchip"><input type="radio" name="q" value="' + q + '"><span><b>Q' + q + '</b><small>' + QSPAN[q - 1] + '</small></span></label>'
  }).join(''))
  $('gQuarters').innerHTML = [1, 2, 3, 4].map(function (q) {
    return '<label class="qchip big"><input type="radio" name="gq" value="' + q + '"><span><b>Q' + q + '</b><small>' + QSPAN[q - 1] + ' &middot; ' + QNAME[q - 1] + '</small></span></label>'
  }).join('')
  function syncQuarter() {
    document.querySelectorAll('input[name=q], input[name=gq]').forEach(function (r) { r.checked = +r.value === S.q })
  }
  $('qchips').addEventListener('change', function (e) {
    S.q = +e.target.value
    if (S.mode === 'year') setMonth((S.q - 1) * 3 + 1)
    changed()
  })

  /* ---------- the Limits popover ---------- */
  var lim = $('limits'), limBtn = $('limitsBtn')
  function openLimits(open, focus) {
    lim.hidden = !open
    limBtn.setAttribute('aria-expanded', String(open))
    document.body.classList.toggle('lim-open', open)
    if (open && focus) $('tLo').focus()
    if (!open && focus) limBtn.focus()
  }
  limBtn.addEventListener('click', function () { openLimits(lim.hidden, true) })
  $('limitsClose').addEventListener('click', function () { openLimits(false, true) })
  $('limitsDone').addEventListener('click', function () { openLimits(false); $('spin').focus() })
  document.addEventListener('pointerdown', function (e) {
    if (!lim.hidden && !lim.contains(e.target) && !limBtn.contains(e.target) && !phone.matches) openLimits(false)
  })

  $('crowdSeg').innerHTML = CROWD.map(function (w, k) {
    return '<label class="segb"><input type="radio" name="crowd" value="' + (k < 3 ? k : '') + '"><span>' + w + '</span></label>'
  }).join('')
  $('diffSeg').innerHTML = ['easy', 'moderate', 'hard'].map(function (d) {
    return '<label class="segb"><input type="checkbox" name="diff" value="' + d + '"><span><i class="tri t-' + d + '" aria-hidden="true"></i>' + DIFF[d] + '</span></label>'
  }).join('')

  function fmtTemp() { return S.tLo <= ANY.tLo && S.tHi >= ANY.tHi ? 'Any' : S.tLo + '–' + S.tHi + '°F' }
  function syncLimits() {
    $('tLo').value = S.tLo; $('tHi').value = S.tHi
    $('tLo').setAttribute('aria-valuetext', S.tLo <= ANY.tLo ? 'No lower limit' : S.tLo + ' degrees Fahrenheit')
    $('tHi').setAttribute('aria-valuetext', S.tHi >= ANY.tHi ? 'No upper limit' : S.tHi + ' degrees Fahrenheit')
    $('tempOut').textContent = fmtTemp()
    $('smoke').value = S.smoke; $('rain').value = S.rain; $('travel').value = S.travel
    var sm = S.smoke >= ANY.smoke ? 'Any' : S.smoke + ' days', rn = S.rain >= ANY.rain ? 'Any' : S.rain + ' days', tv = S.travel >= ANY.travel ? 'Any' : S.travel + ' h'
    $('smokeOut').textContent = sm; $('smoke').setAttribute('aria-valuetext', sm === 'Any' ? 'Any, not counted' : sm + ' in the quarter')
    $('rainOut').textContent = rn; $('rain').setAttribute('aria-valuetext', rn === 'Any' ? 'Any, not counted' : rn + ' in the quarter')
    $('travelOut').textContent = S.city ? tv : 'Off'; $('travel').setAttribute('aria-valuetext', tv === 'Any' ? 'Any, not counted' : tv + ' door to trailhead')
    $('travel').disabled = !S.city
    $('limTravel').classList.toggle('off', !S.city)
    $('travelNote').hidden = !!S.city
    document.querySelectorAll('input[name=crowd]').forEach(function (r) { r.checked = (r.value === '' ? null : +r.value) === S.crowd })
    document.querySelectorAll('input[name=diff]').forEach(function (c) { c.checked = S.diff[c.value] })
    var a = active(), n = Object.keys(a).filter(function (k) { return a[k] }).length + (S.diff.easy && S.diff.moderate && S.diff.hard ? 0 : 1)
    $('limitCount').textContent = n ? String(n) : ''
    $('limitCount').setAttribute('aria-label', n ? n + ' set' : '')
    // the range track fill
    var p = function (v, a0, a1) { return ((v - a0) / (a1 - a0) * 100).toFixed(1) + '%' }
    $('limTemp').style.setProperty('--lo', p(S.tLo, 20, 110)); $('limTemp').style.setProperty('--hi', p(S.tHi, 20, 110))
    hist()
  }
  // a tiny histogram of hikes under each slider, for the chosen quarter (bars inside the limit are darker)
  function histogram(el, vals, a0, a1, inside) {
    var bins = 18, c = new Array(bins).fill(0)
    vals.forEach(function (v) { if (v == null) return; var b = Math.min(bins - 1, Math.max(0, Math.floor((v - a0) / (a1 - a0) * bins))); c[b]++ })
    var mx = Math.max.apply(null, c) || 1
    el.innerHTML = c.map(function (n, b) {
      var mid = a0 + (b + 0.5) / bins * (a1 - a0)
      return '<i class="' + (inside(mid) ? 'in' : '') + '" style="height:' + (n ? 12 + 88 * n / mx : 0) + '%"></i>'
    }).join('')
  }
  function hist() {
    var vs = HIKES.map(function (h) { return qValues(h, S.q) })
    histogram($('histTemp'), vs.map(function (v) { return v.temp }), 20, 110, function (x) { return x >= S.tLo && x <= S.tHi })
    histogram($('histSmoke'), vs.map(function (v) { return v.smoky }), 0, 20, function (x) { return x <= S.smoke })
    histogram($('histRain'), vs.map(function (v) { return v.wet }), 0, 40, function (x) { return x <= S.rain })
    histogram($('histTravel'), HIKES.map(function (h) { return S.city ? travelHours(h, S.city) : null }), 2, 16, function (x) { return x <= S.travel })
  }
  $('tLo').addEventListener('input', function () { S.tLo = Math.min(+this.value, S.tHi - 1); changed() })
  $('tHi').addEventListener('input', function () { S.tHi = Math.max(+this.value, S.tLo + 1); changed() })
  $('smoke').addEventListener('input', function () { S.smoke = +this.value; changed() })
  $('rain').addEventListener('input', function () { S.rain = +this.value; changed() })
  $('travel').addEventListener('input', function () { S.travel = +this.value; changed() })
  $('crowdSeg').addEventListener('change', function (e) { S.crowd = e.target.value === '' ? null : +e.target.value; changed() })
  $('diffSeg').addEventListener('change', function (e) {
    S.diff[e.target.value] = e.target.checked
    if (!S.diff.easy && !S.diff.moderate && !S.diff.hard) { S.diff[e.target.value] = true; e.target.checked = true; note('Keep at least one difficulty.') }
    changed()
  })
  $('reset').addEventListener('click', function () {
    S.tLo = ANY.tLo; S.tHi = ANY.tHi; S.crowd = null; S.smoke = ANY.smoke; S.rain = ANY.rain; S.travel = ANY.travel
    S.diff = { easy: true, moderate: true, hard: true }
    changed()
  })

  /* ---------- the wall (the ranked list) ---------- */
  var tiles = $('tiles'), tileEls = []
  HIKES.forEach(function (h, i) {
    var li = document.createElement('li')
    li.className = 'tile'
    li.dataset.i = i
    li.innerHTML = '<button type="button" class="tile-btn" aria-describedby="tm' + i + '">' +
      '<img src="' + PHOTO + h.photo + '" alt="" loading="' + (i < 12 ? 'eager' : 'lazy') + '" decoding="async">' +
      '<span class="badge num-s"></span>' +
      '<span class="tile-txt"><span class="tile-name">' + esc(h.name) + '</span>' +
      '<span class="tile-park">' + esc(shortPark(h.park)) + ', ' + h.state + '</span>' +
      '<span class="tile-more num-s" id="tm' + i + '"></span></span>' +
      '<span class="tile-diff"><i class="tri t-' + h.diff + '" aria-hidden="true"></i>' + DIFF[h.diff] + '</span>' +
      '</button>'
    li.querySelector('button').addEventListener('click', function () { if (S.mode === 'pick' && !spinning) land(i, true) })
    li.addEventListener('mouseenter', function () { hoverHike(i) })
    li.addEventListener('mouseleave', function () { hoverHike(null) })
    li.addEventListener('focusin', function () { hoverHike(i) })
    li.addEventListener('focusout', function () { hoverHike(null) })
    tiles.appendChild(li); tileEls[i] = li
  })

  function renderWall(animate) {
    // FLIP: remember where each tile was, re-order, then glide (the list re-sorts with a slide)
    var before = {}
    if (animate && !RM) tileEls.forEach(function (t, i) { before[i] = t.getBoundingClientRect() })
    var anyAct = Object.keys(active()).some(function (k) { return active()[k] })
    ranked.forEach(function (x, k) {
      var t = tileEls[x.i], pct = Math.round(x.r.match)
      t.style.order = k
      t.classList.toggle('out', !x.fits)
      var badge = t.querySelector('.badge')
      badge.textContent = !x.fits ? 'Filtered out' : anyAct ? pct + '%' : 'No limits set'
      var v = x.r.v, bits = []
      if (v.temp != null) bits.push('High ' + Math.round(v.temp) + '°F')
      if (v.crowd != null) bits.push(crowdBand(v.crowd))
      if (v.smoky != null) bits.push(Math.round(v.smoky) + ' smoky')
      if (x.cost) bits.push(usd(x.cost.total))
      t.querySelector('.tile-more').textContent = 'Q' + S.q + ' typical: ' + bits.join(' · ')
      t.querySelector('button').setAttribute('aria-label', (k + 1) + '. ' + x.h.name + ', ' + x.h.park + '. ' +
        (!x.fits ? 'Filtered out by your limits' : anyAct ? pct + '% match' : 'no limits set') + '. Opens it on the dial.')
      t.dataset.rank = k + 1
    })
    if (animate && !RM) {
      tileEls.forEach(function (t, i) {
        var a = before[i], b = t.getBoundingClientRect()
        var dx = a.left - b.left, dy = a.top - b.top
        if (!dx && !dy) return
        t.style.transition = 'none'
        t.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
        requestAnimationFrame(function () { requestAnimationFrame(function () { t.style.transition = ''; t.style.transform = '' }) })
      })
    }
    var fit = ranked.filter(function (x) { return x.fits }).length
    $('fitCount').innerHTML = '<b class="num-s">' + fit + '</b> of 23 hikes fit Q' + S.q + ' <span>typical, past years</span>'
  }

  /* ---------- the ring: SVG built once, the picker group rebuilt when the matches change ---------- */
  var C = 300, R_IN = 150, R_OUT = 252, R_CROWD0 = 126, R_CROWD1 = 140, R_KNOB = 266, R_LAB = 290
  var T0 = 25, T1 = 105
  var rT = function (t) { return R_IN + (Math.max(T0, Math.min(T1, t)) - T0) / (T1 - T0) * (R_OUT - R_IN) }
  function pol(r, deg) { var a = (deg * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)] }
  function sector(r0, r1, a0, a1) {
    if (a1 - a0 >= 359.99) a1 = a0 + 359.99
    var p0 = pol(r1, a0), p1 = pol(r1, a1), p2 = pol(r0, a1), p3 = pol(r0, a0), big = a1 - a0 > 180 ? 1 : 0
    return 'M' + p0 + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + p1 + 'L' + p2 + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + p3 + 'Z'
  }
  function arc(r, a0, a1) {
    var p0 = pol(r, a0), p1 = pol(r, a1), big = ((a1 - a0 + 360) % 360) > 180 ? 1 : 0
    return 'M' + p0 + 'A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + p1
  }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag)
    for (var k in attrs) e.setAttribute(k, attrs[k])
    if (parent) parent.appendChild(e)
    return e
  }
  var ring = $('ring'), G = {}, Y = { wedge: [], mid: [], crowd: [], label: [], closed: [], qarc: [], qtext: [] }
  ;(function buildRing() {
    var defs = el('defs', {}, ring)
    el('circle', { cx: C, cy: C, r: 92 }, el('clipPath', { id: 'photo-clip' }, defs))
    var hatch = el('pattern', { id: 'closed-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs)
    el('rect', { width: 6, height: 6, class: 'hatch-a' }, hatch)
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch-b' }, hatch)
    G.defs = defs
    el('circle', { cx: C, cy: C, r: R_OUT + 10, class: 'face' }, ring)

    // year group (B's dial)
    var y = G.year = el('g', { class: 'g-year' }, ring)
    Y.band = el('path', { class: 'band' }, y)
    ;[40, 60, 80, 100].forEach(function (t) { el('circle', { cx: C, cy: C, r: rT(t), class: 'grid' }, y) })
    for (var i = 0; i < 12; i++) {
      var a0 = i * 30 + 3.5, a1 = (i + 1) * 30 - 3.5
      Y.closed.push(el('path', { d: sector(R_IN, R_OUT, a0, a1), class: 'closed' }, y))
      Y.crowd.push(el('path', { d: sector(R_CROWD0, R_CROWD1, a0, a1), class: 'crowd' }, y))
      Y.wedge.push(el('path', { class: 'wedge' }, y))
      Y.mid.push(el('path', { class: 'mid' }, y))
      var lp = pol(R_LAB, i * 30 + 15)
      var t = el('text', { x: lp[0], y: lp[1], class: 'mlabel', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, y)
      t.textContent = MON[i]; Y.label.push(t)
    }
    for (var q = 0; q < 4; q++) {
      Y.qarc.push(el('path', { d: arc(318, q * 90 + 2, (q + 1) * 90 - 2), class: 'qarc' }, y))
      var qp = pol(352, q * 90 + 45)
      Y.qtext.push(el('text', { x: qp[0], y: qp[1], class: 'qtext', 'text-anchor': q < 2 ? 'start' : 'end', 'dominant-baseline': 'central' }, y))
    }
    Y.bandHi = el('text', { class: 'blabel', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, y)
    Y.bandLo = el('text', { class: 'blabel', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, y)
    el('circle', { cx: C, cy: C, r: 104, class: 'night' }, y)
    Y.day = el('path', { class: 'day' }, y)
    Y.sun = el('circle', { r: 5, class: 'sun' }, y)
    Y.knob = el('g', { class: 'knob' }, y)
    el('line', { x1: C, y1: C - R_CROWD1 - 2, x2: C, y2: C - R_KNOB + 12, class: 'hand' }, Y.knob)
    el('circle', { cx: C, cy: C - R_KNOB, r: 14, class: 'knob-dot' }, Y.knob)
    el('circle', { cx: C, cy: C - R_KNOB, r: 4.5, class: 'knob-core' }, Y.knob)

    // picker group: photo slices that turn, upright labels outside, the peak pointer at the top
    var p = G.pick = el('g', { class: 'g-pick' }, ring)
    G.spinner = el('g', { class: 'spinner' }, p)
    G.labels = el('g', { class: 'slabels' }, p)
    G.pointer = el('path', { d: 'M' + (C - 15) + ' ' + (C - 284) + 'L' + (C + 15) + ' ' + (C - 284) + 'L' + C + ' ' + (C - 250) + 'Z', class: 'pointer' }, p)

    // the centre photo, shared by both modes
    G.photoA = el('image', { x: C - 92, y: C - 92, width: 184, height: 184, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#photo-clip)', class: 'photo' }, ring)
    el('circle', { cx: C, cy: C, r: 92, class: 'photo-ring' }, ring)
    el('circle', { cx: C, cy: C, r: 340, class: 'focus-ring' }, ring)
  })()

  var segs = [], rot = 0, underIdx = -1, spinning = false
  function buildSegments() {
    var list = onRing()
    G.spinner.innerHTML = ''; G.labels.innerHTML = ''
    G.defs.querySelectorAll('.pp').forEach(function (n) { n.remove() })
    segs = []
    $('ringN').textContent = String(list.length)
    $('empty').hidden = list.length > 0
    $('pickCap').hidden = list.length === 0
    if (!list.length) { emptyState(); G.photoA.setAttribute('href', ''); return }
    var w = list.map(function (x) { return Math.max(8, x.r.match) }), tot = w.reduce(function (a, b) { return a + b }, 0)
    var a = 0
    list.forEach(function (x, k) {
      var span = (w[k] / tot) * 360, a0 = a, a1 = a + span
      a = a1
      var pat = el('pattern', { id: 'pp' + k, class: 'pp', patternContentUnits: 'objectBoundingBox', width: 1, height: 1 }, G.defs)
      el('image', { href: PHOTO + x.h.photo, width: 1, height: 1, preserveAspectRatio: 'xMidYMid slice' }, pat)
      var g = el('g', { class: 'seg seg-' + x.h.diff }, G.spinner)
      el('path', { d: sector(110, 246, a0, a1), fill: 'url(#pp' + k + ')', class: 'slice' }, g)
      el('path', { d: sector(110, 246, a0, a1), class: 'slice-tint' }, g)
      el('path', { d: sector(247, 258, a0 + 0.6, a1 - 0.6), class: 'rim' }, g)
      var lab = el('g', { class: 'slab' }, G.labels)
      el('circle', { r: 17, class: 'slab-bg' }, lab)
      var tx = el('text', { class: 'slab-t', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, lab)
      tx.textContent = String(ranked.indexOf(x) + 1)
      segs.push({ x: x, a0: a0, a1: a1, g: g, lab: lab })
    })
    // rest with rank 1 centred under the pointer
    rot = -((segs[0].a0 + segs[0].a1) / 2)
    underIdx = -1
    drawRot()
    if (!RM) { ring.classList.remove('deal'); void ring.getBoundingClientRect(); ring.classList.add('deal') }
  }
  function segAt(r) {
    var ang = (((-r) % 360) + 360) % 360
    for (var k = 0; k < segs.length; k++) if (ang >= segs[k].a0 && ang < segs[k].a1) return k
    return segs.length - 1
  }
  function drawRot() {
    G.spinner.setAttribute('transform', 'rotate(' + rot.toFixed(2) + ' ' + C + ' ' + C + ')')
    segs.forEach(function (s) {
      var am = (s.a0 + s.a1) / 2 + rot, p = pol(280, am), off = ((am % 360) + 540) % 360 - 180
      s.lab.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')')
      s.lab.style.opacity = Math.abs(off) < 11 ? '0' : '' // the pointer sits there
    })
    var k = segAt(rot)
    if (k !== underIdx) { underIdx = k; showUnder(k) }
  }
  function showUnder(k) {
    var s = segs[k]; if (!s) return
    var h = s.x.h
    G.photoA.setAttribute('href', PHOTO + h.photo)
    segs.forEach(function (o, j) { o.g.classList.toggle('on', j === k); o.lab.classList.toggle('on', j === k) })
    $('pcName').textContent = h.name
    var anyAct = Object.keys(active()).some(function (key) { return active()[key] })
    $('pcMeta').innerHTML = '<span class="tri t-' + h.diff + '" aria-hidden="true"></span>' + DIFF[h.diff] + ' &middot; ' + esc(shortPark(h.park)) +
      ' &middot; ' + (anyAct ? Math.round(s.x.r.match) + '% match' : 'no limits set') + ' in Q' + S.q
    locHighlight(s.x.i)
    if (spinning) {
      var t = tileEls[s.x.i]
      t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash')
    }
    ring.setAttribute('aria-label', 'The wheel. ' + segs.length + ' hikes. Under the pointer: ' + h.name + '. Press Space or Enter to spin.')
  }

  /* ---------- the spin: a long ease-out; the centre photo flips through the hikes; it lands ---------- */
  function spin() {
    if (spinning || !segs.length || S.mode !== 'pick') return
    openLimits(false)
    var t = Math.random() * 360 // a uniform angle lands on a slice in proportion to its size, i.e. weighted by match %
    var k = 0
    for (var j = 0; j < segs.length; j++) if (t >= segs[j].a0 && t < segs[j].a1) k = j
    var s = segs[k], pad = Math.min(3, (s.a1 - s.a0) / 4)
    t = Math.max(s.a0 + pad, Math.min(s.a1 - pad, t))
    var delta = ((((-t - rot) % 360) + 360) % 360)
    var end = rot + (RM ? 0 : 360 * 5) + delta
    live('Spinning.')
    if (RM) { rot = end; drawRot(); finish(k); return }
    spinning = true
    document.body.classList.add('spinning')
    var from = rot, dur = 5600, t0 = performance.now()
    function step(now) {
      var x = Math.min(1, (now - t0) / dur)
      var e = 1 - Math.pow(1 - x, 4.2)
      rot = from + (end - from) * e
      drawRot()
      if (x < 1) requestAnimationFrame(step)
      else { spinning = false; document.body.classList.remove('spinning'); finish(k) }
    }
    requestAnimationFrame(step)
  }
  function finish(k) {
    var s = segs[k]
    s.g.classList.add('won')
    tileEls[s.x.i].classList.add('won')
    live('The wheel landed on ' + s.x.h.name + '.')
    setTimeout(function () { s.g.classList.remove('won'); land(s.x.i, false) }, RM ? 0 : 750)
  }
  $('spin').addEventListener('click', spin)
  ring.addEventListener('keydown', function (e) {
    if (S.mode === 'pick') {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); spin() }
      return
    }
    yearKeys(e)
  })
  ring.addEventListener('click', function () { if (S.mode === 'pick' && !dragMoved) spin() })

  /* ---------- LAND + ZOOM: the landing tile grows to full bleed, the ring becomes the year dial ---------- */
  var bleed = $('bleed'), year = $('year'), ringBox = $('ringBox')
  function rectInset(r) {
    var W = innerWidth, H = innerHeight
    return 'inset(' + Math.max(0, r.top) + 'px ' + Math.max(0, W - r.right) + 'px ' + Math.max(0, H - r.bottom) + 'px ' + Math.max(0, r.left) + 'px round 12px)'
  }
  function moveRing(into) {
    // FLIP the ring from where it is to its new home
    var a = ringBox.getBoundingClientRect()
    into.insertBefore(ringBox, into.firstChild)
    if (RM) return
    var b = ringBox.getBoundingClientRect()
    if (!b.width) return
    var s = a.width / b.width
    ringBox.style.transition = 'none'
    ringBox.style.transformOrigin = '0 0'
    ringBox.style.transform = 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + s + ')'
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      ringBox.style.transition = 'transform 900ms var(--ease)'
      ringBox.style.transform = ''
    }) })
  }
  function land(i, direct) {
    var h = HIKES[i]
    S.landed = i
    S.mode = 'year'
    S.month = (S.q - 1) * 3 + 1
    var tile = tileEls[i]
    tileEls.forEach(function (t) { t.classList.remove('won', 'flash') })
    $('bleedImg').src = PHOTO + h.photo
    $('bleedImg').alt = ''
    var tr = tile.getBoundingClientRect()
    bleed.style.transition = 'none'
    if (!RM && tr.width && tr.bottom > 0 && tr.top < innerHeight) {
      bleed.style.clipPath = rectInset(tr)
      bleed.classList.add('on'); bleed.classList.remove('full')
      void bleed.offsetWidth
      bleed.style.transition = ''
      bleed.style.clipPath = 'inset(0px 0px 0px 0px round 0px)'
      bleed.classList.add('full')
    } else {
      bleed.style.clipPath = 'inset(0px 0px 0px 0px round 0px)'
      bleed.classList.add('on', 'full', 'fade')
      void bleed.offsetWidth
      bleed.style.transition = ''
    }
    document.body.dataset.mode = 'year'
    year.hidden = false
    $('wall').inert = true
    $('yKicker').textContent = direct ? 'You picked' : 'The wheel landed on'
    moveRing($('yDial'))
    $('yRight').appendChild($('locator'))
    ring.setAttribute('role', 'slider')
    ring.setAttribute('aria-valuemin', '1'); ring.setAttribute('aria-valuemax', '12')
    ring.setAttribute('aria-label', 'Month of the year for ' + h.name)
    ring.setAttribute('aria-describedby', 'ringHelp')
    $('ringHelp').textContent = 'Arrow keys move one month, Page Up and Page Down one quarter, Home and End go to January and December.'
    G.photoA.setAttribute('href', PHOTO + h.photo)
    renderHike(h)
    shown = null
    tweenTo(target(h), true)
    render()
    drawProfile(h)
    locHighlight(i)
    var u = new URL(location.href); u.searchParams.set('pick', h.id); u.searchParams.delete('path')
    history.pushState({ pick: h.id }, '', u)
    setTimeout(function () { ring.focus({ preventScroll: true }) }, RM ? 0 : 950)
  }

  function back(then) {
    if (S.mode !== 'year') { if (then) then(); return }
    var i = S.landed
    S.mode = 'pick'
    document.body.dataset.mode = 'pick'
    $('wall').inert = false
    moveRing($('ringCell'))
    $('wall').appendChild($('locator'))
    ring.setAttribute('role', 'button')
    ;['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].forEach(function (a) { ring.removeAttribute(a) })
    $('ringHelp').textContent = 'Press Space or Enter to spin the wheel.'
    rank(); renderWall(false); buildSegments()
    var tile = tileEls[i], tr = tile.getBoundingClientRect()
    if (!RM && tr.width) { bleed.classList.remove('full'); bleed.style.clipPath = rectInset(tr) } else bleed.classList.remove('full')
    setTimeout(function () { bleed.classList.remove('on', 'fade'); year.hidden = true; if (then) then(); else (tileEls[i].querySelector('button')).focus({ preventScroll: true }) }, RM ? 0 : 820)
    var u = new URL(location.href); u.searchParams.delete('pick')
    history.replaceState({}, '', u)
  }
  $('backAll').addEventListener('click', function () { back() })
  $('again').addEventListener('click', function () { back(function () { $('spin').focus({ preventScroll: true }); spin() }) })
  addEventListener('popstate', function () { if (S.mode === 'year' && !new URLSearchParams(location.search).get('pick')) back() })
  $('openHike').addEventListener('click', function (e) {
    e.preventDefault()
    var h = HIKES[S.landed]
    location.href = '../../#/hike/' + h.id + '?q=' + qOf(S.month) + (S.city ? '&from=' + S.city : '') + '&go=1'
  })

  /* ---------- YEAR MODE: B's "turn the year on one hike" dial ---------- */
  var qOf = function (m) { return Math.floor(m / 3) + 1 }
  var shown = null, tweenId = 0
  function target(h) { return h.m.map(function (m) { return { p25: m[0], p50: m[1], p75: m[2], crowd: m[3] } }) }
  function tweenTo(next, grow) {
    if (RM) { shown = next; drawData(); return }
    var from = shown || next.map(function (b) { return { p25: b.p25 == null ? null : T0, p50: b.p50 == null ? null : T0, p75: b.p75 == null ? null : T0, crowd: 0 } })
    var id = ++tweenId, t0 = performance.now(), dur = grow ? 1100 : 520, delay = grow ? 380 : 0
    function step(now) {
      if (id !== tweenId) return
      var k = Math.max(0, Math.min(1, (now - t0 - delay) / dur)), e = 1 - Math.pow(1 - k, 3)
      shown = from.map(function (a, i) {
        var b = next[i], o = {}
        for (var key in b) o[key] = a[key] == null || b[key] == null ? b[key] : a[key] + (b[key] - a[key]) * e
        return o
      })
      drawData()
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  function drawData() {
    var h = HIKES[S.landed]; if (!h || !shown) return
    for (var i = 0; i < 12; i++) {
      var s = shown[i], a0 = i * 30 + 3.5, a1 = (i + 1) * 30 - 3.5
      if (s.p25 == null) { Y.wedge[i].setAttribute('d', ''); Y.mid[i].setAttribute('d', '') } else {
        Y.wedge[i].setAttribute('d', sector(rT(s.p25), Math.max(rT(s.p75), rT(s.p25) + 2), a0, a1))
        var rm = rT(s.p50)
        Y.mid[i].setAttribute('d', sector(rm - 1.5, rm + 1.5, a0 - 1.5, a1 + 1.5))
      }
      Y.crowd[i].style.fillOpacity = (0.1 + 0.85 * s.crowd).toFixed(3)
      Y.closed[i].style.display = h.m[i][11] ? '' : 'none'
    }
  }
  function drawBand() {
    var a = active()
    if (!a.temp) { Y.band.setAttribute('d', ''); Y.bandHi.textContent = ''; Y.bandLo.textContent = ''; return }
    Y.band.setAttribute('d', sector(rT(S.tLo), rT(S.tHi), 0, 359.99))
    var bh = pol(rT(S.tHi), 0), bl = pol(rT(S.tLo), 0)
    Y.bandHi.setAttribute('x', bh[0]); Y.bandHi.setAttribute('y', bh[1]); Y.bandHi.textContent = S.tHi + '°'
    Y.bandLo.setAttribute('x', bl[0]); Y.bandLo.setAttribute('y', bl[1]); Y.bandLo.textContent = S.tLo + '°'
  }

  function renderHike(h) {
    $('yName').textContent = h.name
    $('yMeta').innerHTML = '<span class="diff"><i class="tri t-' + h.diff + '" aria-hidden="true"></i>' + DIFF[h.diff] + '</span>' +
      '<span>' + esc(h.park) + ', ' + h.state + '</span><span class="num-s">' + h.len + ' mi ' + h.lt + '</span><span class="num-s">' + h.gain.toLocaleString('en-US') + ' ft gain</span>'
    $('yCredit').innerHTML = 'Photo: <a href="' + h.page + '">' + esc(h.author) + '</a>, <a href="' + h.licUrl + '">' + esc(h.lic) + '</a>, Wikimedia Commons. ' +
      'Highs from station ' + esc(h.station || 'n/a') + (h.stationKm != null ? ' (' + h.stationKm + ' km)' : '') + '; smoky days for ' + esc(h.county || 'n/a') + '; crowds are park level. Typical values, past years ' + D.years + '.'
  }

  var knobAngle = null, lastVals = {}
  function setMonth(m) { S.month = ((m % 12) + 12) % 12; render() }
  function render() {
    var h = HIKES[S.landed]; if (!h) return
    var i = S.month, m = mo(h, i), q = qOf(i)
    if (q !== S.q) { S.q = q; syncQuarter(); writeUrl() } // one control, one effect: the dial is time, so it carries the quarter
    var want = i * 30 + 15
    if (knobAngle == null) knobAngle = want
    else { var d = ((want - knobAngle) % 360 + 540) % 360 - 180; knobAngle += d }
    Y.knob.style.transform = 'rotate(' + knobAngle + 'deg)'
    Y.wedge.forEach(function (w, k) { w.classList.toggle('on', k === i); w.classList.toggle('inq', qOf(k) === q) })
    Y.label.forEach(function (t, k) { t.classList.toggle('on', k === i) })
    Y.qarc.forEach(function (a, k) { a.classList.toggle('on', k + 1 === q) })
    drawBand()
    var hm = function (s) { var p = s.split(':'); return +p[0] + p[1] / 60 }
    var ang = function (hr) { return ((hr - 12) / 24) * 360 }
    var rise = hm(m.rise), set = hm(m.set)
    Y.day.setAttribute('d', arc(104, ang(rise), ang(set)))
    var sp = pol(104, ang((rise + set) / 2)); Y.sun.setAttribute('cx', sp[0]); Y.sun.setAttribute('cy', sp[1])

    var anyAct = Object.keys(active()).some(function (k) { return active()[k] })
    var scores = [1, 2, 3, 4].map(function (n) { return match(h, n) })
    var costs = [1, 2, 3, 4].map(function (n) { return trip(h, n, S.city) })
    Y.qtext.forEach(function (t, k) {
      t.textContent = ''
      var a = el('tspan', { class: 'qn' }, t); a.textContent = 'Q' + (k + 1) + ' ' + QNAME[k]
      if (anyAct) { var b = el('tspan', { class: 'qp', dx: 6 }, t); b.textContent = Math.round(scores[k].match) + '%' }
      t.classList.toggle('on', k + 1 === q)
    })

    // the readout around the dial: typical, past years
    $('roHead').innerHTML = 'Typical ' + MONTH[i] + ' &middot; Q' + q + ' ' + QSPAN[q - 1] + ' &middot; past years'
    var c = costs[q - 1]
    var rows = [
      ['temp', 'Typical high', m.p50 == null ? null : m.p50, function (v) { return Math.round(v) + '°F' }, m.p50 == null ? 'No station within 50 km' : 'middle half ' + Math.round(m.p25) + '–' + Math.round(m.p75) + '°F'],
      ['crowd', 'Crowds', m.crowd * 100, function (v) { return crowdBand(v / 100) }, Math.round(m.crowd * 100) + '% of the park’s busiest month', true],
      ['daylight', 'Daylight', m.day, function (v) { return r1(v).toFixed(1) + ' h' }, 'sunrise ' + m.rise + ', sunset ' + m.set],
      ['smoke', 'Smoky days', m.smoky, function (v) { return days(v) }, 'AQI over 100 from PM2.5'],
      ['drop', 'Wet days', m.wet, function (v) { return days(v) }, '0.1 in of rain or more'],
      ['wallet', 'Typical Q' + q + ' trip', c ? c.total : null, function (v) { return usd(v) },
        c ? '1 traveller, 2 nights, ' + (c.mode === 'fly' ? 'flying' : 'driving') + ' from ' + cityName(S.city) + ', 15% buffer. Not a price quote.' :
          !S.city ? 'Pick a home city to see a typical trip cost' : 'Typical cost for this hike is not in yet']
    ]
    var dl = $('readout')
    if (!dl.children.length) {
      dl.innerHTML = rows.map(function (r, k) {
        return '<div class="ro" data-k="' + k + '"><dt>' + icon(r[0]) + '<span class="ro-l"></span></dt><dd><span class="num-l ro-v"></span>' + (r[5] ? '<span class="meter" aria-hidden="true"><i></i></span>' : '') + '<span class="ro-s fine"></span></dd></div>'
      }).join('')
    }
    rows.forEach(function (r, k) {
      var row = dl.children[k]
      row.querySelector('.ro-l').textContent = r[1]
      row.querySelector('.ro-s').textContent = r[4]
      var v = row.querySelector('.ro-v')
      if (r[2] == null) { v.textContent = 'n/a'; v.classList.add('na'); lastVals[k] = null }
      else { v.classList.remove('na'); count(v, k, r[2], r[3]) }
      if (r[5]) row.querySelector('.meter i').style.width = Math.round(m.crowd * 100) + '%'
    })

    // hazards: amber, always an icon and words
    var chips = []
    if (m.closed) chips.push('<span class="chip note">' + icon('lock') + 'Typically closed in ' + MONTH[i] + ' (past years)</span>')
    if (m.heat >= 0.5) chips.push('<span class="chip hz">' + icon('hazard') + 'Heat: ' + r1(m.heat) + ' typical days at 100°F or more</span>')
    if (m.snow >= 0.5) chips.push('<span class="chip hz">' + icon('snow') + 'Snow: ' + r1(m.snow) + ' typical snowy days</span>')
    if (m.smoky >= 0.5) chips.push('<span class="chip hz">' + icon('smoke') + 'Smoke: ' + r1(m.smoky) + ' typical smoky days</span>')
    $('chips').innerHTML = chips.join('')

    // the verdict, in the app's headline form (never "100%" as a headline)
    var r = scores[q - 1], pct = Math.round(r.match), bits = []
    if (r.v.temp != null) bits.push('typical high ' + Math.round(r.v.temp) + '°F')
    if (r.v.smoky != null) bits.push(Math.round(r.v.smoky) === 0 ? 'no smoky days' : Math.round(r.v.smoky) + ' smoky ' + (Math.round(r.v.smoky) === 1 ? 'day' : 'days'))
    if (c) bits.push('about ' + usd(c.total) + ' from ' + cityName(S.city))
    var head = !anyAct ? 'No limits set for Q' + q : pct >= 100 ? 'Q' + q + ' fits every limit' : 'Q' + q + ' fits ' + pct + '%'
    $('yVerdict').innerHTML = '<strong>' + head + '</strong>: ' + bits.join(', ') + '.'
    var best = 0
    scores.forEach(function (s, k) {
      var bs = Math.round(scores[best].match), ss = Math.round(s.match)
      if (ss > bs || (ss === bs && costs[k] && costs[best] && costs[k].total < costs[best].total)) best = k
    })
    var worst = r.f.filter(function (x) { return x.score != null && x.score < 1 }).sort(function (a, b) { return a.score - b.score })
    var why = []
    if (!anyAct) why.push('Set limits in the bar above and the dial scores each quarter.')
    else {
      if (worst.length) why.push('Held back by ' + worst.slice(0, 2).map(function (x) { return x.label }).join(' and ') + '.')
      why.push(best + 1 !== q ? 'Best for you: Q' + (best + 1) + ' (' + Math.round(scores[best].match) + '%).' : 'This is your best quarter.')
    }
    if (r.v.closed) why.push('Part of this quarter is typically closed.')
    if (r.skipped.length) why.push('Left out, no data: ' + r.skipped.map(function (x) { return x.label }).join(', ') + '.')
    $('yWhy').textContent = why.join(' ')

    ring.setAttribute('aria-valuenow', String(i + 1))
    ring.setAttribute('aria-valuetext', MONTH[i] + ', Q' + q + ' ' + QNAME[q - 1] + '. Typical high ' + (m.p50 == null ? 'unknown' : Math.round(m.p50) + ' degrees') + ', crowds ' + crowdBand(m.crowd).toLowerCase() + ', ' + days(m.smoky).replace('None', 'no') + ' smoky days, ' + days(m.wet).replace('None', 'no') + ' wet days, ' + r1(m.day) + ' hours of daylight' + (m.closed ? ', typically closed' : '') + '. ' + head + '.')
    profileMonth(h, m)
  }
  // numbers count to their new value (instant with reduced motion)
  var counters = {}
  function count(node, k, to, fmt) {
    var from = lastVals[k] == null ? to : lastVals[k]
    lastVals[k] = to
    if (RM || from === to) { node.textContent = fmt(to); return }
    var id = (counters[k] = (counters[k] || 0) + 1), t0 = performance.now()
    ;(function step(now) {
      if (counters[k] !== id) return
      var x = Math.min(1, (now - t0) / 380), e = 1 - Math.pow(1 - x, 3)
      node.textContent = fmt(from + (to - from) * e)
      if (x < 1) requestAnimationFrame(step)
    })(t0)
    node.parentNode.parentNode.classList.remove('tick'); void node.offsetWidth; node.parentNode.parentNode.classList.add('tick')
  }

  function yearKeys(e) {
    var k = e.key, m = S.month
    if (k === 'ArrowRight' || k === 'ArrowUp') m++
    else if (k === 'ArrowLeft' || k === 'ArrowDown') m--
    else if (k === 'PageUp') m += 3
    else if (k === 'PageDown') m -= 3
    else if (k === 'Home') m = 0
    else if (k === 'End') m = 11
    else return
    e.preventDefault(); $('yHint').classList.add('quiet'); setMonth(m)
  }
  // drag the dial through the year
  var dragging = false, dragMoved = false
  function monthFromEvent(e) {
    var b = ring.getBoundingClientRect(), s = b.width / 740
    var x = (e.clientX - b.left) / s - 70 - C, y = (e.clientY - b.top) / s - 70 - C
    return Math.floor(((((Math.atan2(x, -y) * 180) / Math.PI) + 360) % 360) / 30)
  }
  ring.addEventListener('pointerdown', function (e) {
    dragMoved = false
    if (S.mode !== 'year') return
    dragging = true; ring.setPointerCapture(e.pointerId); ring.classList.add('dragging')
    $('yHint').classList.add('quiet')
    setMonth(monthFromEvent(e)); e.preventDefault()
  })
  ring.addEventListener('pointermove', function (e) { if (dragging) { dragMoved = true; var m = monthFromEvent(e); if (m !== S.month) setMonth(m) } })
  var endDrag = function () { dragging = false; ring.classList.remove('dragging') }
  ring.addEventListener('pointerup', endDrag); ring.addEventListener('pointercancel', endDrag)

  /* ---------- the mini elevation line (page 1's trail motif), the chosen month's daylight under it ---------- */
  function drawProfile(h) {
    var P = h.prof, dMax = P[P.length - 1][0], eMin = Infinity, eMax = -Infinity
    P.forEach(function (p) { eMin = Math.min(eMin, p[1]); eMax = Math.max(eMax, p[1]) })
    if (eMax - eMin < 60) { eMax = eMin + 60 }
    var sx = function (d) { return 10 + d / dMax * 980 }, sy = function (e) { return 104 - (e - eMin) / (eMax - eMin) * 88 }
    var d = P.map(function (p, k) { return (k ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1) }).join('')
    $('profSvg').innerHTML = '<path class="p-area" d="' + d + 'L990 120L10 120Z"/><path class="p-ink" pathLength="1" d="' + d + '"/>' +
      '<circle class="p-dot" cx="' + sx(P[0][0]) + '" cy="' + sy(P[0][1]) + '" r="5"/>'
    var top = P.reduce(function (a, p) { return p[1] > a[1] ? p : a }, P[0])
    $('profCap').innerHTML = '<b>Along the trail</b> <span class="num-s">' + P[0][1].toLocaleString('en-US') + ' ft</span> at the start, highest <span class="num-s">' + top[1].toLocaleString('en-US') +
      ' ft</span> at mile <span class="num-s">' + top[0].toFixed(1) + '</span> of <span class="num-s">' + dMax.toFixed(1) + '</span>. Route from OpenStreetMap, elevation from USGS terrain.'
    var ink = $('profSvg').querySelector('.p-ink')
    if (!RM) { ink.classList.remove('draw'); void ink.getBoundingClientRect(); ink.classList.add('draw') }
  }
  function profileMonth(h, m) { $('yProf').style.setProperty('--day', Math.max(0, Math.min(1, (m.day - 8) / 8)).toFixed(3)) }

  /* ---------- the locator map ---------- */
  var MP = D.map
  var pj = function (lon, lat) { return [(lon - MP.lon0) / (MP.lon1 - MP.lon0) * MP.w, (MP.lat1 - lat) / (MP.lat1 - MP.lat0) * MP.h] }
  var locDots = []
  ;(function buildLoc() {
    var s = $('locSvg')
    el('path', { d: D.us, class: 'us' }, s)
    HIKES.forEach(function (h, i) {
      var p = pj(h.lon, h.lat)
      var g = el('g', { class: 'ld t-' + h.diff, transform: 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')' }, s)
      el('circle', { r: 9, class: 'ld-ring' }, g)
      el('path', { d: 'M0 -4.5L4.2 3.5L-4.2 3.5Z', class: 'ld-tri' }, g)
      locDots[i] = g
    })
  })()
  function locHighlight(i) {
    locDots.forEach(function (g, k) { g.classList.toggle('on', k === i) })
    if (i != null) $('locCap').textContent = HIKES[i].name + ', ' + HIKES[i].state
  }
  function locFits() { ranked.forEach(function (x) { locDots[x.i].classList.toggle('out', !x.fits) }) }
  function hoverHike(i) {
    if (S.mode !== 'pick' || spinning) return
    segs.forEach(function (s) { s.g.classList.toggle('hover', i != null && s.x.i === i) })
    tileEls.forEach(function (t, k) { t.classList.toggle('hl', k === i) })
    if (i != null) locHighlight(i); else if (segs[underIdx]) locHighlight(segs[underIdx].x.i)
  }

  /* ---------- the empty state: never a dead end ---------- */
  function emptyState() {
    // the one change that brings the most hikes back
    var tries = [
      ['crowd', 'Allowing any crowds', function (L) { L.crowd = null }],
      ['temp', 'Allowing any typical high', function (L) { L.tLo = ANY.tLo; L.tHi = ANY.tHi }],
      ['smoky', 'Allowing any smoky days', function (L) { L.smoke = ANY.smoke }],
      ['wet', 'Allowing any wet days', function (L) { L.rain = ANY.rain }],
      ['travel', 'Allowing any travel time', function (L) { L.travel = ANY.travel }],
      ['diff', 'Allowing every difficulty', function (L) { L.diff = { easy: true, moderate: true, hard: true } }]
    ]
    var best = null
    tries.forEach(function (t) {
      var L = { tLo: S.tLo, tHi: S.tHi, crowd: S.crowd, smoke: S.smoke, rain: S.rain, travel: S.travel, diff: Object.assign({}, S.diff) }
      t[2](L)
      L.act = { temp: L.tLo > ANY.tLo || L.tHi < ANY.tHi, crowd: L.crowd != null, smoky: L.smoke < ANY.smoke, wet: L.rain < ANY.rain, travel: !!S.city && L.travel < ANY.travel }
      var n = HIKES.filter(function (h) { return L.diff[h.diff] && !match(h, S.q, L).zero }).length
      if (n && (!best || n > best.n)) best = { n: n, t: t }
    })
    if (best) {
      $('emptyWhy').textContent = best.t[1] + ' adds ' + best.n + (best.n === 1 ? ' hike.' : ' hikes.') + ' The nearest misses stay on the wall, greyed.'
      $('emptyFix').textContent = best.t[1].replace('Allowing', 'Allow')
      $('emptyFix').onclick = function () { best.t[2](S); changed(); $('spin').focus() }
    }
  }

  /* ---------- the URL: the same keys as Explore ---------- */
  function writeUrl() {
    var u = new URL(location.href), p = u.searchParams
    p.set('from', S.city || 'skip'); p.set('q', S.q)
    var a = active()
    a.temp ? p.set('temp', S.tLo + '-' + S.tHi) : p.delete('temp')
    a.crowd ? p.set('crowd', S.crowd) : p.delete('crowd')
    a.smoky ? p.set('smoke', S.smoke) : p.delete('smoke')
    a.wet ? p.set('rain', S.rain) : p.delete('rain')
    a.travel ? p.set('travel', S.travel) : p.delete('travel')
    var df = ['easy', 'moderate', 'hard'].filter(function (d) { return S.diff[d] })
    df.length < 3 ? p.set('diff', df.join(',')) : p.delete('diff')
    history.replaceState(history.state, '', u)
  }

  /* ---------- everything that follows a filter change ---------- */
  var first = true
  function changed() {
    syncLimits(); syncQuarter()
    rank()
    renderWall(!first)
    locFits()
    if (S.mode === 'pick') buildSegments()
    else render()
    writeUrl()
    first = false
  }

  /* ---------- ?path=guide: three short steps, the wall blurred behind ---------- */
  var gStep = 1
  function guideShow(n) {
    gStep = n
    document.querySelectorAll('.g-step').forEach(function (s) { s.hidden = +s.dataset.step !== n })
    document.querySelectorAll('.g-dots li').forEach(function (d, k) { d.classList.toggle('on', k < n) })
    $('gStepN').textContent = n
    $('gBack').hidden = n === 1
    $('gNext').textContent = n === 3 ? 'Show my wheel' : 'Next'
    $('gSkip').textContent = n === 3 ? 'Skip, keep every limit open' : 'Skip this step'
    var f = document.querySelector('.g-step[data-step="' + n + '"] select, .g-step[data-step="' + n + '"] input')
    if (f) f.focus({ preventScroll: true })
  }
  function guideDone(apply) {
    if (apply) {
      var lo = +$('gLo').value, hi = +$('gHi').value
      if (lo < hi) { S.tLo = Math.max(ANY.tLo, lo); S.tHi = Math.min(ANY.tHi, hi) }
      S.crowd = $('gCrowd').value === '' ? null : +$('gCrowd').value
      S.smoke = Math.min(ANY.smoke, Math.max(0, +$('gSmoke').value))
    }
    $('guide').hidden = true
    document.body.classList.remove('guiding')
    $('wall').inert = false; $('bar').inert = false
    changed()
    $('spin').focus({ preventScroll: true })
  }
  $('gNext').addEventListener('click', function () { if (gStep < 3) guideShow(gStep + 1); else guideDone(true) })
  $('gBack').addEventListener('click', function () { guideShow(Math.max(1, gStep - 1)) })
  $('gSkip').addEventListener('click', function () {
    if (gStep === 1) { S.city = ''; $('city').value = ''; $('gCity').value = '' }
    if (gStep < 3) guideShow(gStep + 1); else guideDone(false)
  })
  $('gCity').addEventListener('change', function () { S.city = $('gCity').value; $('city').value = S.city; changed() })
  $('gQuarters').addEventListener('change', function (e) { S.q = +e.target.value; changed() })

  /* ---------- small things ---------- */
  var noteT
  function note(msg) { var n = $('note'); n.textContent = msg; n.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(function () { n.classList.remove('show') }, 6000) }
  function live(msg) { $('live').textContent = msg }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return
    if (!lim.hidden) { openLimits(false, true); return }
    if (S.mode === 'year') back()
  })
  addEventListener('hashchange', function () { if (location.hash === '#hike-page' && S.landed != null) $('openHike').click() })

  /* ---------- go ---------- */
  $('ringHelp').textContent = 'Press Space or Enter to spin the wheel.'
  changed()
  var pick = qs.get('pick')
  if (pick && HIKES.some(function (h) { return h.id === pick })) {
    var pi = HIKES.findIndex(function (h) { return h.id === pick })
    if (qs.get('m')) S.month = +qs.get('m') - 1
    setTimeout(function () { land(pi, true); if (qs.get('m')) setMonth(+qs.get('m') - 1) }, 50)
  } else if (PATH === 'guide') {
    $('guide').hidden = false
    document.body.classList.add('guiding')
    $('wall').inert = true; $('bar').inert = true
    $('gCity').value = S.city
    syncQuarter()
    guideShow(1)
  } else if (PATH === 'filters') {
    openLimits(true, true)
  } else if (PATH === 'spin') {
    setTimeout(spin, RM ? 0 : 700)
  }
})()
