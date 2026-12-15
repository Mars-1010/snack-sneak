'use strict'
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm')
const root = path.resolve(__dirname, 'project'),
  { Round, orderOf, makeSpots, schedule } = require(path.join(root, 'round.js')),
  init = require(path.join(root, 'play.js'))
const src = (n) => fs.readFileSync(path.join(root, n))
let count = 0,
  fail = 0
function test(name, fn) {
  try {
    fn()
    count++
    console.log('PASS ' + name)
  } catch (e) {
    fail++
    console.error('FAIL ' + name + ' ' + e.stack)
  }
}
function fill(r) {
  for (const k of r.needed) {
    const o = r.food.find((v) => !v.gone && v.k === k)
    assert(o)
    assert(r.choose(o))
    assert(!r.choose(o))
  }
  assert(r.ready)
}
function haveAll(arr, req) {
  const keys = arr.filter((x) => !x.gone).map((v) => v.k)
  for (const k of req) {
    const i = keys.indexOf(k)
    assert(i >= 0)
    keys.splice(i, 1)
  }
}
test('config, files and native image dimensions', () => {
  assert.equal(JSON.parse(src('project.config.json')).compileType, 'game')
  assert.equal(JSON.parse(src('game.json')).deviceOrientation, 'portrait')
  for (const [s, rows] of Object.entries({ idle: 6, turn: 3, teach: 5, caught: 3 })) {
    const f = src('assets/' + s + '.png')
    assert.equal(f.readUInt32BE(16) % 4, 0)
    assert.equal(f.readUInt32BE(20) % rows, 0)
  }
  for (let i = 0; i < 8; i++) {
    const png = src('assets/f' + i + '.png')
    assert(png.readUInt32BE(16) > 0)
  }
  for (const k of ['bite', 'flip', 'alert', 'caught', 'win', 'bgm'])
    assert(src('assets/' + k + '.mp3').length > 256)
})
test('9600 generated boards have complete reachable orders and legal positions', () => {
  for (let seed = 1; seed <= 400; seed++) {
    for (let round = 0; round < 24; round++) {
      let order = orderOf(seed, round),
        spots = makeSpots(order, seed, round, 0)
      haveAll(spots, order)
      assert.equal(spots.length, round < 2 ? 15 : 20)
      assert.equal(new Set(spots.map((x) => x.id)).size, spots.length)
      for (const x of spots) {
        assert(x.x >= 10 && x.x < 380 && x.y > 0 && x.y < 1)
        assert(x.k >= 0 && x.k <= 7)
        assert(Number.isInteger(x.k))
      }
    }
  }
})
test('shuffle cooldown, preserves partial orders and no double-pick', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const r = new Round(seed)
    const old = r.food.find((v) => r.needed.includes(v.k))
    assert(r.choose(old))
    assert(!r.choose(old))
    assert(r.shuffle())
    assert(!r.shuffle())
    haveAll(r.food, r.needed)
    assert(!r.choose(old))
    r.advance(649)
    assert(!r.shuffle())
    r.advance(1)
    assert(r.shuffle())
    haveAll(r.food, r.needed)
    fill(r)
    assert(!r.shuffle())
  }
})
test('bad pick / 399 + 1 ms bite boundary / one order / capped combo', () => {
  const r = new Round(1)
  r.down()
  assert(!r.held)
  assert(!r.choose(r.food.find((v) => !r.order.includes(v.k))))
  fill(r)
  r.down()
  r.advance(399)
  assert.equal(r.score, 0)
  r.up()
  r.advance(12)
  r.down()
  r.advance(1)
  assert.equal(r.score, 10)
  r.advance(800)
  assert.equal(r.score, 50)
  assert.equal(r.meals, 1)
  assert(!r.held)
  assert.equal(r.mouth, 0)
  r.advance(100)
  assert.equal(r.score, 50)
  fill(r)
  r.down()
  r.advance(1200)
  assert.equal(r.score, 120)
  const s = new Round(1)
  for (let i = 1; i <= 7; i++) {
    while (s.moment.name !== 'teach' || s.moment.end - s.time < 1200)
      s.advance(s.moment.end - s.time)
    fill(s)
    s.down()
    s.advance(1200)
    assert.equal(s.meals, i)
  }
  assert.equal(s.score, 7 * 30 + 20 * (1 + 2 + 3 + 4 + 5 + 5 + 5))
})
test('release at 5279 safe / watch at 5280 caught / reprieve 1340 / second catch ends', () => {
  let r = new Round(1)
  fill(r)
  r.advance(5000)
  r.down()
  r.advance(279)
  r.up()
  r.advance(1)
  assert.equal(r.strikes, 0)
  assert.equal(r.moment.name, 'watch')
  r.down()
  assert.equal(r.strikes, 1)
  r.advance(1339)
  assert.equal(r.time, 5280)
  assert.equal(r.frozen, 1)
  r.advance(1)
  assert.equal(r.frozen, 0)
  r.down()
  assert.equal(r.strikes, 2)
  r.advance(1340)
  assert.equal(r.end, 'caught')
  const saved = JSON.stringify(r)
  r.advance(50000)
  r.down()
  assert.equal(JSON.stringify(r), saved)
  r = new Round(1)
  fill(r)
  r.advance(5000)
  r.down()
  r.advance(280)
  assert.equal(r.strikes, 1)
  assert.equal(r.mouth, 280)
  assert.equal(r.score, 0)
})
test('same seed same warning/bluff schedule, board & 30s bell independent of stepping', () => {
  for (const seed of [1, 2, 4, 37, 137, 2525, 10101, 2147483646]) {
    const a = new Round(seed),
      b = new Round(seed)
    assert.deepEqual(a.food, b.food)
    assert.deepEqual(a.events, b.events)
    const ts = schedule(seed)
    assert(ts.some((t) => t.bluff > 0))
    assert(ts[ts.length - 1].end >= 30000)
    for (let t = 1; t < ts.length; t++) assert.equal(ts[t - 1].end, ts[t].from)
    fill(a)
    fill(b)
    a.down()
    b.down()
    a.advance(29999)
    for (let t = 0; t < 29999; t += 17) b.advance(Math.min(17, 29999 - t))
    assert.equal(a.end, null)
    assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)))
    a.advance(1)
    b.advance(15001)
    assert.equal(a.end, 'bell')
    assert.equal(b.time, 30000)
    assert.equal(a.score, b.score)
  }
})
function native(opts = {}) {
  let now = 100,
    cb,
    app,
    hidden = false
  const media = [],
    storage = opts.storage || {},
    hooks = {},
    invites = [],
    modals = [],
    logs = []
  let imageFail = !!opts.failOnce
  const c = new Proxy(
    {
      measureText: (t) => ({ width: t.length * 15 }),
      drawImage: (img, ...args) => {
        assert(img.width)
        assert(args.every(Number.isFinite))
      },
      fillText: (t) => logs.push(t),
    },
    {
      get(o, k) {
        return k in o
          ? o[k]
          : (...args) => {
              for (const v of args)
                if (typeof v === 'number') assert(Number.isFinite(v), k + ' invalid geometry')
            }
      },
    }
  )
  const canvas = {
      getContext: (k) => {
        assert.equal(k, '2d')
        return c
      },
    },
    info = opts.info || {
      windowWidth: 390,
      windowHeight: 844,
      safeArea: { top: 47, bottom: 810 },
      pixelRatio: 3,
    }
  const wx = {
    createCanvas: () => canvas,
    createImage: () => ({
      set src(v) {
        if (imageFail && v.endsWith('f3.png')) {
          imageFail = false
          this.onerror()
          return
        }
        const f = src(v)
        this.width = v.endsWith('.png') ? f.readUInt32BE(16) : 760
        this.height = v.endsWith('.png') ? f.readUInt32BE(20) : 1440
        this.onload()
      },
    }),
    getWindowInfo: opts.fallback ? undefined : () => info,
    getSystemInfoSync: () => info,
    getMenuButtonBoundingClientRect: () => ({ bottom: opts.fallback ? 0 : 85 }),
    getLaunchOptionsSync: () => ({ query: opts.query || { seed: '239', beat: '70' } }),
    createInnerAudioContext() {
      let m = {
        plays: 0,
        play() {
          this.plays++
          this.active = true
          assert(src(this.src).length)
        },
        pause() {
          this.active = false
        },
        stop() {
          this.active = false
        },
        onError() {},
      }
      media.push(m)
      return m
    },
    setStorageSync(k, v) {
      storage[k] = v
    },
    getStorageSync(k) {
      return storage[k]
    },
    vibrateShort() {},
    showShareMenu() {},
    showModal(o) {
      modals.push(o)
    },
    shareAppMessage(o) {
      assert(src(o.imageUrl).length > 0)
      invites.push(o)
    },
  }
  for (const k of [
    'onShow',
    'onHide',
    'onTouchStart',
    'onTouchEnd',
    'onTouchCancel',
    'onAudioInterruptionBegin',
    'onAudioInterruptionEnd',
    'onShareAppMessage',
    'onWindowResize',
  ])
    wx[k] = (fn) => (hooks[k] = fn)
  vm.runInNewContext(src('game.js').toString(), {
    wx,
    require: (k) => {
      assert.equal(k, './play')
      return (api) => (app = init(api))
    },
    Date: { now: () => now },
    requestAnimationFrame: (f) => {
      cb = f
      return 1
    },
    cancelAnimationFrame: () => {},
  })
  const state = () => app.inspect(),
    adv = (ms) => {
      now += ms
      cb()
    },
    point = (x, y) => {
      const st = state()
      return { clientX: st.X + x * st.S, clientY: st.Y + y * st.S }
    },
    button = (id) => {
      let b = state().buttons.find((k) => k.id === id)
      assert(b, 'button ' + id)
      return point(b.x + b.w / 2, b.y + b.h / 2)
    }
  function fire(event, pt, id = 5) {
    hooks[event]({ changedTouches: [{ identifier: id, ...pt }] })
  }
  function tap(pos, id = 5) {
    const p = typeof pos === 'string' ? button(pos) : pos
    fire('onTouchStart', p, id)
    fire('onTouchEnd', p, id)
  }
  function pick() {
    const s = state(),
      r = s.round
    for (const k of r.needed) {
      const piece = r.food.find((f) => f.k === k && !f.gone)
      tap(point(piece.x, s.worldH * 0.462 + 11 + (s.worldH * 0.337 - 22) * piece.y))
    }
    assert(r.ready)
  }
  return {
    state,
    adv,
    point,
    button,
    fire,
    tap,
    pick,
    hooks,
    storage,
    canvas,
    media,
    logs,
    invites,
    modals,
    get app() {
      return app
    },
  }
}
const courseLink = { desk: '1987', lesson: '30', gear: '12' },
  timedLink = { seed: '239', beat: '600' }
