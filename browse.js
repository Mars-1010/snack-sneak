const play = require('./project/play')
const element = (s) => document.querySelector(s),
  canvas = element('canvas')
const vol = { bgm: 0.36, flip: 0.56, bite: 0.8, win: 0.68, alert: 0.75, caught: 0.76 },
  tracks = {},
  buf = {},
  make = (n) => {
    let a = new Audio('assets/' + n + '.mp3?v=4')
    a.preload = 'auto'
    a.volume = vol[n]
    a.setAttribute('playsinline', '')
    a.loop = n === 'bgm'
    tracks[n] = a
    return a
  }
let ctx,
  started = false,
  active = false,
  liveSound = new Set()
Object.keys(vol).forEach(make)
function unlock() {
  if (!started) {
    started = true
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC()
      // Some mobile browsers ignore HTMLMediaElement.volume. Route the same
      // track through a gain node without waiting for it to download or decode.
      try {
        const a = tracks.bgm
        if (
          ctx.createMediaElementSource &&
          (location.protocol !== 'file:' || a.src.startsWith('data:'))
        ) {
          const g = ctx.createGain()
          g.gain.value = vol.bgm
          g.connect(ctx.destination)
          ctx.createMediaElementSource(a).connect(g)
          a.volume = 1
        }
      } catch (e) {}
      for (const k in tracks)
        if (k !== 'bgm')
          fetch(tracks[k].src)
            .then((r) => r.arrayBuffer())
            .then((b) => ctx.decodeAudioData(b, (buffer) => (buf[k] = buffer)))
            .catch(() => {})
    } catch (e) {}
  }
  if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted'))
    ctx.resume().catch(() => {})
}
function sound(k) {
  if (buf[k] && ctx && ctx.state === 'running') {
    let src = ctx.createBufferSource(),
      g = ctx.createGain()
    src.buffer = buf[k]
    g.gain.value = vol[k]
    src.connect(g)
    g.connect(ctx.destination)
    liveSound.add(src)
    src.onended = () => liveSound.delete(src)
    src.start()
    return
  }
  const a = tracks[k]
  a.currentTime = 0
  a.play().catch(() => {})
}
function silence() {
  liveSound.forEach((n) => {
    try {
      n.stop()
    } catch (e) {}
  })
  liveSound.clear()
  Object.keys(tracks).forEach((k) => {
    if (k !== 'bgm') tracks[k].pause()
  })
}
function music(on) {
  active = !!on
  const a = tracks.bgm
  if (active) {
    a.play().catch(() => {
      if (active)
        canvas.addEventListener(
          'pointerdown',
          () => {
            if (active) a.play().catch(() => {})
          },
          { once: true }
        )
    })
  } else a.pause()
}
function get(k) {
  try {
    return JSON.parse(localStorage.getItem('jd.snack.' + k))
  } catch {
    return null
  }
}
function set(k, v) {
  try {
    localStorage.setItem('jd.snack.' + k, JSON.stringify(v))
  } catch {}
}
function size() {
  const css = getComputedStyle(document.documentElement)
  const top = parseFloat(css.getPropertyValue('--st')) || 0,
    bt = parseFloat(css.getPropertyValue('--sb')) || 0
  return {
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    top,
    bottom: bt,
    dpr: devicePixelRatio,
  }
}
const panel = element('dialog'),
  pic = element('#photo'),
  addr = element('#url'),
  copy = element('#copy'),
  save = element('#save')
