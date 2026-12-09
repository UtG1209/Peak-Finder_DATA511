/* Juni 2D: the manga-style guide (original character: teal vest, cream tee, olive shorts, sun hat, two braids,
   red bandana, green daypack). One classic script, safe to load twice, deferred or injected late:
     window.Juni2D    the art: create({pose, face}) -> element, setPose(el, pose, face), POSES, FACES
     window.JuniGuide the guide: stand, moveTo, point, say, idleNudge, hide, teleport, canTeleport, mute, isMuted, refresh
       stand({anchor, pose, face, say, enter, side, bubble, once})  side adds 'near-left|near-right|near-below' (stay beside the anchor on a phone too,
                                 instead of the bottom-left dock); bubble 'right' puts the bubble beside her head (falls back to above), 'above-left' above and extending left;
                                 anchor may also be a virtual {isConnected:true, getBoundingClientRect()} object
       point(anchor, {say})      turns her pose towards the anchor, and first walks over (like moveTo) when she is not already beside it
       idleNudge(id, opts)       returns a cancel FUNCTION (call it to stop), not an object
   It loads guide-core.js and lines.json from its own folder. Colours are the --juni-* tokens (tokens.css).
   Layer: position fixed, pointer-events none, z-index var(--z-juni); only the Mute button takes clicks.
   Never reference the 3D walk folder in this file (scripts/check-budget.mjs fails on it). */