test('cold launches accept both cards once and ignore the original query after switching to the campaign', () => {
  for (const query of [courseLink, timedLink]) {
    const e = native({ query })
    e.hooks.onShow({ query })
    e.adv(20)
    assert(e.logs.includes(query.lesson ? '同桌的第 30 课' : '同桌拿了 600 分'))
    e.tap('learn')
    const main = e.state().round
    e.hooks.onHide()
    e.hooks.onShow({ query: { ...query, unrelated: 'ignored' } })
    e.adv(30)
    assert.equal(e.modals.length, 0)
    assert.equal(e.state().round, main)
    assert.equal(main.stage, 1)
    e.app.quit()
  }
})
test('hot launches switch only after consent, preserve campaign and route touches to the new board', () => {
  for (const query of [courseLink, timedLink]) {
    const e = native({ query: {} })
    e.tap('start')
    e.tap('piece0')
    e.adv(100)
    const old = e.state().round,
      before = JSON.stringify(e.storage)
    e.hooks.onHide()
    e.hooks.onShow({ query })
    e.hooks.onShow({ query })
    e.adv(20)
    assert.equal(e.modals.length, 1)
    assert(e.state().paused)
    assert.equal(e.state().round, old)
    const modal = e.modals[0]
    assert.equal(modal.confirmText, '接新挑战')
    assert.equal(modal.cancelText, '保留本局')
    modal.success({ confirm: true })
    e.adv(20)
    assert.equal(e.state().mode, 'home')
    assert(e.logs.includes(query.lesson ? '同桌的第 30 课' : '同桌拿了 600 分'))
    e.tap('start')
    e.adv(33)
    const r = e.state().round
    if (query.lesson) {
      assert.equal(r.stage, 30)
      assert.deepEqual(r.cards, ['speed', 'pocket'])
      assert(e.state().practice)
    } else {
      assert.equal(r.seed, 239)
      e.pick()
      assert(r.ready)
    }
    e.hooks.onShow({ query })
    modal.success({ confirm: true })
    e.hooks.onWindowResize()
    assert.equal(e.state().round, r)
    assert.equal(e.modals.length, 1)
    assert.equal(JSON.stringify(e.storage), before)
    e.app.quit()
  }
})
test('declining, stale confirmations and invalid invite fields cannot overwrite the current round', () => {
  const e = native({ query: { seed: '239', beat: '70' } })
  e.tap('start')
  e.pick()
  e.adv(260)
  const old = e.state().round
  e.hooks.onShow({ query: { desk: '0', lesson: '30' } })
  assert(!e.modals.length)
  e.hooks.onShow({ query: timedLink })
  e.adv(50)
  assert.equal(e.modals.length, 1)
  const m = e.modals[0]
  m.success({ cancel: true })
  m.success({ confirm: true })
  e.hooks.onShow({ query: timedLink })
  e.hooks.onShow({ query: { seed: '239', beat: '70' } })
  assert.equal(e.modals.length, 1)
  assert.equal(e.state().round, old)
  assert.equal(old.time, 260)
  assert(old.ready)
  e.tap('resume')
  e.adv(50)
  assert.equal(old.time, 310)
  e.hooks.onHide()
  e.hooks.onShow({ query: courseLink })
  assert.equal(e.modals.length, 2)
  e.hooks.onHide()
  e.modals[1].success({ confirm: true })
  e.hooks.onShow({})
  e.adv(20)
  assert.equal(e.state().round, old)
  assert(e.state().paused)
  e.hooks.onShow({ query: courseLink })
  e.modals[2].fail()
  e.adv(5)
  e.tap('resume')
  e.adv(100)
  assert.equal(e.state().round, old)
  assert.equal(old.time, 410)
  e.app.quit()
})
test('native adapter and real renderer on 4 window sizes, help/retry/audio/touch/cancel/share', () => {
  for (const dims of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    const [windowWidth, windowHeight] = dims,
      e = native({
        info: { windowWidth, windowHeight, pixelRatio: 3 },
        fallback: windowWidth === 320,
        failOnce: true,
      })
    assert.equal(e.state().mode, 'loading')
    e.tap('retry')
    assert.equal(e.state().mode, 'home')
    e.tap('help')
    assert.equal(e.state().mode, 'help')
    e.tap('close')
    e.tap('share')
    assert.equal(e.invites[0].query, 'seed=239')
    e.tap('start')
    assert(e.media.find((x) => x.loop && x.active))
    e.tap('audio')
    assert.equal(e.state().soundMode, 'fx')
    assert(!e.media.some((x) => x.loop && x.active))
    e.tap('audio')
    assert(e.media.every((x) => !x.active))
    e.tap('audio')
    assert(e.media.some((x) => x.loop && x.active))
    e.pick()
    const pt = e.button('eat')
    e.fire('onTouchStart', pt)
    e.adv(380)
    e.fire('onTouchEnd', pt, 9)
    assert(e.state().round.held)
    e.adv(20)
    e.fire('onTouchCancel', pt)
    assert(!e.state().round.held)
    assert.equal(e.state().round.score, 10)
    e.fire('onTouchStart', pt)
    e.adv(800)
    e.fire('onTouchEnd', pt)
    assert.equal(e.state().round.score, 50)
    e.hooks.onWindowResize()
    e.adv(10)
    assert.equal(e.canvas.width, Math.round(windowWidth * 2.75))
    e.app.quit()
  }
})
test('sound modes persist, never restart music in effects-only, and respect legacy mute', () => {
  const storage = { judeng_snack_quiet: true }
  const open = () => native({ query: {}, storage })
  let e = open()
  assert.equal(e.state().soundMode, 'off')
  e.tap('start')
  assert(!e.media.some((m) => m.active))
  e.tap('audio')
  assert.equal(e.state().soundMode, 'all')
  assert(e.logs.includes('音乐和音效已开启'))
  assert(e.media.some((m) => m.loop && m.active && m.volume === 0.36))
  e.adv(50)
  e.tap('audio')
  assert(e.logs.includes('只留音效'))
  assert(e.logs.includes('音效'))
  assert(!e.media.some((m) => m.loop && m.active))
  assert(e.media.some((m) => !m.loop && m.active))
  e.app.quit()
  e = open()
  assert.equal(e.state().soundMode, 'fx')
  e.tap('start')
  assert(!e.media.some((m) => m.loop && m.active))
  assert(e.media.some((m) => !m.loop && m.active))
  e.hooks.onHide()
  assert(!e.media.some((m) => m.active))
  e.hooks.onShow({})
  e.adv(32)
  e.tap('resume')
  assert(!e.media.some((m) => m.loop && m.active))
  e.tap('audio')
  assert(e.logs.includes('全部静音'))
  assert(!e.media.some((m) => m.active))
  e.adv(50)
  e.tap('piece0')
  assert(!e.media.some((m) => m.active))
  e.app.quit()
  e = open()
  assert.equal(e.state().soundMode, 'off')
  e.tap('audio')
  assert.equal(e.state().soundMode, 'all')
  e.app.quit()
  e = open()
  assert.equal(e.state().soundMode, 'all')
  e.app.quit()
})
test('play a single success sound when final bite also clears the lesson', () => {
  const e = native({ query: {} })
  e.tap('start')
  const r = e.state().round
  const wins = () =>
    e.media.filter((m) => m.src.endsWith('win.mp3')).reduce((n, m) => n + m.plays, 0)
  for (const k of new Set(r.stacks.flat()))
    for (let i = 0; i < 3; i++) {
      e.adv(60)
      const p = r.stacks.findIndex((a) => a.at(-1) === k)
      assert(p >= 0)
      e.tap('piece' + p)
    }
  assert.equal(r.queue.length, 2)
  assert.equal(wins(), 2)
  e.fire('onTouchStart', e.button('eat'))
  for (let i = 0; i < 6; i++) e.adv(r.biteMs)
  assert.equal(e.state().mode, 'result')
  assert.equal(wins(), 4)
  e.app.quit()
})
test('web audio uses one music gain node, with volume fallback and no auto-play', () => {
  for (const webAudio of [false, true]) {
    let api
    const media = [],
      nodes = []
    class Audio {
      constructor(src) {
        this.src = src
        media.push(this)
      }
      play() {
        this.active = true
        return Promise.resolve()
      }
      pause() {
        this.active = false
      }
      setAttribute() {}
    }
    class AudioContext {
      constructor() {
        this.state = 'running'
        this.destination = {}
      }
      createGain() {
        return { gain: {}, connect() {} }
      }
      createMediaElementSource(a) {
        return { connect: (g) => nodes.push({ a, g }) }
      }
    }
    const el = { addEventListener() {} }
    const env = {
      require: (k) => {
        assert.equal(k, './project/play')
        return (a) => {
          api = a
          return {}
        }
      },
      Audio,
      document: { querySelector: () => el, addEventListener() {} },
      URLSearchParams,
      location: { protocol: 'https:', search: '' },
      window: { AudioContext: webAudio ? AudioContext : undefined, addEventListener() {} },
      fetch: () => new Promise(() => {}),
    }
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'browse.js'), 'utf8'), env)
    const music = media.find((a) => a.loop)
    assert(music)
    assert(!music.active)
    api.unlock()
    api.unlock()
    assert.equal(nodes.length, Number(webAudio))
    assert(!music.active)
    if (webAudio) assert.equal(nodes[0].a, music)
    assert.equal(music.volume * (webAudio ? nodes[0].g.gain.value : 1), 0.36)
    api.music(true)
    assert(music.active)
    api.music(false)
    assert(!music.active)
    api.sound('bite')
    assert(media.some((m) => m.active && !m.loop))
    api.silence()
    assert(!media.some((m) => m.active))
  }
})
test('native hide/show/interruption/long frame pause and end sharing', () => {
  const e = native()
  e.tap('start')
  e.pick()
  let pt = e.button('eat')
  e.fire('onTouchStart', pt)
  e.adv(401)
  e.hooks.onHide()
  e.adv(3400)
  e.hooks.onShow({})
  e.adv(120)
  assert(e.state().paused)
  assert(!e.state().round.held)
  assert.equal(e.state().round.time, 401)
  e.tap('resume')
  e.adv(1001)
  assert(e.state().paused)
  e.tap('resume')
  e.hooks.onAudioInterruptionBegin()
  e.hooks.onAudioInterruptionEnd()
  e.adv(5)
  assert(e.state().paused)
  e.tap('resume')
  for (let i = 0; i < 60; i++) e.adv(500)
  assert.equal(e.state().mode, 'end')
  assert.equal(e.storage.judeng_snack_best, 10)
  e.tap('share')
  assert.equal(e.invites.at(-1).query, 'seed=239&beat=10')
  assert.equal(e.hooks.onShareAppMessage().query, 'seed=239&beat=10')
  e.tap('again')
  assert.equal(e.state().round.seed, 239)
  assert.equal(e.state().round.score, 0)
  e.app.quit()
})
test('native share menu during play preserves current random board seed', () => {
  const e = native({ query: {} })
  e.tap('classic')
  const s = e.state().round.seed
  const m = e.hooks.onShareAppMessage()
  assert.equal(m.query, 'seed=' + s)
  e.app.quit()
})
test('when the same challenge seed is reopened with a new peer score the target changes', () => {
  const e = native()
  e.hooks.onShow({ query: { seed: '239', beat: '600' } })
  e.adv(30)
  assert(e.logs.includes('同桌拿了 600 分'), 'same-seed new score not reflected')
  e.app.quit()
})
module.exports = { native }
console.log(count + ' passed, ' + fail + ' failed')
process.exitCode = fail ? 1 : 0
