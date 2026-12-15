'use strict'
const { Round, names } = require('./round')
const { Desk } = require('./desk')
const classroom = require('./classroom')
const { brief } = require('./endless')
const { School, CARDS, lessonName, pairFor, seed: newSeed } = require('./school')
const ink = '#21192b',
  cream = '#fff8e0',
  yellow = '#ffdb33',
  red = '#ff4938',
  green = '#096342',
  white = '#ffffff'
const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const sprites = ['room', 'idle', 'turn', 'teach', 'caught'].concat(
  names.map((v, i) => 'f' + i),
  Array.from({ length: 12 }, (_, i) => 's' + i)
)
const foodCaption = [
  '再来一片！',
  '一口闷！',
  '嘎嘣脆！',
  '糖分爆表',
  '吨吨吨',
  '咔嚓！',
  '真香！',
  '炫我嘴里',
]
const toNumber = (n, lo, hi) => (/^\d{1,10}$/.test(String(n)) && +n >= lo && +n <= hi ? +n : null)
function init(api) {
  const canvas = api.canvas,
    c = canvas.getContext('2d'),
    imgs = {},
    loaded = {},
    failed = {}
  let W,
    H,
    S,
    X,
    Y,
    worldW,
    worldH,
    dpr,
    buttons = [],
    round = null,
    mode = 'loading',
    paused = false,
    sleeping = false,
    destroyed = false
  let clock = 0,
    last = api.now(),
    mouse = null,
    downKey = '',
    burst = [],
    toss = [],
    message = '',
    msgEnd = 0,
    shakeTime = -1000,
    headTime = -1000,
    wrong = -1,
    wrongT = 0
  let grin = 0,
    scoreTime = -1000,
    flash = -1000,
    beatMark = -1000,
    queuedShare = null,
    joke = 0,
    stop,
    loop,
    previous = -1,
    lastSound = -999,
    firstDraw = 0
  let soundMode = api.get('quiet') ? 'off' : api.get('effectsOnly') ? 'fx' : 'all',
    soundTipUntil = 0,
    best = Number(api.get('best')) || 0
  const soundTicks = {},
    soundLabels = { all: '音乐和音效已开启', fx: '只留音效', off: '全部静音' }
  const query = api.query || {}
  let rival = toNumber(query.beat, 0, 99999),
    keySeed = toNumber(query.seed, 1, 2147483646)
  const school = new School(api),
    art = classroom.make({
      c,
      rect,
      line,
      oval,
      label,
      food,
      cat,
      pill,
      badge,
      iconButton,
      table,
      tray,
      talk,
      target,
      imgs,
      loaded,
      school,
    })
  const keys = Object.keys(CARDS)
  function parseVisit(q) {
    const id = q && toNumber(q.desk, 1, 2147483646),
      level = q && toNumber(q.lesson, 1, 2147483646)
    if (!id || !level) return null
    return {
      seed: id,
      stage: level,
      cards: Array.from(
        new Set(
          String(q.gear || '')
            .slice(0, 3)
            .split('')
            .filter((k) => /^[0-5]$/.test(k))
            .map((i) => keys[+i])
        )
      ),
    }
  }
  let visitor = parseVisit(query),
    classic = !!keySeed && !visitor,
    practice = false,
    friend = false,
    win = null,
    at = 0,
    matchedAt = -1e4,
    shout = '',
    signals = {},
    choose = 0,
    replace = '',
    returnMode = 'home',
    pack = false,
    powerAt = -1e4
  function isCourse() {
    return round instanceof Desk
  }
  function courseState() {
    const peek =
      mouse && clock - mouse.since >= 320 && downKey.startsWith('piece') ? +downKey.slice(5) : -1
    return {
      peek,
      r: round,
      h: worldH,
      clock,
      beat: beat(),
      msg: msgEnd > clock ? message : '',
      matchedAt,
      shout,
      signals,
      burst,
      toss,
      marginX: X / S,
      marginY: Y / S,
      win,
      at,
      practice,
      replace,
      choose,
      pack,
      f: isCourse() ? teacherFrame() : null,
      friend,
    }
  }
  function launch(stage, id, cards, trial, isFriend) {
    mode = 'game'
    paused = false
    pack = false
    mouse = null
    downKey = ''
    burst = []
    toss = []
    msgEnd = 0
    signals = {}
    win = null
    powerAt = matchedAt = -1e4
    practice = !!trial
    friend = !!isFriend
    round = new Desk({ stage, seed: id, cards: cards.slice(), emit: deskEvent })
    last = api.now()
    music()
    snd('flip')
    if (stage > 1)
      note(
        stage > 6 ? brief(stage) : lessonName(stage) + ' · 吃光 ' + round.total + ' 份',
        stage > 6 ? 2300 : 1450
      )
  }
  function draft() {
    mode = 'draft'
    paused = false
    pack = false
    burst = []
    toss = []
    replace = school.cards[0] || ''
    music()
    snd('flip')
  }
  function learn() {
    visitor = null
    classic = false
    if (school.pending) {
      draft()
      return
    }
    launch(school.level, school.seed, school.cards, false, false)
  }
  function start() {
    if (visitor) launch(visitor.stage, visitor.seed, visitor.cards, true, true)
    else if (classic) newGame()
    else learn()
  }
  function deskEvent(k, d) {
    const r = round,
      h = worldH
    if (k === 'pick') {
      const p = classroom.position(d.i, r.stacks.length, h)
      signals[d.i] = clock
      toss.push({
        k: d.k,
        x: p.x,
        y: p.y,
        tx: classroom.slot(d.slot, r.limit),
        ty: h * 0.74,
        n: p.size,
        born: clock,
      })
      snd('flip')
      confetti(p.x, p.y, 6, false)
      msgEnd = 0
    } else if (k === 'pull') {
      const p = classroom.position(d.i, r.stacks.length, h)
      signals[d.i] = clock
      toss.push({ k: d.k, x: p.x, y: p.y, tx: 195, ty: h * 0.74, n: p.size, born: clock })
    } else if (k === 'pair') {
      powerAt = matchedAt = clock
      shout = pairFor(d.id, r.cards).say
      note(shout, 1200)
      confetti(195, h * 0.58, 26, true)
    } else if (k === 'match') {
      snd('win')
      api.buzz('light')
      confetti(195, h * 0.74, 31, true)
      if (clock - powerAt > 120) {
        shout = names[d.k] + '三连！'
        matchedAt = clock
      }
      note('凑齐了，按住偷吃！', 1070)
    } else if (k === 'undo') {
      r.undoUsed = true
      toss = []
      signals[d.i] = clock
      snd('flip')
      note(d.auto ? '满了！已自动撤回一次' : '撤回了' + names[d.k], 1150)
    } else if (k === 'power') {
      const a = CARDS[d.id]
      powerAt = matchedAt = clock
      shout = d.id === 'buddy' && r.buddyEvery === 2 ? '这份也归我！' : a.say
      note(a.name + '生效了', 1050)
      confetti(189, h * 0.5, 23, true)
      snd('win')
    } else if (k === 'page') {
      shout = '第 ' + d.n + ' 盘，接着来！'
      matchedAt = clock
      toss = []
      signals = {}
      note('第 ' + d.n + ' 盘 · 共 ' + r.rules.plates.length + ' 盘', 1400)
      confetti(195, h * 0.45, 29, true)
      snd('flip')
    } else if (k === 'unseal') {
      note('封条撕掉了！', 1050)
      confetti(195, h * 0.4, 15, false)
    } else if (k === 'blocked') {
      note(
        d.reason === 'sealed'
          ? '再消 ' + d.left + ' 组就能撕开'
          : d.reason === 'queue'
            ? '先按住吃掉一份'
            : '先点三个一样的！',
        1070
      )
      snd('flip')
    } else if (k === 'bite') {
      snd('bite')
      confetti(250, h * 0.84, 14, false)
      api.buzz('light')
      note(foodCaption[d.k], 410)
    } else if (k === 'combo') {
      snd('win')
      confetti(227, h * 0.67, 28, true)
      note('吃完 ' + r.meals + ' 份，还剩 ' + (r.total - r.meals) + ' 份', 1000)
    } else if (k === 'end') {
      mouse = null
      downKey = ''
      paused = false
      mode = 'result'
      at = clock
      toss = []
      msgEnd = 0
      music()
      if (d.reason === 'clear') {
        if (friend) win = { before: 0, stars: r.strikes || r.undoUsed ? 1 : 2, better: false }
        else win = school.win(r, practice)
        snd('win')
        confetti(195, h * 0.39, 80, true)
      } else if (d.reason === 'full') snd('caught')
    } else event(k, d)
  }
  function courseInvite() {
    const r = isCourse() ? round : null
    const s = r ? r.stage : visitor ? visitor.stage : school.level
    const id = r ? r.seed : visitor ? visitor.seed : school.seed
    const cards = r ? r.cards : visitor ? visitor.cards : school.cards
    return {
      title: '第 ' + s + ' 课，猫一回头就松手。能把这桌零食吃光吗？',
      lesson: s,
      desk: id,
      gear: cards.map((k) => keys.indexOf(k)).join(''),
      beat: null,
    }
  }
  function openAlbum() {
    returnMode = mode === 'result' ? 'result' : 'home'
    choose =
      returnMode === 'result' && round && !friend
        ? round.stage - 1
        : Math.max(0, school.level - 1 - Number(!school.pending && school.level > 1))
    mode = 'album'
    snd('flip')
  }
  function extra(id) {
    if (id.startsWith('piece') && mode === 'game' && !paused && isCourse()) {
      round.pick(+id.slice(5))
      return true
    }
    if (id.startsWith('badge') && mode === 'album') {
      choose = +id.slice(5)
      snd('flip')
      return true
    }
    if (id.startsWith('replace') && mode === 'draft') {
      replace = school.cards[+id.slice(7)]
      snd('flip')
      return true
    }
    if ((id.startsWith('take') || id === 'skip') && mode === 'draft') {
      const k = id === 'skip' ? id : school.choices[+id.slice(4)]
      if (school.next(k, replace)) {
        learn()
        if (k !== 'skip') {
          note('已装备「' + CARDS[k].name + '」', 1750)
          confetti(308, worldH * 0.159, 18, false)
        }
      }
      return true
    }
    switch (id) {
      case 'classic':
        classical()
        break
      case 'learn':
        learn()
        break
      case 'undo':
        if (!round.undo()) note(round.undos ? '还没有能撤回的零食' : '撤回次数用完了', 900)
        break
      case 'draft':
        draft()
        break
      case 'album':
        openAlbum()
        break
      case 'pagePrev':
        choose = Math.max(0, (Math.floor(choose / 6) - 1) * 6)
        snd('flip')
        break
      case 'pageNext':
        choose = Math.min(Math.floor(school.level / 6) * 6 + 6, (Math.floor(choose / 6) + 1) * 6)
        snd('flip')
        break
      case 'jump':
        mode = 'jump'
        snd('flip')
        break
      case 'hard7':
      case 'hard12':
      case 'hard30':
      case 'hard60':
        visitor = null
        classic = false
        launch(+id.slice(4), newSeed(), [], true, true)
        break
      case 'climb':
        launch(round.stage + 1, newSeed(), round.cards, true, true)
        break
      case 'pin':
        school.pin = school.pin === choose ? -1 : choose
        school.save()
        snd('win')
        back()
        break
      case 'practice':
        if (school.badges[choose]) launch(choose + 1, newSeed(), school.cards, true, false)
        break
      case 'redo':
        launch(round.stage, round.seed, round.cards, practice, friend)
        break
      case 'reroll':
        if (!practice) school.change()
        launch(round.stage, practice ? newSeed() : school.seed, round.cards, practice, friend)
        break
      case 'pack':
        pause()
        pack = true
        break
      case 'courseShare':
        api.share(courseInvite())
        break
      case 'home':
        visitor = null
        classic = false
        keySeed = null
        rival = null
        back()
        break
      case 'close':
        if (mode === 'album') {
          mode = returnMode
          snd('flip')
        } else if (paused) {
          pack = false
          resume()
        } else back()
        break
      default:
        return false
    }
    return true
  }
  function classical() {
    visitor = null
    classic = true
    keySeed = null
    rival = null
    newGame()
  }

  function setSize() {
    const o = api.size(),
      scale = Math.min(2.75, Math.max(1, o.dpr || 1))
    W = o.width
    H = o.height
    dpr = scale
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    let space = H - o.top - o.bottom
    S = Math.min(W / 390, space / 700)
    worldH = clamp(space / S, 700, 930)
    worldW = W / S
    X = (W - 390 * S) / 2
    Y = o.top + (space - worldH * S) / 2
  }
  function load(k) {
    const img = api.image()
    delete failed[k]
    imgs[k] = img
    img.onload = () => {
      loaded[k] = true
      if (sprites.every((v) => loaded[v]) && mode === 'loading') {
        mode = 'home'
        firstDraw = clock
      }
    }
    img.onerror = () => {
      failed[k] = true
    }
    img.src = api.path + 'assets/' + k + (k === 'room' ? '.jpg' : '.png')
  }
  function beat() {
    return Math.sin((clock * Math.PI * 2 * 112.5) / 60000)
  }
  function snd(s) {
    // The final bite can trigger a combo, a card and a victory together.
    if (soundMode === 'off' || sleeping || clock - soundTicks[s] < 32) return
    soundTicks[s] = clock
    api.sound(s)
  }
  function music() {
    api.music(soundMode === 'all' && !paused && !sleeping && mode === 'game' && round && !round.end)
  }
  function cycleSound() {
    soundMode = soundMode === 'all' ? 'fx' : soundMode === 'fx' ? 'off' : 'all'
    api.set('effectsOnly', soundMode === 'fx')
    api.set('quiet', soundMode === 'off')
    soundTipUntil = clock + 1300
    music()
    if (soundMode === 'off') api.silence()
    else snd('flip')
  }
  function newGame() {
    mode = 'game'
    paused = false
    mouse = null
    downKey = ''
    burst = []
    toss = []
    msgEnd = 0
    shakeTime = -999
    flash = -999
    wrong = -1
    round = new Round(keySeed || 1 + Math.floor(Math.random() * 2147483646), event)
    last = api.now()
    music()
    snd('flip')
  }
  function back() {
    practice = false
    friend = false
    pack = false
    mode = 'home'
    mouse = null
    round = null
    paused = false
    burst = []
    toss = []
    joke = 0
    msgEnd = 0
    music()
  }
  function pause() {
    if (mode !== 'game' || paused || round.end) return
    paused = true
    mouse = null
    round.up()
    music()
  }
  function resume() {
    pack = false
    paused = false
    mouse = null
    last = api.now()
    music()
  }
  function hide() {
    sleeping = true
    pause()
    api.music(false)
    api.silence()
  }
  function show(q) {
    sleeping = false
    last = api.now()
    let seed = q && toNumber(q.seed, 1, 2147483646)
    const incoming = parseVisit(q)
    if (
      incoming &&
      (!round || round.end) &&
      (!visitor ||
        visitor.seed !== incoming.seed ||
        visitor.stage !== incoming.stage ||
        visitor.cards.join() !== incoming.cards.join())
    ) {
      visitor = incoming
      classic = false
      keySeed = rival = null
      if (mode !== 'loading') back()
      return
    }
    const beat = q && toNumber(q.beat, 0, 99999)
    if (seed && (!round || round.end) && (seed !== keySeed || beat !== rival)) {
      visitor = null
      classic = true
      keySeed = seed
      rival = beat
      if (mode !== 'loading') back()
    }
  }
  function sharing() {
    if (isCourse() || (!round && !classic)) return courseInvite()
    const end = !!(round && round.end)
    if (!round && !keySeed) keySeed = 1 + Math.floor(Math.random() * 2147483646)
    return {
      title: end
        ? '我在猫老师眼皮底下偷吃了 ' + round.bites + ' 口，拿了 ' + round.score + ' 分！你来？'
        : '上课偷吃零食，猫一回头就松手！',
      seed: round ? round.seed : keySeed,
      beat: end ? round.score : null,
    }
  }
  function note(s, ms) {
    message = s
    msgEnd = clock + ms
  }
  function confetti(x, y, n, big) {
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2,
        v = 1 + Math.random() * 4
      burst.push({
        x,
        y,
        vx: Math.cos(theta) * v * (big ? 1.8 : 1),
        vy: -2 + Math.sin(theta) * v - (big ? 3 : 0),
        rot: Math.random() * 6,
        c: [red, yellow, '#7befe1', cream, '#ff90bb'][i % 5],
        size: big ? 5 + Math.random() * 4 : 2 + Math.random() * 4,
        born: clock,
        life: big ? 1200 : 480,
      })
    }
  }
  function event(kind, data) {
    if (kind === 'miss') {
      wrong = data.item.id
      wrongT = clock
      note('要找' + names[round.needed[0]] + '！', 690)
      if (clock - lastSound > 220) {
        snd('flip')
        lastSound = clock
      }
    } else if (kind === 'pick') {
      const p = where(data.item)
      toss.push({ x: p.x, y: p.y, k: data.item.k, to: data.slot, born: clock })
      snd('flip')
      confetti(p.x, p.y, 7, false)
      if (data.full) note('齐了！按住偷吃', 780)
      else msgEnd = 0
    } else if (kind === 'mix') {
      shakeTime = clock
      snd('flip')
      note('翻个底朝天！', 500)
    } else if (kind === 'alert') {
      snd('alert')
      api.buzz('light')
    } else if (kind === 'need') {
      note('先找' + names[data.k], 830)
      snd('flip')
    } else if (kind === 'dodge') {
      note('嘴闭上了。', 630)
    } else if (kind === 'bite') {
      snd('bite')
      scoreTime = beatMark = clock
      confetti(195, worldH * 0.82, 17, false)
      api.buzz('light')
      note(foodCaption[data.k] + ' +10', 360)
    } else if (kind === 'combo') {
      snd('win')
      flash = clock
      confetti(195, worldH * 0.56, 46, true)
      note(
        data.n > 1 ? '连吃 ×' + data.n + '  加 ' + data.bonus + ' 分' : '一份下肚！ +' + data.bonus,
        1060
      )
    } else if (kind === 'catch') {
      mouse = null
      downKey = ''
      snd('caught')
      api.buzz('heavy')
    } else if (kind === 'reprieve') {
      note('这回就当没看见。', 900)
    } else if (kind === 'end') {
      mode = 'end'
      mouse = null
      downKey = ''
      previous = best
      best = Math.max(best, round.score)
      api.set('best', best)
      music()
      msgEnd = 0
      if (round.end === 'bell') {
        snd('win')
        confetti(195, worldH * 0.43, 64, true)
      }
    }
  }
  function rect(x, y, w, h, r, fill, stroke, line) {
    r = Math.max(0, Math.min(r, h / 2, w / 2))
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y)
    c.quadraticCurveTo(x + w, y, x + w, y + r)
    c.lineTo(x + w, y + h - r)
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    c.lineTo(x + r, y + h)
    c.quadraticCurveTo(x, y + h, x, y + h - r)
    c.lineTo(x, y + r)
    c.quadraticCurveTo(x, y, x + r, y)
    c.closePath()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = line || 2
      c.stroke()
    }
  }
  function line(pts, color, w, closed, fill) {
    c.beginPath()
    c.moveTo(pts[0], pts[1])
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    if (closed) c.closePath()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (color) {
      c.strokeStyle = color
      c.lineWidth = w
      c.stroke()
    }
  }
  function oval(x, y, w, h, col, stroke, l) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    c.beginPath()
    c.arc(0, 0, 1, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
    if (stroke) {
      c.lineWidth = (l || 1) / w
      c.strokeStyle = stroke
      c.stroke()
    }
    c.restore()
  }
  function label(s, x, y, size, color, max, edge, w, weight) {
    c.font = (weight || 'bold') + ' ' + size + 'px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const k = max && c.measureText(String(s)).width > max ? max / c.measureText(String(s)).width : 1
    c.save()
    c.translate(x, y)
    if (k !== 1) c.scale(k, 1)
    if (edge) {
      c.lineWidth = w || 4
      c.strokeStyle = edge
      c.strokeText(String(s), 0, 0)
    }
    c.fillStyle = color
    c.fillText(String(s), 0, 0)
    c.restore()
  }
  function badge(x, y, n, a) {
    c.save()
    c.translate(x, y)
    c.rotate(a || 0)
    const v = []
    for (let i = 0; i < 10; i++) {
      let dir = ((2 * i) / 10 - 0.5) * Math.PI,
        r = n * (i % 2 ? 0.46 : 1)
      v.push(Math.cos(dir) * r, Math.sin(dir) * r)
    }
    line(v, ink, 2, true, yellow)
    c.restore()
  }
  function target(id, x, y, w, h) {
    buttons.push({ id, x, y, w, h })
  }
  function pill(id, x, y, w, h, labelText, bg, fs) {
    const dy = downKey === id ? 3 : 0,
      fx = x - w / 2,
      fy = y - h / 2 + dy
    rect(fx, fy + 5 - dy, w, h, Math.min(19, h * 0.38), ink, ink, 3)
    rect(
      fx,
      fy + 2 - dy / 2,
      w,
      h,
      Math.min(19, h * 0.38),
      bg === red ? '#b3241c' : bg === yellow ? '#d88714' : '#d2b68a',
      ink,
      2
    )
    rect(fx, fy - 2, w, h - 1, Math.min(19, h * 0.38), bg, ink, 2.8)
    line([fx + 17, fy + 2, fx + w - 17, fy + 2], 'rgba(255,255,255,.53)', 2.7)
    if (labelText)
      label(
        labelText,
        x,
        y + dy - 1,
        fs || 17,
        bg === red ? white : ink,
        w - 18,
        bg === red ? '#d62c1f' : null,
        1.4,
        '900'
      )
    target(id, fx, fy - 4, w, h + 12)
  }
  function iconButton(id, x, y) {
    const fx = id === 'audio' && soundMode === 'fx'
    rect(x - 19, y - 16, 38, 38, 13, ink, ink, 2)
    rect(x - 19, y - 19, 38, 38, 13, fx ? yellow : cream, ink, 2.4)
    if (fx) label('音效', x, y + 1, 14, ink, 31)
    else if (id === 'audio') {
      line(
        [x - 12, y - 4, x - 8, y - 4, x - 3, y - 9, x - 3, y + 9, x - 8, y + 4, x - 12, y + 4],
        ink,
        1.5,
        true,
        ink
      )
      if (soundMode === 'all')
        for (const r of [6, 10]) {
          c.beginPath()
          c.arc(x - 1, y, r, -0.87, 0.87)
          c.strokeStyle = ink
          c.lineWidth = 2.3
          c.stroke()
        }
      else {
        line([x + 2, y - 4, x + 10, y + 4], ink, 2.4)
        line([x + 10, y - 4, x + 2, y + 4], ink, 2.4)
      }
    } else if (id === 'pause') {
      for (const s of [-1, 1]) rect(x + 4.5 * s - 2.3, y - 8.5, 4.6, 17, 1.8, ink)
    } else if (id === 'close') {
      line([x - 6, y - 6, x + 6, y + 6], ink, 3)
      line([x + 6, y - 6, x - 6, y + 6], ink, 3)
    } else label('?', x, y + 0.8, 23, ink)
    target(id, x - 23, y - 23, 46, 46)
  }
  function food(k, x, y, n, a, shadow, alpha) {
    if (!loaded['f' + k]) return
    c.save()
    c.translate(x, y)
    c.rotate(a || 0)
    if (alpha !== undefined) c.globalAlpha = alpha
    if (shadow) oval(1, n * 0.299, n * 0.4, n * 0.135, 'rgba(91,40,16,.18)')
    c.drawImage(imgs['f' + k], -n / 2, -n / 2, n, n)
    c.restore()
  }
  function cat(clip, i, x, y, h) {
    if (!loaded[clip]) return
    const img = imgs[clip],
      w = img.width / 4,
      hh = img.height / { idle: 6, teach: 5, turn: 3, caught: 3 }[clip]
    c.drawImage(
      img,
      (i % 4) * w,
      Math.floor(i / 4) * hh,
      w,
      hh,
      x - (h * 7) / 16,
      y,
      (h * 7) / 8,
      h
    )
  }
  function talk(s, x, y, w, slant, hot) {
    c.save()
    c.translate(x, y)
    c.rotate(slant)
    const bg = hot ? '#ffde34' : cream
    rect(-w / 2, -18, w, 40, 16, ink, ink, 2)
    rect(-w / 2, -21, w, 40, 16, bg, ink, 2.3)
    const direction = x < 190 ? 1 : -1
    line(
      [direction * (w * 0.22), 18, direction * (w * 0.45), 29, direction * (w * 0.36), 13],
      ink,
      2.4,
      false,
      bg
    )
    line([direction * w * 0.21, 17, direction * w * 0.37, 17], bg, 4)
    label(s, 0, -1, 16, ink, w - 15)
    c.restore()
  }
  function title(y) {
    const letters = '上课偷吃零食',
      angles = [-0.14, -0.06, -0.04, 0.08, -0.06, 0.12]
    for (const pass of [0, 1, 2])
      for (let i = 0; i < letters.length; i++) {
        let x = 48 + i * 58.8,
          yy = y + [8, 1, -4, -6, -4, 1][i] + (pass === 0 ? 6 : 0)
        c.save()
        c.translate(x, yy)
        c.rotate(angles[i])
        const shade = pass === 0 ? ink : pass === 1 ? '#f69022' : i < 2 ? cream : '#ffe446'
        label(letters[i], 0, 0, 59, shade, 60, pass < 2 ? ink : shade, pass === 2 ? 1.8 : 9, '900')
        c.restore()
      }
  }
  function wall(h) {
    const x = -X / S,
      y = -Y / S,
      full = H / S,
      ww = W / S
    if (loaded.room) {
      if (ww > 510 && loaded.wide) c.drawImage(imgs.wide, x, y, ww, full * 0.99)
      else c.drawImage(imgs.room, x, y, ww, full * 0.893)
    } else rect(x, y, ww, full, 0, green)
  }
  function table(y, h) {
    const x = -X / S,
      w = W / S,
      end = h + Y / S + 40
    rect(x, y - 5, w, end - y + 8, 0, '#7b361b', ink, 3)
    rect(x, y - 3, w, end - y + 3, 0, '#ffc36a')
    rect(x, y + 3, w, end - y - 3, 0, '#eaa150')
    for (let i = 0; i < 8; i++) {
      const tx = 195 + (i - 3.5) * 84
      line([tx, y + 5, tx + (tx - 195) * 0.5, end], 'rgba(134,62,20,.35)', 1.4)
      line([tx + 3, y + 5, tx + 3 + (tx - 195) * 0.5, end], 'rgba(255,231,126,.6)', 1.2)
    }
    const left = -Math.max(0, (w - 390) / 2),
      s = 20
    c.save()
    rect(left, y + 15, w, end - y, 0, '#fff2d7')
    c.clip()
    for (let i = left; i < left + w; i += s * 2)
      rect(i, y + 15, s, end - y, 0, 'rgba(242,62,44,.31)')
    for (let j = y + 15; j < end; j += s * 2) rect(left, j, w, s, 0, 'rgba(245,44,31,.32)')
    c.restore()
  }
  function tray(y, h) {
    rect(12, y + 6, 366, h, 37, '#4a261d', ink, 2.5)
    rect(12, y, 366, h, 37, '#51bfb7', ink, 3)
    rect(16, y + 2, 358, h - 9, 34, '#a5efe3')
    rect(20, y + 7, 350, h - 15, 31, '#39847e', ink, 2.1)
    rect(23, y + 12, 344, h - 24, 28, '#fff0bb')
    rect(24, y + 18, 342, h - 32, 25, '#fff9e1')
    for (let i = 0; i < 14; i++) {
      let x = 40 + ((i * 87) % 294),
        b = y + 24 + ((i * 49) % (h - 50))
      oval(x, b, 2.2, 1.3, '#e8ba76')
    }
  }
  function splash(h) {
    const ty = h * 0.535
    const bob = Math.sin(clock / 325) * 2
    cat('idle', Math.floor(clock / 62.5) % 24, 195, h * 0.223 + bob, h * 0.522)
    table(ty, h)
    tray(ty + 8, h * 0.185)
    let items = [
      [6, 52, 0.608, 94, -0.19],
      [4, 295, 0.561, 100, 0.29],
      [2, 107, 0.553, 115, -0.17],
      [0, 337, 0.623, 95, 0.1],
      [5, 211, 0.581, 84, -0.1],
      [1, 175, 0.626, 139, 0.06],
      [3, 260, 0.653, 105, 0.11],
      [7, 78, 0.668, 87, 0.24],
    ]
    items.forEach(([k, x, y, n, r], i) =>
      food(
        k,
        x,
        h * y + 2.5 * Math.sin(clock / 421 + i),
        Math.min(n, (n * h) / 755),
        r + 0.035 * Math.sin(clock / 490 + i),
        true
      )
    )
    title(h * 0.149)
    badge(36, h * 0.223, 12, -0.3)
    badge(344, h * 0.217, 10, 0.22)
    const chat = ['谁吃东西了？', '我闻到鸡腿了。', '是网课的味道。', '你给我也来一口。']
    talk(chat[joke % 4], 80, h * 0.308, 121, -0.105, false)
    if (joke % 4 === 3) food(6, 209, h * 0.397, 77, 0.1 + Math.sin(clock / 120) * 0.16, true)
    target('talk', 16, h * 0.215, 354, ty - h * 0.215)
    iconButton('audio', 34, 30)
    iconButton('help', 356, 30)
    rect(100, 14, 190, 34, 17, cream, ink, 2.3)
    badge(119, 30, 10, -0.1)
    const top = visitor
      ? '同桌的第 ' + visitor.stage + ' 课'
      : classic
        ? rival !== null
          ? '同桌拿了 ' + rival + ' 分'
          : '同桌的 30 秒挑战'
        : school.pending
          ? '课间选卡时间！'
          : '第 ' + school.level + ' 课 · ' + lessonName(school.level)
    label(top, 202, 31, 14.5, ink, 152)
    if (school.pin >= 0 && !visitor && !classic) {
      const i = school.pin
      art.sticker(
        i,
        329,
        h * 0.324,
        79,
        0.1 + 0.045 * Math.sin(clock * 0.005),
        school.badges[i] === 2
      )
      target('album', 285, h * 0.324 - 42, 89, 86)
    }
    if (!visitor && !classic) {
      const y = h * 0.447
      c.save()
      c.translate(323, y)
      c.rotate(-0.085)
      rect(-52, -17, 104, 37, 12, ink, ink, 2)
      rect(-52, -20, 104, 36, 12, '#ff5942', ink, 2.5)
      badge(-37, -2, 9, 0.17)
      label('跳级挑战', 7, -2, 16, white, 73, ink, 2.6)
      c.restore()
      target('jump', 269, y - 23, 109, 47)
    }
    const first = school.level === 1 && !school.complete
    const titleText = visitor
      ? '挑战同一桌！'
      : classic
        ? '接招！偷吃 30 秒'
        : school.pending
          ? '挑装备，去第 ' + (school.level + 1) + ' 课'
          : first
            ? '开吃！清空课桌'
            : '继续第 ' + school.level + ' 课'
    pill('start', 195, h * 0.784, 288, 56, titleText, red, 24)
    label(
      classic
        ? '照菜单凑三样，猫回头就松手'
        : school.pending && !visitor
          ? '课间奖励已保存，点上面继续'
          : '凑三个一样的，猫回头就松手',
      195,
      h * 0.858,
      16,
      ink,
      356,
      cream,
      4
    )
    if (visitor || classic) {
      pill('learn', 111, h * 0.937, 147, 39, '我的闯关', cream, 16)
      pill('share', 279, h * 0.937, 147, 39, '叫同桌来', yellow, 16)
    } else {
      pill('album', 75, h * 0.937, 124, 39, '贴纸册 ' + school.count, cream, 15)
      pill('classic', 207, h * 0.937, 119, 39, '30 秒挑战', yellow, 16)
      pill(
        api.desk ? 'desk' : 'courseShare',
        328,
        h * 0.937,
        97,
        39,
        api.desk ? '去自习' : '喊同桌',
        cream,
        15
      )
    }
  }
  function where(item) {
    const h = worldH,
      T = h * 0.462 + 11,
      span = h * 0.337 - 22,
      t = clamp((clock - shakeTime) / 365, 0, 1),
      u = 1 - Math.pow(1 - t, 3)
    let x = item.x,
      y = item.y,
      tilt = item.tilt
    if (t < 1 && item.ox !== undefined) {
      x = item.ox + (x - item.ox) * u
      y = item.oy + (y - item.oy) * u - 0.093 * Math.sin(t * Math.PI)
      tilt += 0.65 * Math.sin(t * Math.PI) * (item.id % 2 ? 1 : -1)
    }
    if (wrong === item.id && clock - wrongT < 260) x += Math.sin((clock - wrongT) * 0.092) * 5
    return {
      x,
      y: T + span * y,
      tilt,
      n: Math.min(item.diameter, (round.round >= 2 ? span / 4 : span / 3) * 1.18),
    }
  }
  function teacherFrame() {
    const p = round.moment,
      dt = round.time - p.from,
      r = clamp(dt / (p.end - p.from), 0, 1)
    if (p.name === 'watch') return ['idle', Math.floor(dt / 62.5) % 24]
    if (p.name === 'warning' || p.name === 'turn')
      return ['turn', Math.round((p.name === 'turn' ? r : 1 - r) * 11)]
    if (p.bluff >= 0 && round.time >= p.bluff && round.time < p.bluff + 530)
      return ['turn', 11 - Math.round(5 * Math.sin((Math.PI * (round.time - p.bluff)) / 530))]
    return ['teach', Math.floor(dt / 62.5) % 20]
  }
  function play(h) {
    let p = round.moment.name,
      danger = p === 'warning' || p === 'watch',
      f = teacherFrame(),
      has = round.have.filter(Boolean).length
    cat(f[0], f[1], 194, h * 0.085, h * 0.406)
    if (danger) {
      rect(
        -X / S,
        -Y / S,
        W / S,
        H / S,
        0,
        p === 'watch' ? 'rgba(255,32,0,.17)' : 'rgba(255,40,10,.08)'
      )
      for (let j = 0; j < 2; j++) {
        let xx = j ? 303 : 87
        line([xx, h * 0.206, xx + (j ? 18 : -18), h * 0.184], yellow, 6)
        line([xx, h * 0.225, xx + (j ? 25 : -25), h * 0.224], yellow, 5)
      }
    }
    iconButton('audio', 31, 30)
    iconButton('pause', 359, 30)
    const rem = Math.max(0, Math.ceil((30000 - round.time) / 1000))
    rect(62, 12, 118, 36, 15, cream, ink, 2.6)
    oval(82, 30, 10, 10, yellow, ink, 2)
    line([82, 24, 82, 30, 87, 31], ink, 1.8)
    label('下课 ' + rem + 's', 135, 31, 16, rem <= 5 ? '#cc291b' : ink, 73)
    rect(188, 12, 139, 36, 15, cream, ink, 2.6)
    badge(208, 30, 10, 0.1)
    label(round.score + ' 分', 265, 31, clock - scoreTime < 150 ? 23 : 19, ink, 86)
    const left = 30000 - round.time
    rect(65, 55, 260, 7, 4, '#172c32', ink, 1.6)
    rect(66, 56, (258 * left) / 30000, 5, 3, left < 5000 ? red : yellow)
    const tip = danger
      ? p === 'warning'
        ? round.held
          ? '快松手！'
          : '别出声！'
        : '我看着呢。'
      : f[0] === 'turn'
        ? '嗯？'
        : round.ready
          ? '有点香啊。'
          : round.meals
            ? '这题送分。'
            : '看黑板！'
    talk(tip, 73, h * 0.177, 104, -0.08, danger)
    rect(291, h * 0.151, 85, 54, 13, '#083b2f', cream, 1.4)
    label('还能被抓', 333, h * 0.151 + 14, 12, cream, 75)
    for (let j = 0; j < 2; j++) {
      const x = 318 + 30 * j,
        y = h * 0.151 + 35
      c.save()
      c.translate(x, y)
      c.scale(0.96, 0.94)
      c.beginPath()
      c.moveTo(0, 10)
      c.bezierCurveTo(-23, -4, -7, -16, 0, -6)
      c.bezierCurveTo(7, -16, 23, -4, 0, 10)
      c.fillStyle = j < 2 - round.strikes ? '#ff584d' : '#456659'
      c.fill()
      c.strokeStyle = '#fffbd5'
      c.lineWidth = 1.3
      c.stroke()
      c.restore()
    }
    const desk = h * 0.397
    table(desk, h)
    rect(14, h * 0.341 + 4, 362, h * 0.109, 20, ink, ink, 2)
    rect(14, h * 0.341, 362, h * 0.109, 20, '#fff2c5', ink, 3)
    label(
      round.round === 0 ? '先找齐' : '第 ' + (round.round + 1) + ' 份',
      57,
      h * 0.38,
      16,
      ink,
      71
    )
    label(round.ready ? '开吃！' : has + ' / 3', 57, h * 0.414, 16, '#b63121', 74)
    for (let i = 0; i < 3; i++) {
      const x = 124 + i * 57,
        y = h * 0.395,
        r = round.have[i],
        eaten = (i + 1) * 400 <= round.mouth
      rect(
        x - 25,
        y - 26,
        50,
        52,
        14,
        eaten ? '#faeacb' : r ? '#a3ef9c' : '#fffdf4',
        r ? '#187644' : '#dfba72',
        r ? 2.6 : 1.6
      )
      if (eaten) label('✓', x, y + 1, 30, '#258f49')
      else {
        food(round.order[i], x, y, r ? 45 : 41, -0.05, false, r ? 1 : 0.92)
        if (r) {
          oval(x + 18, y + 17, 9, 9, '#12804e', cream, 1.5)
          label('✓', x + 18, y + 17, 13, white)
        }
      }
    }
    pill(
      'shuffle',
      319,
      h * 0.395,
      80,
      42,
      round.time < round.nextShuffle ? '翻着呢' : '翻一翻',
      yellow,
      15
    )
    tray(h * 0.462, h * 0.337)
    const hint = !round.ready && round.time - round.since > 3000
    for (const item of round.food) {
      if (item.gone) continue
      const n = where(item)
      if (hint && item.k === round.needed[0])
        oval(n.x, n.y, n.n * 0.49, n.n * 0.49, '#ffe64290', '#ff932e', 2 + beat())
      food(item.k, n.x, n.y, n.n, n.tilt, true)
    }
    for (const q of toss) {
      const t = clamp((clock - q.born) / 230, 0, 1)
      food(
        q.k,
        q.x + (124 + q.to * 57 - q.x) * t,
        q.y + (h * 0.395 - q.y) * t - 63 * Math.sin(t * Math.PI),
        67 - 27 * t,
        t * 2,
        false
      )
    }
    const buttonY = h * 0.884
    let caption = round.eating ? '嚼嚼嚼！' : round.ready ? '按住偷吃' : '还差 ' + (3 - has) + ' 样'
    if (danger) caption = p === 'watch' ? '别吃！' : round.held ? '快松手！' : '猫回头了！'
    pill('eat', 195, buttonY, 294, 55, caption, danger ? red : round.ready ? yellow : cream, 23)
    for (let i = 0; i < 3; i++) {
      let x = 83 + i * 17
      oval(
        x,
        buttonY - 1,
        6.3,
        6.3,
        i < Math.floor(round.mouth / 400) ? '#08765c' : '#fff0b2',
        ink,
        1.4
      )
    }
    if (round.ready) {
      rect(84, buttonY + 15, 222, 5, 3, '#aa690e')
      rect(84, buttonY + 15, (222 * round.mouth) / 1200, 5, 3, '#15825b')
    }
    let help = danger
      ? '只找零食，先别吃'
      : round.ready
        ? '按住吃三口，回头马上松手'
        : round.round === 0
          ? '点三份' + names[round.order[0]] + '，再按住偷吃'
          : '照单点零食，左右划能翻堆'
    label(help, 195, h * 0.956, 16, ink, 360, cream, 4)
    if (msgEnd > clock && !danger) label(message, 195, h * 0.812, 19, white, 330, ink, 5)
    if (clock - flash < 720 && round.streak >= 2)
      label(round.streak + ' 连吃！', 195, h * 0.284, 31, yellow, 309, ink, 6)
    if (round.frozen) capture(h)
  }
  function capture(h) {
    const cx = 195,
      cy = h * 0.46,
      age = 1340 - round.frozen
    rect(-X / S, -Y / S, W / S, H / S, 0, '#ff5b2e')
    for (let i = 0; i < 18; i++) {
      let a = (i * Math.PI) / 9 + 0.0004 * age
      line(
        [
          cx,
          cy,
          cx + 1300 * Math.cos(a),
          cy + 1300 * Math.sin(a),
          cx + 1300 * Math.cos(a + 0.14),
          cy + 1300 * Math.sin(a + 0.14),
        ],
        null,
        null,
        true,
        '#ffcc45'
      )
    }
    const ht = (390 * 8) / 7
    cat('caught', Math.min(11, Math.floor(age / 43)), 195, h * 0.2, ht)
    label(
      round.strikes === 1 ? '抓到一次！' : '又是你！',
      195,
      h * 0.136,
      41,
      white,
      345,
      ink,
      8,
      '900'
    )
    rect(-X / S, h * 0.2 + ht - 1, W / S, h, 0, ink)
    label(
      age < 470 ? '吃什么呢？' : round.strikes === 1 ? '分我一口！' : '下课来我猫窝！',
      195,
      h * 0.2 + ht - 10,
      39,
      yellow,
      365,
      ink,
      8,
      '900'
    )
    label(
      round.strikes === 1 ? '放你一次，再被抓就下课' : '零食和嘴，作案工具齐全。',
      195,
      h * 0.2 + ht + 54,
      16,
      cream,
      354
    )
  }
  function summary(h) {
    const caught = round.end === 'caught'
    cat(
      caught ? 'caught' : 'idle',
      caught ? 4 : Math.floor(clock / 62.5) % 24,
      195,
      h * 0.118,
      h * 0.497
    )
    table(h * 0.475, h)
    label(
      caught ? '下课，来我猫窝！' : '铃响了，嘴还没停！',
      195,
      h * 0.088,
      31,
      yellow,
      358,
      ink,
      6,
      '900'
    )
    talk(caught ? '袋子归我。' : '下节还带吗？', 75, h * 0.292, 112, -0.11, false)
    let sy = h * 0.463
    c.save()
    c.translate(195, sy)
    c.rotate(-0.028)
    rect(-164, -6, 328, h * 0.23, 19, ink, ink, 3)
    rect(-164, -10, 328, h * 0.23, 19, cream, ink, 3)
    for (let i = 0; i < 5; i++) line([-155, 16 + i * 29, 155, 16 + i * 29], '#c2e4ef', 1)
    line([-139, -8, -139, h * 0.23 - 13], '#f58577', 1)
    label(previous < round.score ? '个人新纪录！' : '本节偷吃成绩', 0, 15, 17, ink, 285)
    label(round.score + ' 分', 0, h * 0.092, 46, '#e83c2f', 277, cream, 5, '900')
    label(
      '吃掉 ' +
        round.bites +
        ' 口   ·   完成 ' +
        round.meals +
        ' 单   ·   被抓 ' +
        round.strikes +
        ' 次',
      0,
      h * 0.15,
      15,
      ink,
      284
    )
    label(
      rival === null
        ? '最高纪录 ' + best + ' 分'
        : round.score === rival
          ? '和同桌打平了'
          : round.score > rival
            ? '比同桌多 ' + (round.score - rival) + ' 分'
            : '还差 ' + (rival - round.score) + ' 分追平同桌',
      0,
      h * 0.19,
      14,
      green,
      277
    )
    c.restore()
    pill('again', 195, h * 0.756, 291, 50, '再偷吃一次', red, 22)
    pill('share', 195, h * 0.855, 291, 45, '叫同桌来比一局', yellow, 18)
    pill('home', 195, h * 0.946, 145, 35, '回到教室', cream, 16)
  }
  function overlay(h) {
    rect(-X / S, -Y / S, W / S, H / S, 0, 'rgba(9,23,29,.65)')
    const y = h / 2 - 194
    rect(22, y + 7, 346, 388, 29, ink, ink, 3)
    rect(22, y, 346, 388, 29, cream, ink, 3)
    iconButton('close', 329, y + 33)
    label(paused ? '先藏好，休息一下' : '偷吃三件事', 183, y + 45, 24, ink, 251)
    if (paused) {
      cat('idle', Math.floor(clock / 62.5) % 24, 195, y + 70, 163)
      pill('resume', 195, y + 273, 269, 47, '继续偷吃', red, 19)
      pill('home', 195, y + 339, 269, 43, '结束这局，回教室', cream, 16)
    } else {
      const rules = [
        ['照着点单找三样', '点盘里的零食，左右划可以翻堆。'],
        ['凑齐就按住偷吃', '每口 10 分，连续吃完有加分。'],
        ['猫回头，立刻松手', '盯着你时能找不能吃，被抓两次下课。'],
      ]
      for (let i = 0; i < 3; i++) {
        const y0 = y + 101 + i * 73
        food([1, 3, 6][i], 62, y0 + 3, 46, 0.08, true)
        label(rules[i][0], 205, y0 - 9, 18, ink, 226)
        label(rules[i][1], 206, y0 + 16, 14, '#594134', 245)
      }
      pill('start', 195, y + 334, 266, 45, '知道了，开吃！', red, 19)
    }
  }
  function draw() {
    c.setTransform(dpr * S, 0, 0, dpr * S, dpr * X, dpr * Y)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    buttons = []
    const h = worldH
    wall(h)
    if (mode === 'loading') {
      const failedCount = Object.keys(failed).length
      label('上课偷吃零食', 195, h * 0.4, 35, yellow, 350, ink, 7)
      if (failedCount) pill('retry', 195, h * 0.57, 253, 46, '零食掉了，重新捡', yellow, 17)
      else {
        label('正在往课桌里塞零食…', 195, h * 0.51, 18, cream, 350, ink, 3)
        rect(69, h * 0.558, 252, 16, 8, ink)
        rect(
          73,
          h * 0.558 + 4,
          (244 * sprites.filter((k) => loaded[k]).length) / sprites.length,
          8,
          4,
          yellow
        )
      }
      return
    }
    if (mode === 'game') {
      if (isCourse()) {
        art.board(courseState())
        if (round.frozen) capture(h)
      } else play(h)
    } else if (mode === 'result') art.result(courseState())
    else if (mode === 'album') art.album(courseState())
    else if (mode === 'draft') art.draft(courseState())
    else if (mode === 'jump') art.jump(courseState())
    else if (mode === 'end') summary(h)
    else splash(h)
    for (const a of burst) {
      const u = (clock - a.born) / 16
      c.save()
      c.translate(a.x + a.vx * u, a.y + a.vy * u + 0.1 * u * u)
      c.rotate(a.rot + u * 0.12)
      c.globalAlpha = Math.min(1, (a.life - u * 16) / 140)
      rect(-a.size * 0.55, -a.size * 0.5, a.size * 1.2, a.size, 1, a.c)
      c.restore()
    }
    if (
      soundTipUntil > clock &&
      (mode === 'home' || (mode === 'game' && !paused && !round.frozen))
    ) {
      const text = soundLabels[soundMode],
        w = text.length * 14 + 24,
        y = mode === 'game' && !isCourse() ? 79 : 71
      c.save()
      c.globalAlpha = Math.min(1, (soundTipUntil - clock) / 180)
      rect(12, y - 13, w, 26, 12, ink, cream, 1.5)
      label(text, 12 + w / 2, y + 1, 14, cream, w - 12)
      c.restore()
    }
    if (mode === 'help' || paused) {
      buttons = []
      if (pack || (mode === 'help' && !classic)) art.guide(courseState())
      else overlay(h)
    }
  }
  function step(n) {
    const diff = Math.max(0, Math.floor(n) - Math.floor(last))
    last = n
    if (sleeping) return
    if (diff > 1000 && mode === 'game' && !paused) {
      pause()
      return
    }
    clock += diff
    if (round && mode === 'game' && !paused) round.advance(diff)
    burst = burst.filter((a) => clock - a.born < a.life)
    toss = toss.filter((a) => clock - a.born < 230)
  }
  function render() {
    if (destroyed) return
    if (!sleeping) {
      step(api.now())
      draw()
    }
    loop = api.frame(render)
  }
  function loc(x, y) {
    return { x: (x - X) / S, y: (y - Y) / S }
  }
  function hit(p) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i]
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b.id
    }
    return ''
  }
  function activate(id) {
    if (extra(id)) return
    switch (id) {
      case 'audio':
        cycleSound()
        break
      case 'start':
        start()
        break
      case 'again':
        newGame()
        break

      case 'pause':
        pause()
        break
      case 'resume':
        resume()
        break

      case 'share':
        api.share(sharing())
        break
      case 'desk':
        if (api.desk) api.desk()
        break
      case 'help':
        mode = 'help'
        snd('flip')
        break
      case 'talk':
        joke++
        snd(joke % 4 === 3 ? 'bite' : 'flip')
        break
      case 'retry':
        Object.keys(failed).forEach(load)
        break
      case 'shuffle':
        if (round.ready) note('齐了，开吃吧！', 700)
        else round.shuffle()
        break
    }
  }
  function down(x, y, id) {
    if (mouse !== null || sleeping) return
    api.unlock()
    step(api.now())
    if ((mode === 'game' && round.frozen) || (mode === 'result' && clock - at < 275)) return
    const p = loc(x, y)
    mouse = { id, x: p.x, y: p.y, since: clock }
    downKey = hit(p)
    if (mode !== 'game' || paused) return
    if (downKey === 'eat') round.down()
    else if (
      !isCourse() &&
      !downKey &&
      p.x > 10 &&
      p.x < 380 &&
      p.y > worldH * 0.46 &&
      p.y < worldH * 0.804
    )
      downKey = 'plate'
  }
  function release(x, y, id, cancel) {
    if (!mouse || mouse.id !== id) return
    const origin = mouse,
      b = downKey
    step(api.now())
    mouse = null
    downKey = ''
    if (b === 'eat') {
      if (round) round.up()
      return
    }
    if (b.startsWith('piece') && clock - origin.since >= 320) {
      draw()
      return
    }
    if (
      cancel ||
      sleeping ||
      (mode === 'game' && round.frozen) ||
      (mode === 'result' && clock - at < 275)
    )
      return
    const p = loc(x, y),
      dist = Math.hypot(origin.x - p.x, origin.y - p.y)
    if (b === 'plate' && !paused && mode === 'game') {
      if (dist > 37) {
        round.shuffle()
        return
      }
      let closest = null,
        bestD = 1.02
      for (let i = round.food.length - 1; i >= 0; i--) {
        const item = round.food[i]
        if (item.gone) continue
        const f = where(item)
        let d = Math.hypot(origin.x - f.x, origin.y - f.y) / (f.n * 0.53)
        if (d < bestD) {
          closest = item
          bestD = d
        }
      }
      if (closest && !round.ready) round.choose(closest)
      else if (round.ready) note('凑齐了，按下方偷吃！', 900)
    } else if (b && b === hit(p) && dist < 28) activate(b)
    draw()
  }
  function resize() {
    if (round) round.up()
    mouse = null
    downKey = ''
    setSize()
    draw()
  }
  function quit() {
    destroyed = true
    api.cancel(loop)
    api.music(false)
    api.silence()
  }
  function key(k, on) {
    if (k === ' ' && mode === 'game' && !paused) {
      if (on) down(X + 195 * S, Y + worldH * 0.884 * S, -23)
      else release(X + 195 * S, Y + worldH * 0.884 * S, -23)
      return
    }
    if (!on) return
    if (k === 'Enter' && (mode === 'end' || mode === 'home' || mode === 'help')) {
      api.unlock()
      start()
    }
    if (k === 'Escape' && mode === 'game') {
      if (paused) resume()
      else pause()
    }
    if (k === 'r' && mode === 'game' && !paused) {
      if (isCourse()) activate('undo')
      else round.shuffle()
    }
  }
  setSize()
  sprites.forEach(load)
  if (api.wide) {
    const im = api.image()
    imgs.wide = im
    im.onload = () => {
      loaded.wide = true
    }
    im.src = api.path + 'assets/wide.jpg'
  }
  render()
  return {
    down,
    release,
    resize,
    hide,
    show,
    quit,
    sharing,
    key,
    inspect: () => ({
      mode,
      round,
      paused,
      buttons,
      worldH,
      X,
      Y,
      S,
      muted: soundMode === 'off',
      soundMode,
      school,
      visitor,
      practice,
    }),
  }
}
module.exports = init