(function () {
  'use strict'
  var w = window, d = document
  if (w.JuniGuide && w.JuniGuide.version) { // second copy: just say ready again
    w.JuniGuide.ready.then(function () { w.dispatchEvent(new Event('juni:ready')) })
    return
  }
  var script = d.currentScript || d.querySelector('script[src*="juni2d.js"]')
  var BASE = script && script.src ? script.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '') : 'juni/'

  /* ------------------------------------------------------------------ art ------------------------------------------------------------------ */
  var POSES = ['fall', 'land', 'idle', 'point-l', 'point-r', 'point-up', 'hands-up', 'wave', 'walk', 'think', 'cheer', 'teleport',
    'map', 'map-point', 'map-point-l', 'compass', 'whistle', 'summit']
  // faces work with any pose (setPose(el, pose, face)); a pose listed here picks its own face unless one is given
  var FACES = ['happy', 'wink', 'surprised', 'proud', 'sleepy', 'worried', 'determined', 'cheeky']
  var POSE_FACE = { summit: 'proud' }
  var VB_W = 160, VB_H = 220, uid = 0

  // left-side parts are written once and mirrored round x = 80 for the right side (s = -1)
  function side(s, fn) { return fn(function (x) { return +(80 + s * (x - 80)).toFixed(2) }) }

  function braid(s) {
    return side(s, function (X) {
      var n = s > 0 ? 'l' : 'r'
      return '<g class="j-braid j-braid-' + n + '" data-part="braid-' + n + '" style="transform-origin:' + X(49) + 'px 92px">' +
        '<path class="f-hair ink" d="M' + X(52) + ' 92 Q' + X(40) + ' 96 ' + X(42) + ' 108 Q' + X(50) + ' 112 ' + X(53) + ' 100 Z"/>' +
        '<path class="f-hair ink" d="M' + X(48) + ' 104 Q' + X(36) + ' 108 ' + X(39) + ' 120 Q' + X(48) + ' 124 ' + X(50) + ' 112 Z"/>' +
        '<path class="f-hair ink" d="M' + X(46) + ' 116 Q' + X(35) + ' 120 ' + X(38) + ' 131 Q' + X(46) + ' 134 ' + X(48) + ' 124 Z"/>' +
        '<rect class="f-band ink-thin" x="' + Math.min(X(36.5), X(46.5)) + '" y="130" width="10" height="5" rx="2"/>' +
        '<path class="f-hair ink-thin" d="M' + X(38) + ' 135 Q' + X(34) + ' 143 ' + X(37) + ' 147 Q' + X(41) + ' 142 ' + X(42) + ' 145 Q' + X(45) + ' 141 ' + X(45) + ' 135 Z"/>' +
        '<path class="shine" d="M' + X(44) + ' 99 q' + (s * -2) + ' 3 0 6 M' + X(41) + ' 111 q' + (s * -2) + ' 3 0 6"/>' +
        '</g>'
    })
  }

  function leg(s) {
    return side(s, function (X) {
      var n = s > 0 ? 'l' : 'r'
      return '<g class="j-leg j-leg-' + n + '" data-part="leg-' + n + '" style="transform-origin:' + X(72) + 'px 174px">' +
        '<path class="f-skin ink" d="M' + X(66.5) + ' 172 H' + X(77) + ' V197 H' + X(66.5) + ' Z"/>' +
        '<path class="f-sock ink-thin" d="M' + X(65.5) + ' 193 H' + X(78) + ' V200 H' + X(65.5) + ' Z"/>' +
        '<path class="f-boot ink" d="M' + X(65) + ' 198.5 H' + X(78.5) + ' V207 Q' + X(78.5) + ' 213 ' + X(72.5) + ' 213 H' + X(59) + ' Q' + X(55) + ' 213 ' + X(56) + ' 208.5 Q' + X(57.5) + ' 201 ' + X(65) + ' 198.5 Z"/>' +
        '<path class="ink-thin" d="M' + X(57) + ' 210.2 H' + X(78) + ' M' + X(68) + ' 201.5 l' + (s * 3) + ' 0"/>' +
        '</g>'
    })
  }

  function arm(s) {
    return side(s, function (X) {
      var n = s > 0 ? 'l' : 'r', sx = X(56)
      return '<g class="j-arm j-arm-' + n + '" data-part="arm-' + n + '" style="transform-origin:' + sx + 'px 123px">' +
        '<path class="f-skin ink" d="M' + X(51.5) + ' 128 H' + X(60.5) + ' V149 H' + X(51.5) + ' Z"/>' +
        '<g class="j-fore" style="transform-origin:' + sx + 'px 146px">' +
        '<path class="f-skin ink" d="M' + X(51.4) + ' 146 Q' + X(51.4) + ' 143 ' + X(56) + ' 143 Q' + X(60.6) + ' 143 ' + X(60.6) + ' 146 V159 H' + X(51.4) + ' Z"/>' +
        '<g class="j-hand">' +
        '<path class="j-finger f-skin ink-thin" d="M' + X(54) + ' 163 H' + X(58) + ' V174 Q' + X(58) + ' 176.5 ' + X(56) + ' 176.5 Q' + X(54) + ' 176.5 ' + X(54) + ' 174 Z"/>' +
        '<circle class="f-skin ink" cx="' + sx + '" cy="162.5" r="6.2"/>' +
        '<path class="ink-thin j-knuckle" d="M' + X(53) + ' 160 q3 -1.5 6 0"/>' +
        '</g></g>' +
        '<path class="f-tee ink" d="M' + X(48.5) + ' 133.5 Q' + X(47.5) + ' 122 ' + X(57) + ' 118.5 Q' + X(63) + ' 119 ' + X(64) + ' 124 L' + X(62.5) + ' 134 Q' + X(55.5) + ' 136.5 ' + X(48.5) + ' 133.5 Z"/>' +
        '</g>'
    })
  }

  function eyes(s) {
    return side(s, function (X) {
      var c = X(66)
      return '<g class="j-eye j-eye-' + (s > 0 ? 'l' : 'r') + '">' +
        '<ellipse class="f-eye" cx="' + c + '" cy="88" rx="6.9" ry="9.2"/>' +
        '<ellipse class="f-iris" cx="' + c + '" cy="92" rx="4.9" ry="4.6"/>' +
        '<g class="j-pupil"><ellipse class="f-ink" cx="' + c + '" cy="89" rx="2.9" ry="3.6"/>' +
        '<circle class="f-white" cx="' + X(63.5) + '" cy="84.3" r="2.7"/><circle class="f-white" cx="' + X(68.6) + '" cy="93.2" r="1.3"/></g>' +
        '<path class="lash" d="M' + X(57.6) + ' 83 Q' + X(65) + ' 75.4 ' + X(74.4) + ' 81.4"/>' +
        '<path class="lash-tick" d="M' + X(58.6) + ' 82.4 l' + (s * -2.6) + ' -1.6"/>' +
        '</g>'
    })
  }

  function needle(x, y, r) { // red north, ink south; swings round its centre
    return '<g class="j-needle" style="transform-origin:' + x + 'px ' + y + 'px"><path class="f-bandana" d="M' + x + ' ' + (y - r) + ' l1.3 ' + r + ' h-2.6 Z"/>' +
      '<path class="f-ink" d="M' + x + ' ' + (y + r) + ' l1.3 ' + (-r) + ' h-2.6 Z"/></g>'
  }

  function svgMarkup(id) {
    var dots = 'jd' + id, face = 'jf' + id, beam = 'jb' + id
    var FACE = 'M44 80 C44 55 60 46 80 46 C100 46 116 55 116 80 C116 103 101 117 80 117 C59 117 44 103 44 80 Z'
    return '<svg class="juni p-idle" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" aria-hidden="true" focusable="false" overflow="visible">' +
      '<defs>' +
      '<pattern id="' + dots + '" width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle class="f-ink" cx="2.2" cy="2.2" r="1.05"/></pattern>' +
      '<clipPath id="' + face + '"><path d="' + FACE + '"/></clipPath>' +
      '<linearGradient id="' + beam + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-beam0"/><stop offset="0.75" class="st-beam1"/><stop offset="1" class="st-beam2"/></linearGradient>' +
      '</defs>' +
      // effects behind her: speed lines (fall), teleport beam
      '<g class="fx fx-speed">' + [26, 40, 58, 74, 92, 108, 124, 138].map(function (x, i) {
        var top = -150 + (i * 37) % 70, len = 70 + (i * 23) % 60
        return '<path d="M' + x + ' ' + top + ' V' + (top + len) + '"/>'
      }).join('') + '</g>' +
      '<g class="fx fx-beam"><rect x="34" y="-420" width="92" height="636" fill="url(#' + beam + ')"/>' +
      '<path d="M34 -420 V216 M126 -420 V216"/>' +
      [30, 70, 110, 150, 190].map(function (y) { return '<path class="scan" d="M40 ' + y + ' H120"/>' }).join('') + '</g>' +
            '<g class="j-mover"><g class="j-body" style="transform-origin:80px 214px">' +
      // daypack behind
      '<g class="j-pack" data-part="pack">' +
      '<path class="f-pack ink" d="M66 113 Q80 98 94 113" fill="none" stroke-width="4"/>' +
      '<rect class="f-pack ink" x="45" y="110" width="70" height="52" rx="15"/>' +
      '<rect class="f-pack-shade ink-thin" x="42" y="139" width="9" height="18" rx="4"/>' +
      '<rect class="f-pack-shade ink-thin" x="109" y="139" width="9" height="18" rx="4"/>' +
      '</g>' +
      leg(1) + leg(-1) +
      // torso: tee, vest, straps, shorts, bandana
      '<g class="j-torso" data-part="torso">' +
      '<path class="f-tee ink" d="M57 121 Q80 113 103 121 L105 161 H55 Z"/>' +
      '<path class="f-vest ink" d="M57.5 121 Q66 116.5 74.5 116.5 L77 161 H55 Z"/>' +
      '<path class="f-vest ink" d="M102.5 121 Q94 116.5 85.5 116.5 L83 161 H105 Z"/>' +
      '<path class="tone" fill="url(#' + dots + ')" d="M55.3 160 L57.6 122 L62.5 120.5 L60.5 160 Z M104.7 160 L102.4 122 L97.5 120.5 L99.5 160 Z"/>' +
      '<rect class="f-vest-shade ink-thin" x="59.5" y="141" width="12" height="10" rx="1.5"/><path class="ink-thin" d="M59.5 144.5 H71.5"/>' +
      '<rect class="f-vest-shade ink-thin" x="88.5" y="141" width="12" height="10" rx="1.5"/><path class="ink-thin" d="M88.5 144.5 H100.5"/>' +
      '<rect class="f-pack ink-thin" x="61.5" y="118" width="6" height="34" rx="2.5"/>' +
      '<rect class="f-pack ink-thin" x="92.5" y="118" width="6" height="34" rx="2.5"/>' +
      '<rect class="f-pack-shade ink-thin" x="64" y="133" width="32" height="4" rx="1.8"/><rect class="f-band ink-thin" x="77" y="131.8" width="6" height="6.4" rx="1.2"/>' +
      '<path class="f-shorts ink" d="M55 158 H105 L107.5 181 H84 L80 172 L76 181 H52.5 Z"/>' +
      '<path class="f-shorts-shade ink-thin" d="M55 158 H105 L105.4 162.5 H54.6 Z"/>' +
      '<path class="tone" fill="url(#' + dots + ')" d="M54.6 163 H105.4 L106 169 Q80 166 54 169 Z"/>' +
      '<path class="ink-thin" d="M80 163 V171 M54 177.5 H75.5 M84.5 177.5 H106"/>' +
      '<path class="f-bandana ink" d="M62 113.5 Q80 120.5 98 113.5 L83 134 Q80 137 77 134 Z"/>' +
      '<g class="j-charm" data-part="compass" style="transform-origin:88px 137px"><path class="ink-thin" d="M88 136.5 V140.4"/>' +
      '<circle class="f-brass ink-thin" cx="88" cy="145.4" r="5.6"/><circle class="f-paper" cx="88" cy="145.4" r="3.7"/>' + needle(88, 145.4, 3.3) + '</g>' +
      '<circle class="f-tee" cx="71" cy="119" r="1.4"/><circle class="f-tee" cx="89" cy="119" r="1.4"/><circle class="f-tee" cx="80" cy="126" r="1.4"/><circle class="f-tee" cx="76" cy="121" r="0.9"/><circle class="f-tee" cx="84" cy="121" r="0.9"/>' +
      '</g>' +
      // head: braids, hair, face, expressions, hat
      '<g class="j-head" data-part="head" style="transform-origin:80px 114px">' +
      braid(1) + braid(-1) +
      '<path class="f-hair ink" d="M37 80 C35 45 57 33 80 33 C103 33 125 45 123 80 L121 99 Q113 105 108 95 L52 95 Q47 105 39 99 Z"/>' +
      '<ellipse class="f-skin ink" cx="43" cy="88" rx="4.6" ry="6.2"/><ellipse class="f-skin ink" cx="117" cy="88" rx="4.6" ry="6.2"/>' +
      '<path class="f-skin ink" d="' + FACE + '"/>' +
      '<g clip-path="url(#' + face + ')"><path class="tone" fill="url(#' + dots + ')" d="M40 46 H120 V68 Q80 76 40 68 Z"/></g>' +
      '<path class="f-hair ink" d="M44 79 C42 60 52 51 63 49 L97 49 C108 51 118 60 116 79 L111.5 67 L106.5 75.5 L101 63 L94 73.5 L88 61.5 L81 71.5 L74 61.5 L67.5 73.5 L60 63 L54 75.5 L48.5 67 Z"/>' +
      '<path class="shine" d="M58 56 q6 -3 12 -2 M90 54 q6 0 10 3"/>' +
      '<path class="j-brow j-brow-l ink-brow" style="transform-origin:65px 71px" d="M60 73.6 Q65 68.8 70.6 71"/><path class="j-brow j-brow-r ink-brow" style="transform-origin:95px 71px" d="M100 73.6 Q95 68.8 89.4 71"/>' +
      '<g class="j-eyes" style="transform-origin:80px 88px">' +
      '<g class="e e-open">' + eyes(1) + eyes(-1) + '</g>' +
      '<g class="e e-happy"><path class="lash" d="M58.5 91 Q66 80.5 73.5 91"/><path class="lash" d="M101.5 91 Q94 80.5 86.5 91"/></g>' +
      '<g class="e e-wide"><ellipse class="f-white ink-thin" cx="66" cy="88" rx="7" ry="8.6"/><ellipse class="f-white ink-thin" cx="94" cy="88" rx="7" ry="8.6"/><circle class="f-ink" cx="66" cy="88.5" r="2.4"/><circle class="f-ink" cx="94" cy="88.5" r="2.4"/></g>' +
      '<g class="e e-wink"><path class="lash" d="M86.5 90 Q94 80.5 101.5 90"/></g>' +
      '<g class="e e-closed"><path class="lash" d="M58.5 87 Q66 94 73.5 87"/><path class="lash" d="M101.5 87 Q94 94 86.5 87"/></g>' +
      '<g class="e e-half"><path class="f-iris ink-thin" d="M59.5 88 Q66 98.5 72.5 88 Z M87.5 88 Q94 98.5 100.5 88 Z"/><circle class="f-ink" cx="66" cy="91" r="2"/><circle class="f-ink" cx="94" cy="91" r="2"/><path class="lash" d="M58 88.4 Q66 86 74 88.4 M86 88.4 Q94 86 102 88.4"/></g>' +
      '<g class="e e-squeeze"><path class="lash" d="M59.5 82.5 L71.5 88 L59.5 93.5"/><path class="lash" d="M100.5 82.5 L88.5 88 L100.5 93.5"/></g>' +
      '</g>' +
      '<ellipse class="f-blush" cx="56.5" cy="99.5" rx="6.4" ry="3.6"/><ellipse class="f-blush" cx="103.5" cy="99.5" rx="6.4" ry="3.6"/>' +
      '<path class="hatch" d="M53.6 98 l-1.6 3.2 M57 98 l-1.6 3.2 M60.4 98 l-1.6 3.2 M100 98 l-1.6 3.2 M103.4 98 l-1.6 3.2 M106.8 98 l-1.6 3.2"/>' +
      '<path class="ink-thin" d="M80.4 95.4 l-1.2 1.8"/>' +
      '<g class="m m-smile"><path class="ink-mouth" d="M74.5 103 Q80 108.5 85.5 103"/></g>' +
      '<g class="m m-grin"><path class="f-mouth ink-thin" d="M72.5 101.6 Q80 100.4 87.5 101.6 Q86.4 112.4 80 112.4 Q73.6 112.4 72.5 101.6 Z"/><path class="f-tongue" d="M75.4 108.8 Q80 105.6 84.6 108.8 Q82.6 111.6 80 111.6 Q77.4 111.6 75.4 108.8 Z"/></g>' +
      '<g class="m m-o"><ellipse class="f-mouth ink-thin" cx="80" cy="105.5" rx="3.6" ry="4.6"/></g>' +
      '<g class="m m-flat"><path class="ink-mouth" d="M75 105.5 q2.5 -2.2 5 0 t5 0"/></g>' +
      '<g class="m m-set"><path class="ink-mouth" d="M74 104.2 Q80.5 106.4 86 102.4"/></g>' +
      '<g class="m m-tongue"><path class="f-tongue ink-thin" d="M80.2 104.6 Q80 111 83.4 111 Q86.6 111 86 104 Z"/><path class="ink-mouth" d="M73.5 102.4 Q80 107.6 86.5 102.4"/></g>' +
      '<g class="m m-cat"><path class="ink-mouth" d="M73.6 102.6 q3.2 3.6 6.4 0 q3.2 3.6 6.4 0"/></g>' +
      '<g class="j-hat" data-part="hat" style="transform-origin:80px 55px">' +
      '<ellipse class="f-hat ink" cx="80" cy="55" rx="63" ry="14"/>' +
      '<ellipse class="stitch" cx="80" cy="55.5" rx="56" ry="10.4"/>' +
      '<path class="f-hat ink" d="M50 56 C49 30 62 19 80 19 C98 19 111 30 110 56 Q80 62 50 56 Z"/>' +
      '<path class="f-band ink-thin" d="M50.4 45.6 Q80 52 109.6 45.6 L110 55.4 Q80 61.6 50 55.4 Z"/>' +
      '<path class="tone" fill="url(#' + dots + ')" d="M99 24 C107 31 110.5 41 109.6 45.6 L103.5 47 C103.5 38 102 30 99 24 Z"/>' +
      '<path class="shine" d="M60 32 q6 -8 14 -9"/>' +
      '<path class="f-bandana ink-thin" d="M58 47.5 l4 -6 l3 6.6 Z"/>' +
      '</g>' +
      '</g>' +
      '<g class="j-map" data-part="map" style="transform-origin:80px 151px">' +
      '<path class="f-map ink" d="M40 134 L66.7 131 L93.3 134 L120 131 V168 L93.3 171 L66.7 168 L40 171 Z"/>' +
      '<path class="f-map-shade" d="M66.7 131 L93.3 134 V171 L66.7 168 Z"/><path class="ink-thin" d="M66.7 131 V168 M93.3 134 V171"/>' +
      '<path class="contour" d="M44 160 Q54 150 64 155 T84 149 T104 146 T118 142 M47 147 Q56 140 64 143 M86 159 Q98 152 110 158"/>' +
      '<path class="trail" d="M49 164 Q60 160 66 152 T86 146 T104 141"/>' +
      '<path class="f-map-line ink-thin" d="M107 133.5 L112 141 H102 Z"/><path class="ink-thin" d="M48 161 l4 4 m0 -4 l-4 4"/></g>' +
      arm(1) + arm(-1) +
      // things in her hand go over it: the compass (checking it) and the whistle (blowing it)
      '<g class="j-held" data-part="compass-held"><circle class="f-brass ink-thin" cx="89" cy="122.2" r="2"/>' +
      '<circle class="f-brass ink" cx="89" cy="133" r="10"/><circle class="f-paper ink-thin" cx="89" cy="133" r="7.2"/>' +
      '<path class="ink-thin" d="M89 126.6 v1.6 M89 137.8 v1.6 M82.6 133 h1.6 M93.8 133 h1.6"/>' + needle(89, 133, 6) + '</g>' +
      '<g class="j-whistle" data-part="whistle"><path class="cord" d="M68 115 Q70 130 84 128 Q99 124 99 109"/>' +
      '<path class="f-whistle ink-thin" d="M79 101.6 H91 V107.4 H79 Z"/><circle class="f-whistle ink" cx="95" cy="105" r="6"/><path class="f-ink" d="M86 101.6 h3 v1.6 h-3 Z"/></g>' +
      '</g></g>' +
      // effects in front: dust, impact, sound effects, sparkles, thinking marks, wave arcs, excitement marks
      '<g class="fx fx-dust"><path class="f-paper ink-thin" d="M30 212 q-8 -1 -6 -8 q1 -7 9 -5 q3 -6 9 -2 q6 1 3 9 q-2 6 -15 6 Z"/><path class="f-paper ink-thin" d="M130 212 q8 -1 6 -8 q-1 -7 -9 -5 q-3 -6 -9 -2 q-6 1 -3 9 q2 6 15 6 Z"/></g>' +
      '<g class="fx fx-impact"><path d="M18 200 L2 192 M22 188 L8 174 M142 200 L158 192 M138 188 L152 174 M30 214 H6 M130 214 H154"/></g>' +
      '<g class="fx fx-sfx fx-dosun"><text class="sfx" x="88" y="40" transform="rotate(-14 88 40) skewX(-10)">DOSUN!</text></g>' +
      '<g class="fx fx-sfx fx-zap"><text class="sfx" x="100" y="40" transform="rotate(-12 100 40) skewX(-10)">ZAP!</text></g>' +
      '<g class="fx fx-sparkle">' + [[22, 40, 1], [140, 28, 0.8], [146, 96, 0.6], [14, 104, 0.7]].map(function (p) {
        return '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')"><path class="f-paper ink-thin" d="M0 -11 Q1.6 -1.6 11 0 Q1.6 1.6 0 11 Q-1.6 1.6 -11 0 Q-1.6 -1.6 0 -11 Z"/></g>'
      }).join('') + '</g>' +
      '<g class="fx fx-think"><text class="sfx sfx-s" x="122" y="40" transform="rotate(12 122 40)">?</text><circle class="f-paper ink-thin" cx="114" cy="60" r="2.6"/><circle class="f-paper ink-thin" cx="119" cy="52" r="3.4"/></g>' +
      '<g class="fx fx-wave"><path d="M146 92 q8 10 2 22 M154 86 q10 14 2 30"/></g>' +
      '<g class="fx fx-tweet"><text class="sfx" x="92" y="40" transform="rotate(-10 92 40) skewX(-10)">TWEET!</text><path d="M36 98 l-10 -5 M35 106 h-12 M36 114 l-10 5 M118 92 l10 -6 M121 100 h12"/></g>' +
      '<g class="fx fx-confetti">' + [[-70, -16], [-52, -52], [-28, -70], [-8, -58], [14, -74], [36, -62], [58, -44], [72, -10], [-62, 26], [64, 30], [-40, 10], [44, 6], [-18, -34], [22, -30], [-78, -42], [80, -36]].map(function (c, i) {
        return '<path class="f-' + ['bandana', 'vest', 'hat', 'beam', 'brass', 'pack'][i % 6] + '" style="--tx:' + c[0] + 'px;--ty:' + c[1] + 'px;--r:' + (i % 2 ? -1 : 1) * (200 + i * 30) + 'deg;animation-delay:' + (i % 4) * 50 + 'ms" d="' + (i % 3 ? 'M78 20 h5 v3 h-5 Z' : 'M80 19 a2.3 2.3 0 1 0 0.01 0 Z') + '"/>'
      }).join('') + '</g>' +
      '<g class="fx fx-sweat"><path class="f-beam ink-thin" d="M113 70 Q106 81 113 85 Q120 81 113 70 Z"/></g>' +
      '<g class="fx fx-zzz"><text class="sfx sfx-z" x="112" y="62">z</text><text class="sfx sfx-z" x="122" y="48">Z</text></g>' +
      '<g class="fx fx-pop"><path d="M28 30 L18 20 M22 46 L8 44 M132 30 L142 20 M138 46 L152 44"/></g>' +
      '</svg>'
  }

  var CSS = [
    // figure and layer
    '.juni-fig{position:relative;display:inline-block;height:var(--juni-size,140px);aspect-ratio:' + VB_W + '/' + VB_H + ';line-height:0}',
    '.juni-fig>svg.juni{width:100%;height:100%;overflow:visible;filter:drop-shadow(1.6px 0 0 var(--juni-halo)) drop-shadow(-1.6px 0 0 var(--juni-halo)) drop-shadow(0 1.6px 0 var(--juni-halo)) drop-shadow(0 -1.6px 0 var(--juni-halo))}',
    '.juni g,.juni path{transform-box:view-box}',
    '.juni-fig>.juni-ground{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;opacity:.5;transition:opacity var(--dur,200ms)}.juni-ground circle{fill:var(--text-muted)}',
    '.juni-fig:has(.p-fall)>.juni-ground,.juni-fig:has(.p-teleport)>.juni-ground{opacity:0}',
    // paint
    '.juni .ink{stroke:var(--juni-ink);stroke-width:min(3.0px,calc(var(--juni-size,140px) / 56));stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .ink-thin{stroke:var(--juni-ink);stroke-width:min(1.68px,calc(var(--juni-size,140px) / 100));stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke;fill-rule:nonzero}',
    '.juni path.ink-thin:not([class*="f-"]){fill:none}',
    '.juni .ink-brow{fill:none;stroke:var(--juni-hair);stroke-width:min(2.52px,calc(var(--juni-size,140px) / 67));stroke-linecap:round;vector-effect:non-scaling-stroke;transition:transform var(--dur,200ms) ease}',
    '.juni .ink-mouth{fill:none;stroke:var(--juni-ink);stroke-width:min(2.28px,calc(var(--juni-size,140px) / 74));stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
    '.juni .lash{fill:none;stroke:var(--juni-ink);stroke-width:min(3.5999999999999996px,calc(var(--juni-size,140px) / 47));stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
    '.juni .lash-tick{fill:none;stroke:var(--juni-ink);stroke-width:min(1.92px,calc(var(--juni-size,140px) / 88));stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .hatch{fill:none;stroke:var(--juni-blush-line);stroke-width:1px;stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .shine{fill:none;stroke:var(--juni-halo);stroke-width:1.6px;stroke-linecap:round;opacity:.7;vector-effect:non-scaling-stroke}',
    '.juni .stitch{fill:none;stroke:var(--juni-hat-shade);stroke-width:1.1px;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}',
    '.juni .tone{opacity:.32;pointer-events:none}',
    '.juni .f-ink{fill:var(--juni-ink)}.juni .f-white{fill:var(--juni-halo)}.juni .f-paper{fill:var(--juni-halo)}',
    '.juni .f-skin{fill:var(--juni-skin)}.juni .f-hair{fill:var(--juni-hair)}.juni .f-hat{fill:var(--juni-hat)}.juni .f-band{fill:var(--juni-vest)}',
    '.juni .f-vest{fill:var(--juni-vest)}.juni .f-vest-shade{fill:var(--juni-vest-shade)}.juni .f-tee{fill:var(--juni-tee)}',
    '.juni .f-shorts{fill:var(--juni-shorts)}.juni .f-shorts-shade{fill:var(--juni-shorts-shade)}.juni .f-bandana{fill:var(--juni-bandana)}',
    '.juni .f-pack{fill:var(--juni-pack)}.juni .f-pack-shade{fill:var(--juni-pack-shade)}.juni .f-boot{fill:var(--juni-boot)}.juni .f-sock{fill:var(--juni-tee)}',
    '.juni .f-eye{fill:var(--juni-eye)}.juni .f-iris{fill:var(--juni-iris)}.juni .f-blush{fill:var(--juni-blush);opacity:.75}',
    '.juni .f-mouth{fill:var(--juni-mouth)}.juni .f-tongue{fill:var(--juni-blush)}',
    '.juni .f-brass{fill:var(--juni-brass)}.juni .f-map{fill:var(--juni-map)}.juni .f-map-shade{fill:var(--juni-map-shade)}.juni .f-map-line{fill:var(--juni-map-line)}.juni .f-whistle{fill:var(--juni-whistle)}.juni .f-beam{fill:var(--juni-beam)}',
    '.juni .contour{fill:none;stroke:var(--juni-map-line);stroke-width:1.1px;vector-effect:non-scaling-stroke}.juni .trail{fill:none;stroke:var(--juni-bandana);stroke-width:1.8px;stroke-dasharray:3 2.4;stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .cord{fill:none;stroke:var(--juni-lanyard);stroke-width:min(2px,calc(var(--juni-size,140px) / 80));stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .st-beam0{stop-color:var(--juni-beam);stop-opacity:0}.juni .st-beam1{stop-color:var(--juni-beam);stop-opacity:.75}.juni .st-beam2{stop-color:var(--juni-beam);stop-opacity:.25}',
    // effects
    '.juni .fx{display:none}',
    '.juni .fx path:not([class]){fill:none;stroke:var(--juni-ink);stroke-width:2.2px;stroke-linecap:round;vector-effect:non-scaling-stroke}',
    '.juni .fx-beam path{stroke:var(--juni-beam)!important;stroke-width:2px!important}.juni .fx-beam .scan{fill:none;stroke:var(--juni-halo);stroke-width:1.5px;opacity:.8;vector-effect:non-scaling-stroke}',
    '.juni .sfx{font-family:var(--font-num,"Arial Narrow",Arial,sans-serif);font-weight:700;font-stretch:72%;font-size:30px;letter-spacing:-.5px;fill:var(--juni-ink);stroke:var(--juni-halo);stroke-width:5px;paint-order:stroke;stroke-linejoin:round}',
    '.juni .sfx-s{font-size:30px}.juni .sfx-z{font-size:16px}',
    // the body parts: joints rotate by pose variables
    '.juni .j-arm,.juni .j-fore,.juni .j-leg,.juni .j-head,.juni .j-hat,.juni .j-braid,.juni .j-body,.juni .j-pupil{transition:transform var(--dur-slow,400ms) cubic-bezier(.3,1.4,.5,1)}',
    '.juni .j-arm-l{transform:rotate(var(--al,6deg))}.juni .j-arm-r{transform:rotate(var(--ar,-6deg))}',
    '.juni .j-arm-l .j-fore{transform:rotate(var(--fl,0deg))}.juni .j-arm-r .j-fore{transform:rotate(var(--fr,0deg))}',
    '.juni .j-leg-l{transform:rotate(var(--ll,0deg))}.juni .j-leg-r{transform:rotate(var(--lr,0deg))}',
    '.juni .j-braid-l{transform:rotate(var(--bl,0deg))}.juni .j-braid-r{transform:rotate(var(--br,0deg))}',
    '.juni .j-head{transform:rotate(var(--hd,0deg))}.juni .j-hat{transform:translateY(var(--hy,0px)) rotate(var(--ht,0deg))}',
    '.juni .j-pupil{transform:translate(var(--px,0px),var(--py,0px))}',
    '.juni .j-finger{display:none}.juni .e,.juni .m{display:none}',
    '.juni .e-open,.juni .m-smile{display:inline}',
    // expressions per pose
    '.juni.p-fall .e-open,.juni.p-land .e-open,.juni.p-cheer .e-open,.juni.p-wave .e-open,.juni.p-teleport .e-open,.juni.p-fall .m-smile,.juni.p-land .m-smile,.juni.p-cheer .m-smile,.juni.p-hands-up .m-smile,.juni.p-wave .m-smile,.juni.p-think .m-smile,.juni.p-teleport .m-smile,.juni.p-point-up .m-smile{display:none}',
    '.juni.p-fall .e-wide,.juni.p-fall .m-o,.juni.p-land .e-squeeze,.juni.p-land .m-grin,.juni.p-cheer .e-happy,.juni.p-cheer .m-grin,.juni.p-hands-up .m-grin,.juni.p-wave .e-happy,.juni.p-wave .m-cat,.juni.p-think .m-flat,.juni.p-teleport .e-happy,.juni.p-teleport .m-grin,.juni.p-point-up .m-grin{display:inline}',
    '.juni .j-knuckle{display:none}',
    '.juni.p-point-l .j-arm-l :is(.j-finger,.j-knuckle),.juni.p-point-r .j-arm-r :is(.j-finger,.j-knuckle),.juni.p-point-up .j-arm-r :is(.j-finger,.j-knuckle),.juni.p-think .j-arm-r :is(.j-finger,.j-knuckle){display:inline}',
    // poses
    '.juni.p-idle{--al:7deg;--ar:-7deg}',
    '.juni.p-point-r{--ar:-96deg;--al:10deg;--px:2.4px;--hd:-4deg}',
    '.juni.p-point-l{--al:96deg;--ar:-10deg;--px:-2.4px;--hd:4deg}',
    '.juni.p-point-up{--ar:-164deg;--al:8deg;--py:-2.6px;--px:1px;--hd:-3deg}',
    '.juni.p-hands-up{--al:146deg;--ar:-146deg;--fl:-14deg;--fr:14deg;--py:-1.6px}.juni.p-hands-up .fx-pop{display:inline}',
    '.juni.p-cheer{--al:158deg;--ar:-158deg;--ll:4deg;--lr:-4deg;--hy:-3px}.juni.p-cheer .fx-sparkle{display:inline}',
    '.juni.p-wave{--ar:-138deg;--al:8deg;--hd:-5deg}.juni.p-wave .fx-wave{display:inline}',
    '.juni.p-think{--ar:74deg;--fr:145deg;--al:6deg;--px:2.6px;--py:-3px;--hd:6deg}.juni.p-think .j-brow-r{transform:translateY(-2.6px) rotate(-6deg)}.juni.p-think .j-brow-l{transform:translateY(1px) rotate(5deg)}.juni.p-think .fx-think{display:inline}',
    '.juni.p-walk{--al:0deg;--ar:0deg}',
    '.juni.p-fall{--al:150deg;--ar:-150deg;--fl:-30deg;--fr:30deg;--ll:22deg;--lr:-8deg;--bl:150deg;--br:-150deg;--hy:-12px;--ht:-10deg}.juni.p-fall .fx-speed{display:inline}.juni.p-fall .j-brow{transform:translateY(-3px)}',
    '.juni.p-land{--al:72deg;--ar:-72deg;--fl:-30deg;--fr:30deg;--bl:30deg;--br:-30deg}.juni.p-land .fx-dust,.juni.p-land .fx-impact,.juni.p-land .fx-dosun{display:inline}.juni.p-land .j-brow{transform:translateY(2px)}',
    '.juni.p-teleport{--al:168deg;--ar:-168deg;--fl:-8deg;--fr:8deg}.juni.p-teleport .fx-beam,.juni.p-teleport .fx-zap{display:inline}',
    // her own items: folding map, compass (a charm on the chest strap, in her palm for 'compass'), trail whistle on a lanyard
    '.juni .j-map,.juni .j-held,.juni .j-whistle{display:none}.juni .fx-confetti path{transform-box:fill-box;transform-origin:center}',
    '.juni:is(.p-map,.p-map-point,.p-map-point-l) .j-map,.juni.p-compass .j-held,.juni.p-whistle .j-whistle{display:inline}.juni.p-compass .j-charm{display:none}',
    '.juni.p-map{--al:59deg;--fl:-83deg;--ar:-59deg;--fr:83deg;--py:3px}',
    '.juni.p-map-point{--al:61.5deg;--fl:-48deg;--ar:-96deg;--px:2.4px;--hd:-4deg}.juni.p-map-point .j-map{transform:translate(-24px,0) rotate(-6deg) scale(.62)}',
    '.juni.p-map-point-l{--ar:-61.5deg;--fr:48deg;--al:96deg;--px:-2.4px;--hd:4deg}.juni.p-map-point-l .j-map{transform:translate(24px,0) rotate(6deg) scale(.62)}',
    '.juni.p-map-point .j-arm-r :is(.j-finger,.j-knuckle),.juni.p-map-point-l .j-arm-l :is(.j-finger,.j-knuckle){display:inline}',
    '.juni.p-compass{--ar:-3.5deg;--fr:114.5deg;--al:7deg;--py:3px;--px:1.4px;--hd:3deg}',
    '.juni.p-whistle{--ar:-169deg;--fr:-136.5deg;--al:7deg}.juni.p-whistle .fx-tweet{display:inline}.juni.p-whistle .e-open,.juni.p-whistle .m-smile{display:none}.juni.p-whistle .e-squeeze{display:inline}.juni.p-whistle .f-blush{transform-box:fill-box;transform-origin:center;transform:scale(1.25)}',
    '.juni.p-summit{--al:150deg;--ar:-150deg;--fl:-24deg;--fr:24deg;--ll:12deg;--lr:-12deg;--bl:24deg;--br:-24deg;--hy:-4px}.juni.p-summit .fx-confetti,.juni.p-summit .fx-sparkle{display:inline}',
    // faces: any pose, by name (a face- class); they win over the pose's own face
    '.juni[class*=" face-"] .e,.juni[class*=" face-"] .m{display:none}',
    '.juni.face-happy .e-happy,.juni.face-happy .m-grin,.juni.face-wink .e-open,.juni.face-wink .e-wink,.juni.face-wink .m-grin,.juni.face-surprised .e-wide,.juni.face-surprised .m-o,.juni.face-proud .e-closed,.juni.face-proud .m-grin,' +
      '.juni.face-sleepy .e-half,.juni.face-sleepy .m-o,.juni.face-worried .e-open,.juni.face-worried .m-flat,.juni.face-determined .e-open,.juni.face-determined .m-set,.juni.face-cheeky .e-open,.juni.face-cheeky .m-tongue{display:inline}',
    '.juni.face-wink .e-open .j-eye-r{display:none}.juni.face-happy .j-brow,.juni.face-proud .j-brow{transform:translateY(-2px)}.juni.face-surprised .j-brow{transform:translateY(-4px)}',
    '.juni.face-proud .j-head{transform:translateY(-2.5px) rotate(var(--hd,0deg))}.juni.face-proud .j-eyes{transform:translateY(-1px)}',
    '.juni.face-worried .j-brow-l{transform:translateY(3px) rotate(-18deg)}.juni.face-worried .j-brow-r{transform:translateY(3px) rotate(18deg)}.juni.face-worried{--py:-1px}',
    '.juni.face-determined .j-brow-l{transform:translateY(4.5px) rotate(20deg)}.juni.face-determined .j-brow-r{transform:translateY(4.5px) rotate(-20deg)}',
    '.juni.face-cheeky{--px:2.6px}.juni.face-cheeky .j-brow-r{transform:translateY(-3px) rotate(-6deg)}.juni.face-sleepy{--hd:5deg}.juni.face-sleepy .j-brow{transform:translateY(2px)}',
    '.juni.face-worried .fx-sweat,.juni.face-sleepy .fx-zzz,.juni.face-surprised .fx-pop{display:inline}',
    // motion (all off with reduced motion, see .juni-still)
    '@keyframes juni-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.025)}}',
    '@keyframes juni-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}',
    '@keyframes juni-sway-l{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}',
    '@keyframes juni-sway-r{0%,100%{transform:rotate(3deg)}50%{transform:rotate(-4deg)}}',
    '@keyframes juni-step-a{0%,49.9%{transform:rotate(16deg)}50%,100%{transform:rotate(-16deg)}}',
    '@keyframes juni-step-b{0%,49.9%{transform:rotate(-16deg)}50%,100%{transform:rotate(16deg)}}',
    '@keyframes juni-hop{0%,49.9%{transform:translateY(0)}50%,100%{transform:translateY(-3px)}}',
    '@keyframes juni-wave{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(22deg)}}',
    '@keyframes juni-jab{0%,70%,100%{transform:translate(0,0)}80%{transform:translate(0,3px)}}',
    '@keyframes juni-flail-l{0%,100%{transform:rotate(130deg)}50%{transform:rotate(165deg)}}',
    '@keyframes juni-flail-r{0%,100%{transform:rotate(-165deg)}50%{transform:rotate(-130deg)}}',
    '@keyframes juni-rush{0%{transform:translateY(0)}100%{transform:translateY(-36px)}}',
    '@keyframes juni-squash{0%{transform:scale(1.18,.78)}35%{transform:scale(.93,1.09)}65%{transform:scale(1.04,.97)}100%{transform:scale(1,1)}}',
    '@keyframes juni-pop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}',
    '@keyframes juni-puff{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.25);opacity:0}}',
    '@keyframes juni-jump{0%,100%{transform:translateY(0)}40%{transform:translateY(-12px) scale(.98,1.03)}80%{transform:translateY(0) scale(1.04,.96)}}',
    '@keyframes juni-zap{0%{transform:scale(1,1);opacity:1}35%{transform:scale(.8,1.12);opacity:1}100%{transform:scale(.04,1.7);opacity:0}}',
    '@keyframes juni-beam{0%{opacity:0;transform:scaleX(.2)}30%{opacity:1;transform:scaleX(1)}100%{opacity:.9;transform:scaleX(.6)}}',
    '@keyframes juni-twinkle{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.6);opacity:.5}}',
    '.juni.p-idle .j-body,.juni.p-point-l .j-body,.juni.p-point-r .j-body,.juni.p-point-up .j-body,.juni.p-think .j-body{animation:juni-breathe 2.8s ease-in-out infinite}',
    '.juni .e-open{transform-origin:80px 88px;animation:juni-blink 4.6s infinite}',
    '.juni.p-idle .j-braid-l{animation:juni-sway-l 3.2s ease-in-out infinite}.juni.p-idle .j-braid-r{animation:juni-sway-r 3.2s ease-in-out infinite}',
    '.juni.p-walk .j-leg-l,.juni.p-walk .j-arm-r{animation:juni-step-a .44s linear infinite}.juni.p-walk .j-leg-r,.juni.p-walk .j-arm-l{animation:juni-step-b .44s linear infinite}',
    '.juni.p-walk .j-body{animation:juni-hop .22s linear infinite}.juni.p-walk .j-braid-l,.juni.p-walk .j-braid-r{animation:juni-sway-l .44s ease-in-out infinite}',
    '.juni.p-wave .j-arm-r .j-fore{animation:juni-wave .56s ease-in-out infinite}',
    '.juni.p-point-r .j-arm-r .j-hand,.juni.p-point-l .j-arm-l .j-hand,.juni.p-point-up .j-arm-r .j-hand{animation:juni-jab 1.3s ease-in-out infinite}',
    '.juni.p-fall .j-arm-l{animation:juni-flail-l .2s ease-in-out infinite}.juni.p-fall .j-arm-r{animation:juni-flail-r .2s ease-in-out infinite}',
    '.juni.p-fall .fx-speed{animation:juni-rush .16s linear infinite}',
    '.juni.p-land .j-body{animation:juni-squash .5s cubic-bezier(.3,1.5,.5,1) both}',
    '.juni.p-land .fx-dosun,.juni.p-teleport .fx-zap{transform-origin:120px 30px;animation:juni-pop .36s cubic-bezier(.3,1.6,.5,1) both}',
    '.juni.p-land .fx-dust,.juni.p-land .fx-impact{transform-origin:80px 212px;animation:juni-puff .7s ease-out both}',
    '.juni.p-cheer .j-body,.juni.p-hands-up .j-body{animation:juni-jump .7s ease-in-out infinite}.juni.p-hands-up .j-body{animation-duration:1s}',
    '.juni.p-cheer .fx-sparkle path{transform-box:fill-box;transform-origin:center;animation:juni-twinkle .9s ease-in-out infinite}',
    '.juni.p-teleport .j-body{animation:juni-zap .6s ease-in both .05s}.juni.p-teleport .fx-beam{transform-origin:80px 0;animation:juni-beam .6s ease-out both}',
    '@keyframes juni-needle{0%{transform:rotate(-50deg)}22%{transform:rotate(34deg)}45%{transform:rotate(-20deg)}68%{transform:rotate(10deg)}85%{transform:rotate(-4deg)}100%{transform:rotate(0)}}',
    '@keyframes juni-needle-swing{0%,100%{transform:rotate(-30deg)}50%{transform:rotate(30deg)}}',
    '@keyframes juni-charm{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}',
    '@keyframes juni-leap{0%,100%{transform:translateY(0) scale(1.05,.95)}45%{transform:translateY(-18px) scale(.97,1.04)}}',
    '@keyframes juni-confetti{0%{transform:translate(0,0) rotate(0);opacity:1}70%{opacity:1}100%{transform:translate(var(--tx),var(--ty)) rotate(var(--r));opacity:0}}',
    '@keyframes juni-toot{0%,100%{opacity:1}50%{opacity:.2}}',
    '.juni.p-compass .j-held .j-needle{animation:juni-needle 1.8s ease-out both}',
    '.juni:is(.p-walk,.p-fall,.p-land,.p-cheer,.p-hands-up,.p-summit) .j-charm .j-needle{animation:juni-needle-swing .5s ease-in-out infinite}',
    '.juni:is(.p-walk,.p-summit) .j-charm{animation:juni-charm .44s ease-in-out infinite}',
    '.juni.p-map .j-body,.juni.p-map-point .j-body,.juni.p-map-point-l .j-body,.juni.p-compass .j-body{animation:juni-breathe 2.8s ease-in-out infinite}',
    '.juni.p-summit .j-body{animation:juni-leap .8s ease-in-out infinite}',
    '.juni.p-summit .fx-confetti path{animation:juni-confetti 1.6s cubic-bezier(.2,.75,.4,1) both}',
    '.juni.p-summit .fx-sparkle path{transform-box:fill-box;transform-origin:center;animation:juni-twinkle .9s ease-in-out infinite}',
    '.juni.p-whistle .fx-tweet{transform-origin:120px 34px;animation:juni-pop .36s cubic-bezier(.3,1.6,.5,1) both}.juni.p-whistle .fx-tweet path{animation:juni-toot .42s ease-in-out infinite}',
    '.juni.p-map-point .j-arm-r .j-hand,.juni.p-map-point-l .j-arm-l .j-hand{animation:juni-jab 1.3s ease-in-out infinite}',
    '.juni-still .juni *,.juni-still.juni *{animation:none!important;transition:none!important}',
    '.juni-still .fx-confetti,.juni-still .p-summit .fx-sparkle,.juni-still.p-summit .fx-sparkle{display:none!important}@media (prefers-reduced-motion:reduce){.juni .fx-confetti{display:none!important}}',
    // the guide layer
    '.juni-layer{position:fixed;inset:0;z-index:var(--z-juni,36);pointer-events:none;contain:layout style}',
    '.juni-layer .juni-pos{position:absolute;left:0;top:0;will-change:transform;transition:opacity var(--dur,200ms) ease}',
    '.juni-layer .juni-flip{display:block;line-height:0}.juni-layer .juni-flip.is-left{transform:scaleX(-1)}',
    '.juni-layer.is-muted .juni-pos,.juni-layer.is-muted .juni-bubble,.juni-layer.is-hidden .juni-pos,.juni-layer.is-hidden .juni-bubble,.juni-layer .juni-pos.is-away{opacity:0;visibility:hidden}',
    '.juni-layer .juni-pos.is-off{display:none}',
    '.juni-bubble{position:absolute;left:0;top:0;max-width:min(260px,calc(100vw - 16px));padding:12px 16px;color:var(--juni-bubble-ink);font:var(--fw-semibold,600) var(--fs-body,14px)/1.35 var(--font-body,system-ui,sans-serif);text-align:center;opacity:0;visibility:hidden;transform-origin:var(--tail-x,30px) 100%}',
    '.juni-bubble.is-below{transform-origin:var(--tail-x,30px) 0}.juni-bubble.is-side{transform-origin:0 var(--tail-y,50%)}',
    '.juni-bubble.is-burst{padding:18px 26px;font-weight:700;letter-spacing:.01em}',
    '.juni-bubble>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:-1}',
    '.juni-bubble>svg path{fill:var(--juni-bubble-paper);stroke:var(--juni-bubble-ink);stroke-width:2.5px;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
    '.juni-bubble>p{position:relative;margin:0}',
    '.juni-bubble.is-on{opacity:1;visibility:visible;animation:juni-pop .32s cubic-bezier(.3,1.5,.5,1) both}',
    '.juni-still .juni-bubble.is-on{animation:none}',
    '.juni-flash{position:absolute;inset:0;background:var(--juni-beam);opacity:0;visibility:hidden}',
    '.juni-flash.is-on{visibility:visible;animation:juni-flash .6s ease-in both}',
    '@keyframes juni-flash{0%{opacity:0}70%{opacity:.35}100%{opacity:.9}}',
    '.juni-mute{position:absolute;left:var(--juni-mute-left,12px);bottom:var(--juni-mute-bottom,12px);pointer-events:auto;display:inline-flex;align-items:center;gap:6px;min-height:var(--hit,44px);padding:0 12px;border-radius:var(--radius-pill,999px);border:1px solid var(--line-strong);background:var(--scrim,var(--surface));color:var(--text);font:var(--fw-medium,500) var(--fs-small,12px)/1 var(--font-body,system-ui,sans-serif);cursor:pointer}',
    '.juni-mute:hover{background:var(--hover)}.juni-mute:focus-visible{outline:2px solid var(--focus);outline-offset:2px}',
    '.juni-mute svg{width:18px;height:18px}.juni-mute .slash{display:none}.juni-mute[aria-pressed="true"] .slash{display:inline}',
    '.juni-sr{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
    '@media (max-width:859.98px){.juni-layer{--juni-size:64px}.juni-mute{left:var(--juni-mute-left,76px);bottom:var(--juni-mute-bottom,8px);padding:0;width:var(--hit,44px);justify-content:center}.juni-mute .juni-mute-text{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.juni-bubble{font-size:var(--fs-small,12px);padding:9px 12px}}',
    '@media print{.juni-layer{display:none}}'
  ].join('\n')

  function ensureCss() {
    if (d.getElementById('juni-css')) return
    var st = d.createElement('style')
    st.id = 'juni-css'
    st.textContent = CSS
    ;(d.head || d.documentElement).appendChild(st)
  }

  /** A figure element (span.juni-fig > svg.juni) in the given pose. */
  function create(opts) {
    ensureCss()
    var holder = d.createElement('span')
    holder.className = 'juni-fig'
    var id = ++uid
    holder.innerHTML = '<svg class="juni-ground" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" aria-hidden="true" focusable="false"><defs><pattern id="jg' + id + '" width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="2.2" cy="2.2" r="1.1"/></pattern></defs><ellipse cx="80" cy="213" rx="36" ry="5.5" fill="url(#jg' + id + ')"/></svg>' + svgMarkup(id)
    setPose(holder, (opts && opts.pose) || 'idle', opts && opts.face)
    return holder
  }
  function svgOf(el) { return el && (el.tagName && el.tagName.toLowerCase() === 'svg' ? el : el.querySelector('svg.juni')) }
  function setPose(el, pose, face) {
    var svg = svgOf(el)
    if (!svg) return
    if (POSES.indexOf(pose) < 0) pose = 'idle'
    face = face || POSE_FACE[pose]
    var cls = svg.getAttribute('class').replace(/\b(p|face)-[a-z-]+\b/g, '').replace(/\s+/g, ' ').trim()
    svg.setAttribute('class', cls + ' p-' + pose + (FACES.indexOf(face) < 0 ? '' : ' face-' + face))
  }
  function poseOf(el) { var m = /\bp-([a-z-]+)/.exec((svgOf(el) || { getAttribute: function () { return '' } }).getAttribute('class') || ''); return m ? m[1] : null }

  w.Juni2D = { POSES: POSES, FACES: FACES, create: create, setPose: setPose, poseOf: poseOf, css: CSS }

  /* ---------------------------------------------------------------- the guide ---------------------------------------------------------------- */
  var C = null, LINES = { lines: {}, teleportHikes: [] }
  var local = null, session = null
  try { local = w.localStorage } catch (e) { /* blocked storage */ }
  try { session = w.sessionStorage } catch (e) { /* blocked storage */ }

  function loadScript(src) {
    return new Promise(function (res) {
      if (w.JuniCore) return res()
      var s = d.createElement('script')
      s.src = src
      s.onload = s.onerror = function () { res() }
      ;(d.head || d.documentElement).appendChild(s)
    })
  }
  function domReady() {
    return new Promise(function (res) { d.readyState === 'loading' ? d.addEventListener('DOMContentLoaded', function () { res() }, { once: true }) : res() })
  }
  var linesP = (w.fetch ? fetch(BASE + 'lines.json').then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null }) : Promise.resolve(null))
    .then(function (j) { if (j && j.lines) LINES = j })

  var S = {
    layer: null, pos: null, flip: null, fig: null, bubble: null, bubbleText: null, bubbleSvg: null, live: null, muteBtn: null, flash: null,
    anchor: null, anchorEl: null, side: 'auto', pose: 'auto', face: null, transient: false, shown: false, hidden: false, moving: false,
    x: 0, y: 0, bubbleTimer: 0, line: null, burst: false, raf: 0, nudges: {}, returning: false, teleporting: false,
    ro: null, io: null, retry: 0, spokeAt: 0, lastSay: null, down: false
  }
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : null
  function reduced() { return !!(mq && mq.matches) || d.documentElement.getAttribute('data-juni-motion') === 'reduce' }
  function muted() { return C ? C.isMuted(local) : false }
  function view() { return { w: w.innerWidth, h: w.innerHeight } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }

  function resolve(a) {
    if (!a) return null
    if (typeof a !== 'string') return a.isConnected ? a : null
    return d.querySelector('[data-juni="' + a.replace(/"/g, '') + '"]')
  }
  function rectOf(el) {
    if (!el) return null
    var r = el.getBoundingClientRect()
    return r.width || r.height ? r : null
  }
  function figSize() { return { w: S.pos.offsetWidth || 102, h: S.pos.offsetHeight || 140 } }

  function build() {
    ensureCss()
    var old = d.getElementById('juni-layer')
    if (old) old.remove()
    var L = d.createElement('div')
    L.id = 'juni-layer'
    L.className = 'juni-layer'
    L.innerHTML = '<div class="juni-flash" aria-hidden="true"></div>' +
      '<div class="juni-pos is-off" aria-hidden="true"><span class="juni-flip"></span></div>' +
      '<div class="juni-bubble" aria-hidden="true"><svg focusable="false"><path/></svg><p></p></div>' +
      '<div class="juni-sr" role="status" aria-live="polite"></div>' +
      '<button type="button" class="juni-mute" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M3 15.5c0-2 4-3.3 9-3.3s9 1.3 9 3.3-4 2.6-9 2.6-9-.6-9-2.6Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 13.2c0-4 2-7 4.5-7s4.5 3 4.5 7" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
      '<path class="slash" d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="juni-mute-text">Mute Juni</span></button>'
    d.body.appendChild(L)
    S.layer = L
    S.flash = L.querySelector('.juni-flash')
    S.pos = L.querySelector('.juni-pos')
    S.flip = L.querySelector('.juni-flip')
    S.fig = create({ pose: 'idle' })
    S.flip.appendChild(S.fig)
    S.bubble = L.querySelector('.juni-bubble')
    S.bubbleSvg = S.bubble.querySelector('svg')
    S.bubbleText = S.bubble.querySelector('p')
    S.live = L.querySelector('.juni-sr')
    S.muteBtn = L.querySelector('.juni-mute')
    S.muteBtn.addEventListener('click', function () { api.mute(!muted()) })
    syncMute()
    syncMotion()
  }

  function syncMute() {
    var m = muted()
    S.layer.classList.toggle('is-muted', m)
    S.muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false')
    if (m) hideBubble()
  }
  function syncMotion() { S.layer.classList.toggle('juni-still', reduced()) }

  function guidePose(p) { setPoseRaw(p, S.face); S.transient = false }
  function setPoseRaw(p, face) { Juni2D.setPose(S.fig, p, face) }
  function resolvePose(auto) { // 'map-point' holds the map in the hand away from the anchor and points with the other
    var p = S.pose === 'auto' ? auto : S.pose
    return p === 'map-point' && auto === 'point-l' ? 'map-point-l' : p
  }
  function place() {
    var el = S.anchorEl = S.anchorEl && S.anchorEl.isConnected ? S.anchorEl : resolve(S.anchor)
    return C.placeFigure(rectOf(el), figSize(), view(), S.side)
  }
  function applyPos(x, y) { S.x = x; S.y = y; S.pos.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)' }

  function layout() {
    S.raf = 0
    if (!S.layer || !S.shown || S.moving || S.teleporting) return
    var p = place()
    S.pos.classList.toggle('is-away', p.offscreen)
    if (p.offscreen) { if (!S.anchorEl) scheduleRetry(); hideBubble(true); return }
    applyPos(p.x, p.y)
    if (!S.transient) setPoseRaw(resolvePose(p.pose), S.face)
    positionBubble()
  }
  function schedule() { if (!S.raf && S.layer) S.raf = requestAnimationFrame(layout) }
  function scheduleRetry() {
    if (S.retry) return
    var tries = 0
    S.retry = setInterval(function () {
      if (++tries > 20 || resolve(S.anchor)) { clearInterval(S.retry); S.retry = 0; watch(); schedule() }
    }, 500)
  }

  function watch() {
    var el = resolve(S.anchor)
    var real = el && el.nodeType === 1 // an anchor may be a virtual {isConnected, getBoundingClientRect()} object
    if (S.ro) { S.ro.disconnect(); S.ro.observe(d.documentElement); if (real) S.ro.observe(el) }
    if (S.io) { S.io.disconnect(); if (real) S.io.observe(el) }
  }

  function showBubble(text, burst) {
    if (!S.bubble || muted() || S.hidden) return
    clearTimeout(S.bubbleTimer)
    S.bubbleText.textContent = text
    S.burst = !!burst
    S.bubble.classList.toggle('is-burst', S.burst)
    S.bubble.classList.remove('is-on')
    void S.bubble.offsetWidth // restart the pop
    S.bubble.classList.add('is-on')
    positionBubble()
    S.bubbleTimer = setTimeout(function () { hideBubble() }, C.readMs(text))
  }
  function hideBubble(keep) {
    if (!S.bubble) return
    S.bubble.classList.remove('is-on')
    if (!keep) clearTimeout(S.bubbleTimer)
  }
  function positionBubble() {
    if (!S.bubble.classList.contains('is-on')) return
    var b = { w: S.bubble.offsetWidth, h: S.bubble.offsetHeight }
    var f = figSize()
    var p = C.placeBubble({ x: S.x, y: S.y, w: f.w, h: f.h }, b, view(), 8, 16, S.bubblePref)
    S.bubble.style.left = Math.round(p.x) + 'px' // left/top, not transform: the pop animation owns transform
    S.bubble.style.top = Math.round(p.y) + 'px'
    S.bubble.classList.toggle('is-below', p.below)
    S.bubble.classList.toggle('is-side', !!p.side)
    S.bubble.style.setProperty('--tail-x', Math.round(p.tailX) + 'px')
    S.bubble.style.setProperty('--tail-y', Math.round(p.tailY || 0) + 'px')
    S.bubbleSvg.setAttribute('viewBox', '0 0 ' + b.w + ' ' + b.h)
    S.bubbleSvg.firstChild.setAttribute('d', C.bubblePath(b.w, b.h, p.tailX, p.below, S.burst ? 'burst' : 'round', 16, p.side ? p.tailY : undefined))
  }
  function announce(text) {
    S.live.textContent = ''
    setTimeout(function () { S.live.textContent = text }, 60)
  }

  // animations (Web Animations API; skipped with reduced motion)
  function anim(el, frames, opts) {
    if (!el.animate) return wait(0)
    var a = el.animate(frames, opts)
    return a.finished ? a.finished.catch(function () {}) : wait(opts.duration)
  }

  function arrive(enter, target) {
    var p = place()
    S.pos.classList.remove('is-off')
    S.pos.classList.toggle('is-away', p.offscreen)
    var wasShown = S.shown
    S.shown = true
    if (p.offscreen) { scheduleRetry(); return wait(0) }
    if (reduced() || enter === 'none' || (enter !== 'fall' && enter !== 'walk' && enter !== 'teleport')) {
      applyPos(p.x, p.y)
      return wait(0)
    }
    if (enter === 'walk' && wasShown) {
      var x0 = S.x, y0 = S.y, dist = Math.hypot(p.x - x0, p.y - y0)
      if (dist < 6) { applyPos(p.x, p.y); return wait(0) }
      S.moving = true
      S.transient = true
      setPoseRaw('walk')
      S.flip.classList.toggle('is-left', p.x < x0)
      hideBubble()
      return anim(S.pos, [{ transform: 'translate3d(' + x0 + 'px,' + y0 + 'px,0)' }, { transform: 'translate3d(' + p.x + 'px,' + p.y + 'px,0)' }],
        { duration: Math.max(350, Math.min(1500, dist * 2.2)), easing: 'linear' }).then(function () {
        S.moving = false
        S.flip.classList.remove('is-left')
        applyPos(p.x, p.y)
      })
    }
    // fall from above the window, then land
    applyPos(p.x, p.y)
    S.moving = true
    S.transient = true
    setPoseRaw('fall')
    var mover = S.flip
    return anim(mover, [{ transform: 'translateY(' + (-(p.y + figSize().h + 80)) + 'px)' }, { transform: 'translateY(0)' }],
      { duration: 720, easing: 'cubic-bezier(.45,0,.9,.6)' }).then(function () {
      setPoseRaw('land')
      return wait(760)
    }).then(function () { S.moving = false })
  }

  function stand(o) {
    o = o || {}
    if (o.anchor !== undefined) { S.anchor = o.anchor; S.anchorEl = null; watch() }
    if (o.side) S.side = o.side
    S.bubblePref = o.bubble || null // 'right': bubble beside her head instead of above it
    S.pose = o.pose || 'auto'
    S.face = o.face || null
    S.hidden = false
    S.layer.classList.remove('is-hidden')
    var enter = o.enter || (S.shown ? 'walk' : 'pop')
    return arrive(enter).then(function () {
      S.transient = false
      layout()
      if (o.say) return say(o.say, { once: o.once, burst: o.burst })
      return true
    })
  }

  function busy() { // never talk over typing or a slider drag
    var a = d.activeElement, t = a && a.tagName
    return S.down || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || !!(a && a.isContentEditable)
  }
  function say(id, o) {
    o = o || {}
    var entry = LINES && LINES.lines ? LINES.lines[id] : null
    if (!entry || muted()) return false
    var spoken = C.hasSaid(session, id)
    var again = spoken
    if (again && !o.force && (!C.canSpeakAgain(Date.now(), S.spokeAt) || busy())) return false // rate limit: one repeated line per 4 s
    var text = C.pickLine(entry, { seenBefore: S.returning, spokenThisSession: again, lastText: C.lastText(session, id) })
    if (!text) return false
    C.markSaid(session, id)
    C.setLastText(session, id, text)
    S.spokeAt = Date.now()
    if (!o.noRemember) S.lastSay = { id: id, o: o }
    var burst = o.burst != null ? o.burst : entry.burst === true
    if (S.shown && !S.hidden) showBubble(text, burst)
    if (entry.sr !== false && !o.silent) announce(text)
    return true
  }

  function point(target, o) {
    var el = resolve(target)
    var r = rectOf(el)
    if (!S.shown) return stand({ anchor: target, say: o && o.say })
    if (!r) return Promise.resolve(false)
    var f = figSize()
    var gx = Math.max(r.left - (S.x + f.w), S.x - r.right, 0), gy = Math.max(r.top - (S.y + f.h), S.y - r.bottom, 0)
    if (Math.hypot(gx, gy) > 40) return stand({ anchor: target, enter: 'walk', say: o && o.say, once: o && o.once }) // not beside it yet: walk over first
    var dx = (r.left + r.right) / 2 - (S.x + f.w / 2), dy = (r.top + r.bottom) / 2 - (S.y + f.h * 0.4)
    S.pose = -dy > Math.abs(dx) ? 'point-up' : dx < 0 ? 'point-l' : 'point-r'
    S.face = (o && o.face) || null
    guidePose(S.pose)
    if (o && o.say) say(o.say, o)
    return Promise.resolve(true)
  }

  var activity = ['pointerdown', 'keydown']
  function idleNudge(id, o) {
    o = o || {}
    var max = o.max == null ? 2 : o.max
    var after = o.afterMs == null ? [25000, 60000] : o.afterMs
    if (S.nudges[id]) S.nudges[id].cancel()
    var timer = 0, stopped = false
    function arm() { clearTimeout(timer); if (!stopped && C.canNudge(session, id, max)) timer = setTimeout(fire, C.nudgeDelay(after)) }
    function fire() {
      if (stopped) return
      if (muted() || S.hidden || d.hidden || !S.shown) return arm()
      C.countNudge(session, id)
      var before = S.pose
      var go = o.anchor ? stand({ anchor: o.anchor, pose: o.pose || 'wave' }) : Promise.resolve(guidePose(o.pose || 'wave'))
      go.then(function () {
        say(id, { once: false })
        setTimeout(function () { if (!stopped && S.pose === (o.pose || 'wave')) { S.pose = before; schedule() } }, 2600)
        S.pose = o.pose || 'wave'
      })
      arm()
    }
    function reset() { arm() }
    activity.forEach(function (t) { w.addEventListener(t, reset, { passive: true }) })
    var handle = { cancel: function () { stopped = true; clearTimeout(timer); activity.forEach(function (t) { w.removeEventListener(t, reset) }); if (S.nudges[id] === handle) delete S.nudges[id] } }
    S.nudges[id] = handle
    arm()
    return handle.cancel
  }

  function hide() {
    S.hidden = true
    if (S.layer) S.layer.classList.add('is-hidden')
    hideBubble()
  }

  function canTeleport(hikeId) {
    return !!C && C.canTeleport({ hikeId: hikeId, muted: muted(), reduced: reduced(), teleportHikes: LINES.teleportHikes })
  }
  function teleport(href, o) {
    o = o || {}
    if (S.teleporting) return Promise.resolve(true)
    S.teleporting = true
    try { session && session.setItem(C.KEYS.teleport, String(Date.now())) } catch (e) { /* storage blocked */ }
    var visible = S.shown && !S.hidden && !muted() && !S.pos.classList.contains('is-away')
    if (visible) { S.transient = true; setPoseRaw('hands-up') }
    say(o.lineId || 'hike.teleport', { once: false, force: true })
    return wait(o.holdMs == null ? 1300 : o.holdMs).then(function () {
      hideBubble()
      if (visible) setPoseRaw('teleport')
      S.flash.classList.add('is-on')
      return wait(600)
    }).then(function () {
      if (o.navigate !== false) w.location.assign(href)
      return true
    })
  }

  function replayAfterReturn(e) { // page restored from the back/forward cache: if nothing spoke meanwhile, say the last step once more (an `again` line).
    // hashchange and popstate are the app's own route changes: the new screen says its own step on mount, so replaying the old one would be wrong.
    if (!e.persisted) return
    var t0 = Date.now(), last = S.lastSay
    if (!last) return
    setTimeout(function () { if (!S.teleporting && (S.spokeAt || 0) < t0) say(last.id, Object.assign({}, last.o, { once: true, noRemember: true })) }, 900)
  }
  function resetAfterReturn() { // back/forward cache: undo a teleport or a half-done move
    S.teleporting = false
    S.moving = false
    S.transient = false
    if (S.flash) S.flash.classList.remove('is-on')
    if (S.flip) S.flip.classList.remove('is-left')
    if (S.layer) { syncMute(); syncMotion() }
    S.anchorEl = null
    watch()
    schedule()
  }

  function listen() {
    w.addEventListener('scroll', schedule, { passive: true, capture: true })
    w.addEventListener('resize', schedule, { passive: true })
    ;['pageshow', 'hashchange', 'popstate'].forEach(function (t) { w.addEventListener(t, resetAfterReturn) })
    w.addEventListener('pageshow', replayAfterReturn)
    w.addEventListener('storage', function (e) { if (e.key === C.KEYS.muted) syncMute() })
    if (mq) (mq.addEventListener ? mq.addEventListener('change', syncMotion) : mq.addListener(syncMotion))
    if (w.ResizeObserver) S.ro = new ResizeObserver(schedule)
    if (w.IntersectionObserver) S.io = new IntersectionObserver(schedule, { threshold: [0, 0.5, 1] })
    watch()
  }

  var api = {
    version: '1',
    isReady: false,
    ready: null,
    /** Stand next to an anchor (data-juni name or element). pose 'auto' points at it. enter 'fall' | 'walk' | 'pop' | 'none'. */
    stand: function (o) { return api.ready.then(function () { return stand(o) }) },
    moveTo: function (anchor, o) { return api.ready.then(function () { return stand(Object.assign({}, o, { anchor: anchor, enter: 'walk' })) }) },
    point: function (target, o) { return api.ready.then(function () { return point(target, o) }) },
    say: function (id, o) { return api.ready.then(function () { return say(id, o) }) },
    /** pose(name, {face}): face overrides the pose's own face (Juni2D.FACES) until the next pose or stand. */
    pose: function (p, o) { return api.ready.then(function () { S.pose = p; S.face = (o && o.face) || null; guidePose(p === 'auto' ? 'idle' : p); schedule() }) },
    idleNudge: function (id, o) {
      var cancelled = false, cancel = null
      api.ready.then(function () { if (!cancelled) cancel = idleNudge(id, o) })
      return function () { cancelled = true; if (cancel) cancel() }
    },
    hide: function () { return api.ready.then(hide) },
    canTeleport: canTeleport,
    teleport: function (href, o) { return api.ready.then(function () { return teleport(href, o) }) },
    mute: function (on) { return api.ready.then(function () { C.setMuted(local, !!on); syncMute(); if (on) announce('Juni muted'); schedule() }) },
    isMuted: function () { return muted() },
    /** Re-place her now (call every frame while a virtual anchor moves, e.g. a walk along a drawn line). */
    relayout: function () { schedule() },
    refresh: function () { return api.ready.then(resetAfterReturn) },
    lines: function () { return LINES }
  }
  api.ready = Promise.all([loadScript(BASE + 'guide-core.js'), linesP, domReady()]).then(function () {
    C = w.JuniCore
    if (!C) throw new Error('Juni: guide-core.js did not load')
    S.returning = C.visit(local)
    w.addEventListener('pointerdown', function () { S.down = true }, { passive: true, capture: true })
    w.addEventListener('pointerup', function () { S.down = false }, { passive: true, capture: true })
    w.addEventListener('pointercancel', function () { S.down = false }, { passive: true, capture: true })
    build()
    listen()
    api.isReady = true
    w.dispatchEvent(new Event('juni:ready'))
  })
  api.ready.catch(function (e) { if (w.console) console.warn(e) })
  w.JuniGuide = api
})()
