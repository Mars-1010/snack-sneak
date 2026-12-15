// Native WeChat Mini Game. All rendering, art, sound and logic are local.
'use strict'
const init = require('./play')
const screen = wx.createCanvas()
const pool = {},
  vol = { bgm: 0.36, bite: 0.8, win: 0.68, alert: 0.73, caught: 0.71, flip: 0.6 }
let isPlaying = false
function audio(name) {
  if (!pool[name]) {
    const a = wx.createInnerAudioContext()
    a.loop = name === 'bgm'
    a.volume = vol[name]
    a.src = 'assets/' + name + '.mp3'
    if (a.onError)
      a.onError(() => {
        if (name === 'bgm') isPlaying = false
      })
    pool[name] = a
  }
  return pool[name]
}
function music(on) {
  if (!!on === isPlaying) return
  try {
    const m = audio('bgm')
    if (on) m.play()
    else m.pause()
    isPlaying = !!on
  } catch (e) {
    isPlaying = false
  }
}
function get(k) {
  try {
    return wx.getStorageSync('judeng_snack_' + k)
  } catch (e) {
    return 0
  }
}
function set(k, v) {
  try {
    wx.setStorageSync('judeng_snack_' + k, v)
  } catch (e) {}
}
function size() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const w = info.windowWidth || info.screenWidth,
    h = info.windowHeight || info.screenHeight
  const sa = info.safeArea || { top: 0, bottom: h }
  let t = sa.top || 0
  try {
    const m = wx.getMenuButtonBoundingClientRect()
    if (m.bottom > 0) t = Math.max(t, m.bottom + 4)
  } catch (e) {}
  return {
    width: w,
    height: h,
    top: Math.min(t, h * 0.145),
    bottom: Math.min(44, Math.max(0, h - sa.bottom)),
    dpr: info.pixelRatio || 2,
  }
}
function invite(m) {
  return {
    title: m.title,
    imageUrl: 'assets/share.jpg',
    query: m.lesson
      ? 'desk=' + m.desk + '&lesson=' + m.lesson + (m.gear ? '&gear=' + m.gear : '')
      : 'seed=' + m.seed + (m.beat === null ? '' : '&beat=' + m.beat),
  }
}
function openGame(query) {
  return init({
    canvas: screen,
    size,
    path: '',
    image: () => wx.createImage(),
    get,
    set,
    query,
    frame: (f) => requestAnimationFrame(f),
    cancel: (k) => cancelAnimationFrame(k),
    now: () => Date.now(),
    unlock() {},
    music,
    sound(name) {
      try {
        const a = audio(name)
        a.stop()
        a.play()
      } catch (e) {}
    },
    silence() {
      Object.keys(pool).forEach((k) => {
        if (k !== 'bgm') pool[k].stop()
      })
    },
    buzz(type) {
      try {
        wx.vibrateShort({ type, fail() {} })
      } catch (e) {}
    },
    share(m) {
      wx.shareAppMessage(invite(m))
    },
  })
}
// Compare only the public challenge fields. WeChat can replay the previous
// launch query on foregrounding, even after the user returned to the campaign.
function challenge(q) {
  if (!q) return null
  const id = (v) => /^\d{1,10}$/.test(String(v)) && +v >= 1 && +v <= 2147483646
  if (id(q.desk) && id(q.lesson)) {
    const gear = Array.from(
      new Set(
        String(q.gear || '')
          .slice(0, 3)
          .split('')
          .filter((c) => /^[0-5]$/.test(c))
      )
    ).join('')
    return { desk: +q.desk, lesson: +q.lesson, gear }
  }
  if (!id(q.seed)) return null
  const v = { seed: +q.seed }
  if (/^\d{1,10}$/.test(String(q.beat)) && +q.beat <= 99999) v.beat = +q.beat
  return v
}
const launch = challenge(wx.getLaunchOptionsSync && wx.getLaunchOptionsSync().query)
let app = openGame(launch || {}),
  accepted = JSON.stringify(launch),
  dismissed = null,
  pending = null
function onShow(o) {
  const q = challenge(o && o.query),
    key = JSON.stringify(q)
  app.show()
  if (!q || key === accepted || pending) return
  const state = app.inspect()
  if (state.mode !== 'game' || !state.round || state.round.end) {
    accepted = key
    dismissed = null
    app.show(q)
    return
  }
  if (dismissed && key === dismissed.key && state.round === dismissed.round) return
  // Pause before opening the modal, including foreground events without a hide.
  if (!state.paused) {
    app.hide()
    app.show()
  }
  const request = (pending = { round: state.round })
  function answer(res) {
    if (pending !== request) return
    pending = null
    if (!res || !res.confirm) {
      dismissed = { key, round: request.round }
      return
    }
    const now = app.inspect()
    if (!now.paused || now.round !== request.round) return
    // Reopen with the incoming challenge just like a cold launch. The old
    // renderer stops, the canvas is reused, and School keeps its saved progress.
    accepted = key
    dismissed = null
    app.quit()
    app = openGame(q)
  }
  try {
    wx.showModal({
      title: q.lesson ? '同桌邀你挑战第 ' + q.lesson + ' 课' : '同桌邀你挑战 30 秒',
      content: '接挑战后，当前这局要从头再玩。主线进度、装备和贴纸都会保留。',
      confirmText: '接新挑战',
      cancelText: '保留本局',
      success: answer,
      fail: () => {
        if (pending === request) pending = null
      },
    })
  } catch (e) {
    pending = null
  }
}
function hide() {
  pending = null
  app.hide()
}
function touches(fn, cancel = false) {
  return (e) => {
    const list = e.changedTouches || e.touches || []
    for (let i = 0; i < list.length; i++) {
      const t = list[i]
      if (!pending)
        app[fn](
          t.clientX === undefined ? t.pageX : t.clientX,
          t.clientY === undefined ? t.pageY : t.clientY,
          t.identifier === undefined ? 0 : t.identifier,
          cancel
        )
    }
  }
}
wx.onTouchStart(touches('down'))
wx.onTouchEnd(touches('release'))
wx.onTouchCancel(touches('release', true))
wx.onShow(onShow)
wx.onHide(hide)
if (wx.onWindowResize) wx.onWindowResize(() => app.resize())
if (wx.onAudioInterruptionBegin) wx.onAudioInterruptionBegin(hide)
if (wx.onAudioInterruptionEnd) wx.onAudioInterruptionEnd(() => app.show())
if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false })
if (wx.onShareAppMessage) wx.onShareAppMessage(() => invite(app.sharing()))