async function share(m) {
  const link = new URL(location.pathname, location.origin)
  if (m.lesson) {
    link.searchParams.set('desk', m.desk)
    link.searchParams.set('lesson', m.lesson)
    if (m.gear) link.searchParams.set('gear', m.gear)
  } else {
    link.searchParams.set('seed', m.seed)
    if (m.beat !== null) link.searchParams.set('beat', m.beat)
  }
  addr.value = link.href
  copy.textContent = '复制链接'
  element('h2').textContent = m.lesson
    ? '叫同桌来清盘'
    : m.beat === null
      ? '叫同桌来偷吃'
      : '我的偷吃战绩'
  pic.hidden = true
  save.hidden = true
  element('dialog p').textContent = '长按图片保存，发给同桌扫码接招。'
  if (typeof panel.showModal === 'function') panel.showModal()
  else {
    panel.setAttribute('open', '')
    panel.classList.add('fallback')
  }
  try {
    const im = new Image()
    im.src = 'assets/share.jpg'
    if (im.decode) await im.decode()
    else
      await new Promise((resolve, reject) => {
        im.onload = resolve
        im.onerror = reject
      })
    const grid = window.challengeQR(link.href),
      c = document.createElement('canvas'),
      g = c.getContext('2d')
    c.width = 900
    c.height = 1060
    const rect = (x, y, w, h, color) => {
      g.fillStyle = color
      g.fillRect(x, y, w, h)
    }
    rect(0, 0, 900, 1060, '#fff8e8')
    g.drawImage(im, 0, 0, 900, 720)
    for (let i = 0; i < 24; i++) {
      rect(0, 730 + i * 35, 900, 1.5, '#acd2ef77')
      rect(i * 40, 720, 1.5, 340, '#acd2ef77')
    }
    function label(t, size, color, y) {
      g.font = '900 ' + size + 'px sans-serif'
      g.fillStyle = g.strokeStyle = color
      g.lineWidth = 1.6
      g.fillText(t, 45, y, 480)
      g.strokeText(t, 45, y, 480)
    }
    label(
      m.lesson ? '第 ' + m.lesson + ' 课' : m.beat === null ? '猫一回头' : '上课偷吃了',
      54,
      '#241e2b',
      816
    )
    label(
      m.lesson ? '这桌你来！' : m.beat === null ? '马上松手！' : m.beat + ' 分',
      77,
      '#dc362d',
      912
    )
    label('长按扫码，同一局你来试试', 35, '#241e2b', 1001)
    const cell = Math.floor(320 / (grid.length + 8)),
      side = (grid.length + 8) * cell,
      x = 720 - Math.floor(side / 2),
      y = 890 - Math.floor(side / 2)
    rect(x, y, side, side, '#fff')
    grid.forEach((row, j) =>
      row.forEach((v, i) => {
        if (v) rect(x + (i + 4) * cell, y + (j + 4) * cell, cell, cell, '#121221')
      })
    )
    pic.src = save.href = c.toDataURL()
    pic.hidden = save.hidden = false
  } catch (e) {
    element('dialog p').textContent = '复制下面的链接，叫同桌来试试。'
  }
}
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(addr.value)
    copy.textContent = '复制好了'
  } catch {
    addr.focus()
    addr.select()
    addr.setSelectionRange(0, addr.value.length)
    copy.textContent = '长按复制'
  }
}
addr.onclick = () => {
  addr.select()
  addr.setSelectionRange(0, addr.value.length)
}
function closeShare() {
  if (typeof panel.close === 'function') panel.close()
  else panel.removeAttribute('open')
}
element('#close').onclick = closeShare
panel.onclick = (e) => {
  if (e.target === panel) {
    const r = panel.getBoundingClientRect()
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
      closeShare()
  }
}
const scene = play({
  canvas,
  wide: true,
  image: () => new Image(),
  size,
  path: '',
  query: Object.fromEntries(new URLSearchParams(location.search)),
  now: () => performance.now(),
  frame: (f) => requestAnimationFrame(f),
  cancel: (i) => cancelAnimationFrame(i),
  get,
  set,
  unlock,
  music,
  sound,
  silence,
  share,
  buzz() {},
})
if (window.PointerEvent) {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    scene.down(e.clientX, e.clientY, e.pointerId)
  })
  for (let n of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(n, (e) =>
      scene.release(e.clientX, e.clientY, e.pointerId, n !== 'pointerup')
    )
} else {
  for (let n of ['touchstart', 'touchcancel', 'touchend'])
    canvas.addEventListener(
      n,
      (e) => {
        e.preventDefault()
        for (const t of e.changedTouches) {
          if (n === 'touchstart') scene.down(t.clientX, t.clientY, t.identifier)
          else scene.release(t.clientX, t.clientY, t.identifier, n === 'touchcancel')
        }
      },
      { passive: false }
    )
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (!panel.open && !e.repeat && [' ', 'Enter', 'Escape', 'r'].includes(e.key)) {
    e.preventDefault()
    scene.key(e.key, true)
  }
})
window.addEventListener('keyup', (e) => {
  if (!panel.open) scene.key(e.key, false)
})
window.addEventListener('resize', scene.resize)
window.addEventListener('pagehide', scene.hide)
window.addEventListener('pageshow', () => scene.show())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) scene.hide()
  else scene.show()
})
window.addEventListener('blur', scene.hide)
window.addEventListener('focus', () => scene.show())
