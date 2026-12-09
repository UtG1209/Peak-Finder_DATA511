/* Juni on the random selector: thinks while the ring spins, jumps for joy (summit) and points at Open this hike when it lands.
   Only watches the page (body.spinning, #year hidden); it never touches the spin logic. */
(function () {
  var year = document.getElementById('year'), nudge = null, thinking = false, landT = 0
  function G() { return window.JuniGuide }
  function stopNudge() { if (nudge) { nudge(); nudge = null } } // idleNudge returns its cancel function
  // Where she thinks while the ring spins: a virtual anchor, so neither she nor her bubble covers the dial or a tile title.
  // Desktop: the gutter right of the dial, level with its top (bubble above and to the left, over the empty top). Phone: the free band of the header.
  function spinAnchor() {
    return { isConnected: true, getBoundingClientRect: function () {
      var wide = window.innerWidth > 860, box = document.getElementById('ringBox').getBoundingClientRect()
      if (!wide) return { left: 84, right: 84, top: 62, bottom: 116, width: 1, height: 54 }
      var R = box.width * 300 / 740, cx = box.left + box.width / 2, cy = box.top + box.height / 2
      return { left: cx + R, right: cx + R, top: cy - R, bottom: cy - R + 68, width: 1, height: 68 }
    } }
  }
  function onBody() {
    var sp = document.body.classList.contains('spinning'), g = G()
    if (!g || sp === thinking) return
    thinking = sp
    if (sp) { stopNudge(); clearTimeout(landT); g.stand({ anchor: spinAnchor(), pose: 'think', say: 'random.spin', side: 'near-right', bubble: window.innerWidth > 860 ? 'above-left' : null, enter: 'none' }) }
  }
  function onYear() {
    var g = G(); stopNudge(); clearTimeout(landT)
    if (!g || year.hidden) return
    // the photo zoom moves the layout for ~1 s: stand next to the button once it has settled
    landT = setTimeout(function () {
      if (year.hidden) return
      // desktop: below the buttons, bubble to her right (clear of the verdict and the dial); phone: docked, beside the Open button
      var wide = window.innerWidth > 860, spot = wide ? 'actions' : 'open-hike'
      g.stand({ anchor: spot, pose: 'summit', say: 'random.landed', side: wide ? 'below' : 'right', bubble: 'right', enter: 'walk' })
      landT = setTimeout(function () { g.pose('auto') }, 2200) // a summit jump with confetti, then point at the button
      nudge = g.idleNudge('random.nudge', { max: 1, anchor: spot })
    }, 1100)
  }
  function start() {
    new MutationObserver(onBody).observe(document.body, { attributes: true, attributeFilter: ['class'] })
    new MutationObserver(onYear).observe(year, { attributes: true, attributeFilter: ['hidden'] })
    window.addEventListener('pagehide', stopNudge)
  }
  function inject() {
    var s = document.createElement('script'); s.src = '../../juni/juni2d.js'; s.onload = function () { if (window.JuniGuide) start() }
    document.body.appendChild(s)
  }
  if (document.readyState === 'complete') setTimeout(inject, 600)
  else addEventListener('load', function () { setTimeout(inject, 600) })
})()
