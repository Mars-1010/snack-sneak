'use strict'
const { CARDS, STICKERS, pairFor, lessonName } = require('./school')
const { brief } = require('./endless')
const artNames = STICKERS.slice(0, 6).concat([
  '卷王眼镜',
  '躲课忍者',
  '外卖骑士',
  '满分博士',
  '熬夜冠军',
  '教导主任',
])
const accents = ['#38d2ba', '#ffe068', '#bb99fa', '#ffa874', '#8dc9ff', '#ff94bc']
const stickerTitle = (i) => artNames[i % 12] + (i < 12 ? '' : ' · ' + (i + 1))
const { names } = require('./round')
const ink = '#21192b',
  cream = '#fff8e0',
  yellow = '#ffdb33',
  red = '#ff4938',
  green = '#096342',
  white = '#ffffff'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function position(i, n, h) {
  const cols = n > 9 ? 4 : 3,
    rows = Math.ceil(n / cols),
    w = 338 / cols,
    hh = (h * 0.356 - 33) / rows
  return {
    x: 26 + w * ((i % cols) + 0.5),
    y: h * 0.309 + 17 + hh * (Math.floor(i / cols) + 0.5),
    w,
    hh,
    size: Math.min(w * 0.93, hh * 1.03),
  }
}
function slot(i, n) {
  return 195 + (i - (n - 1) * 0.5) * (n === 6 ? 56 : 64)
}
function make(kit) {
  const {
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
  } = kit
  function sticker(i, x, y, w, angle, shiny) {
    c.save()
    c.translate(x, y)
    c.rotate(angle || 0)
    if (shiny) oval(0, 0, w * 0.495, w * 0.495, '#ffce34', ink, 2)
    const index = i % 12
    if (i >= 12) {
      oval(0, 0, w * 0.465, w * 0.465, accents[Math.floor(i / 6) % 6], ink, 2.5)
      oval(0, 0, w * 0.438, w * 0.438, '#fff9e3', shiny ? '#ffba00' : white, 2)
    }
    if (loaded['s' + index]) c.drawImage(imgs['s' + index], -w * 0.5, -w * 0.5, w, w)
    else food([2, 1, 3, 6, 4, 0][i % 6], 0, 0, w * 0.74, 0, true)
    if (i >= 12) {
      rect(
        -w * 0.245,
        w * 0.274,
        w * 0.49,
        w * 0.19,
        w * 0.055,
        shiny ? yellow : accents[Math.floor(i / 6) % 6],
        ink,
        2
      )
      label('No.' + (i + 1), 0, w * 0.37, w * 0.132, ink, w * 0.432)
    }
    if (shiny) {
      badge(w * 0.35, -w * 0.33, w * 0.117, -0.2)
      badge(-w * 0.35, w * 0.32, w * 0.077, 0.1)
    }
    c.restore()
  }
  function cardIcon(id, x, y, size) {
    const a = CARDS[id],
      s = size / 50
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    c.rotate(-0.09)
    rect(-22, -22, 44, 48, 9, ink)
    rect(-22, -24, 44, 47, 9, a.color, ink, 2.5)
    rect(-18, -20, 36, 39, 6, null, '#ffffff9a', 2)
    if (size < 35) label(a.tag, 0, 1, 25, ink, 32, cream, 2)
    else if (id === 'magnet') {
      food(2, -5, 6, 28, -0.32, true)
      for (const off of [-1, 1]) {
        const pts = [-7 + off * 4, 7, 15 + off * 6, -18]
        line(pts, ink, 4.6)
        line(pts, off < 0 ? '#ffe33d' : '#f57634', 2)
      }
      badge(-13, -13, 5, 0.12)
    } else if (id === 'speed') {
      oval(-9, -8, 6, 6, '#d48537', ink, 1.6)
      oval(9, -8, 6, 6, '#d48537', ink, 1.6)
      oval(0, 1, 14, 13, '#dc913f', ink, 1.6)
      for (const side of [-1, 1]) {
        oval(side * 9, 6, 9, 8, cream, ink, 1.2)
        oval(side * 6, -3, 2.2, 2.7, ink)
        oval(side * 11, 5, 3, 2, '#ffa577')
      }
      oval(0, 2, 2.8, 2, ink)
      rect(-2, 5, 4, 5, 1, white, ink, 1)
    } else if (id === 'pocket') {
      food(1, 0, -6, 33, -0.19, true)
      line([-15, -3, 15, -3, 13, 11, 0, 17, -13, 11], ink, 2, true, '#2d8ae2')
      line([-14, 0, 14, 0], cream, 1.6)
      badge(0, 7, 6, 0.1)
    } else if (id === 'shield') {
      line([0, -18, -16, -11, -14, 5, -10, 11, 0, 18, 10, 11, 14, 5, 16, -11], ink, 2, true, cream)
      line([0, -14, -12, -9, -9, 6, 0, 14, 9, 6, 12, -9], ink, 1.4, true, '#7057d9')
      badge(0, -2, 9, 0.15)
    } else if (id === 'rewind') {
      c.rotate(-0.54)
      rect(-17, -10, 32, 21, 5, '#ff7098', ink, 2)
      rect(-17, -10, 13, 21, 4, cream, ink, 2)
      rect(-6, -10, 9, 21, 1, '#6ecade', ink, 1.2)
      c.rotate(0.54)
      line([-15, 13, -9, 13], ink, 1.8)
      line([-6, 15, -3, 14], ink, 1.6)
    } else {
      food(1, -6, -4, 31, -0.16, true)
      food(6, 7, 4, 29, 0.18, true)
      badge(11, -13, 5, 0.22)
    }
    c.restore()
  }
  function panel(x, y, w, h, bg) {
    rect(x, y + 6, w, h, 24, ink, ink, 3)
    rect(x, y, w, h, 24, bg || cream, ink, 3)
  }
  function board(s) {
    const { h, clock, r, f, beat, burst, toss, msg, shout, matchedAt, signals } = s
    const danger = ['watch', 'warning'].includes(r.moment.name),
      watch = r.moment.name === 'watch'
    const up = r.queue.length > 0,
      full = r.queue.length >= 2,
      first = r.stage === 1,
      room = r.limit - r.tray.length
    const last = r.meals === r.total - 1
    const dark = r.rules.dark && watch
    if (r.rules.dark)
      rect(-s.marginX, -s.marginY, 390 + s.marginX * 2, h * 0.32 + s.marginY, 0, '#1e125b75')
    cat(f[0], f[1], 193, h * 0.073, h * 0.342)
    if (danger) {
      rect(
        -s.marginX,
        -s.marginY,
        390 + s.marginX * 2,
        h + s.marginY * 2,
        0,
        watch ? '#ff321c38' : '#ff831419'
      )
      for (let j of [-1, 1]) {
        line([195 + j * 88, h * 0.196, 195 + j * 103, h * 0.173], yellow, 5)
        line([195 + j * 90, h * 0.214, 195 + j * 114, h * 0.208], yellow, 5)
      }
    }
    iconButton('audio', 31, 30)
    iconButton('pause', 359, 30)
    rect(60, 12, 270, 36, 15, cream, ink, 2.6)
    badge(79, 30, 10, 0.1)
    label('第 ' + r.stage + ' 课', 122, 31, 16, ink, 66)
    line([163, 19, 163, 40], '#cfac75', 1.5)
    label('吃掉 ' + r.meals + ' / ' + r.total + ' 份', 229, 31, 16, green, 112)
    for (let j = 0; j < 2; j++) {
      c.save()
      c.translate(292 + j * 21, 30)
      c.scale(0.7, 0.73)
      c.beginPath()
      c.moveTo(0, 11)
      c.bezierCurveTo(-23, -4, -7, -16, 0, -6)
      c.bezierCurveTo(7, -16, 23, -4, 0, 11)
      c.fillStyle = j < 2 - r.strikes ? red : '#d2c8b8'
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = 1.6
      c.stroke()
      c.restore()
    }
    const txt = r.echo
      ? danger
        ? '又回头了！'
        : '再看一眼。'
      : danger
        ? watch
          ? '嘴没动吧？'
          : r.held
            ? '快松手！'
            : '嘘！别嚼！'
        : f[0] === 'turn'
          ? '嗯？'
          : r.held
            ? '谁在嚼？'
            : last && up
              ? '最后一份！'
              : r.meals
                ? '别以为我瞎。'
                : first
                  ? '看黑板！'
                  : '你藏哪儿了？'
    talk(txt, 75, h * 0.166, 113, -0.08, danger)
    if (r.cards.length) {
      r.cards.forEach((k, i) => {
        const x = 341 - i * 31
        cardIcon(k, x, h * 0.154 + (i % 2) * 4, 30)
      })
      label('看装备', 337 - (r.cards.length - 1) * 14, h * 0.154 + 31, 13, cream, 91, ink, 3)
      target('pack', 245, h * 0.154 - 25, 134, 70)
    } else {
      label('本课贴纸', 326, h * 0.123, 13, cream, 87, ink, 3)
      sticker(r.stage - 1, 325, h * 0.19, 57, -0.1, false)
    }
    if (r.stage > 6) {
      const y = h * 0.23
      rect(20, y - 12, 107, 25, 10, r.rules.double ? '#ff7153' : '#253445', cream, 1.6)
      label(
        (r.rules.double ? '连查' : r.rules.dark ? '熄灯' : '第') +
          ' ' +
          (r.page + 1) +
          '/' +
          r.rules.plates.length +
          ' 盘',
        73,
        y + 1,
        14,
        white,
        97
      )
    }
    table(h * 0.277, h)
    tray(h * 0.309, h * 0.356)
    const n = r.stacks.length
    const remaining = r.stacks.reduce((a, b) => a + b.length, 0)
    const sealed = r.locks.some((v, i) => v && r.locked(i) && r.stacks[i].length)
    const headline = dark
      ? '熄灯！看不见底下了'
      : watch
        ? '只能拿，不能吃'
        : danger
          ? '猫要回头，松手！'
          : full
            ? '嘴里塞满了，先吃！'
            : msg ||
              (!remaining
                ? '清盘了，把嘴里的吃掉！'
                : room === 1
                  ? '只剩一格，找一对的第三个！'
                  : first
                    ? '点三个相同的零食'
                    : r.magnetLeft
                      ? '点两件相同的，筷子帮你夹！'
                      : sealed
                        ? '先凑三件，撕开封条'
                        : r.stage > 6 && r.matched === r.offset
                          ? '先挪两件，找出第三件'
                          : r.stage >= 3 && !r.matched
                            ? '先拿一件，翻出底下的第三件'
                            : '拿走上层，看看底下藏了啥')
    const hw = clamp(headline.length * 17 + 32, 168, 342)
    rect(195 - hw * 0.5, h * 0.289 - 16, hw, 32, 14, danger ? red : yellow, ink, 2.5)
    label(headline, 195, h * 0.289, 16, danger ? white : ink, hw - 16)
    for (let i = 0; i < n; i++) {
      const a = r.stacks[i],
        p = position(i, n, h)
      const depth = a.length,
        hi = a[depth - 1],
        x = p.x,
        y = p.y,
        sz = p.size
      if (!depth) {
        oval(x, y, sz * 0.32, sz * 0.19, '#dfbd7630')
        continue
      }
      const tilt = 0.13 * Math.sin(r.seed * 0.23 + i * 13),
        sway = Math.sin(clock / 370 + i) * 0.018
      const match = r.tray.filter((v) => v === hi).length
      if (
        match >= 2 ||
        (first && match > 0) ||
        (first && !r.meals && !r.tray.length && hi === 2 && !up)
      ) {
        oval(x, y, sz * 0.53, sz * 0.46, '#ffdd5866', '#ffa511', 2.1 + beat)
      }
      if (depth > 1 && !dark) {
        food(a[depth - 2], x + sz * 0.155, y + sz * 0.128, sz * 0.835, tilt + 0.42, true, 0.94)
        oval(x - 4, y + sz * 0.16, sz * 0.39, sz * 0.2, '#3f160f40')
      }
      const bump = signals[i] === undefined ? 0 : Math.max(0, 1 - (clock - signals[i]) / 240)
      food(
        hi,
        x - (depth > 1 ? sz * 0.078 : 0),
        y - (depth > 1 ? sz * 0.08 : 0) - bump * 7,
        sz * (1 + 0.12 * bump),
        tilt + sway,
        true
      )
      if (depth > 1) {
        const tx = x + sz * 0.334,
          ty = y + sz * 0.285
        oval(tx, ty, 11, 11, ink)
        label(depth, tx, ty, 13, white, 18)
      }
      const seal = r.locked(i)
      if (seal) {
        c.save()
        c.translate(x, y)
        c.rotate(-0.25)
        const w = sz * 0.88
        rect(-w / 2, -12, w, 24, 5, '#ffdb52', ink, 2.4)
        for (let d of [-1, 1]) {
          line([d * (w * 0.5 - 5), -8, d * (w * 0.5 - 5), 8], '#c75d20', 2)
        }
        label('消 ' + seal + ' 组', 0, 0, 13, ink, w - 15)
        c.restore()
      }
      target('piece' + i, x - p.w / 2 + 1, y - p.hh / 2 + 1, p.w - 2, p.hh - 2)
    }
    if (s.peek >= 0 && r.stacks[s.peek].length) {
      const i = s.peek,
        a = r.stacks[i],
        p = position(i, n, h)
      rect(p.x - p.w * 0.47, p.y - p.hh * 0.475, p.w * 0.94, p.hh * 0.95, 14, null, '#fa571c', 4)
      const cy = h * 0.744
      rect(15, cy - 36, 360, 72, 16, '#231b2d', cream, 2.5)
      if (dark) label('熄灯了，等它转回去再看', 195, cy, 18, cream, 329)
      else {
        label('从上到下', 72, cy, 16, yellow, 98)
        for (let j = 0; j < Math.min(a.length, 3); j++) {
          const xx = 154 + j * 76
          if (j) line([xx - 42, cy - 6, xx - 35, cy, xx - 42, cy + 6], cream, 3)
          food(a[a.length - 1 - j], xx, cy, 53, 0, false)
        }
        if (a.length > 3) label('…', 351, cy, 17, cream, 26)
      }
    }
    const slotY = h * 0.74,
      interval = r.limit === 6 ? 56 : 64,
      sw = Math.min(h * 0.069, interval - 5)
    if (!(s.peek >= 0 && r.stacks[s.peek].length)) {
      rect(15, slotY - sw * 0.5 - 6, 360, sw + 12, 17, '#533640', ink, 2.3)
      for (let i = 0; i < r.limit; i++) {
        const x = slot(i, r.limit),
          lastSlot = i === r.limit - 1
        rect(
          x - sw / 2,
          slotY - sw / 2,
          sw,
          sw,
          12,
          lastSlot && room === 1 ? '#ffae88' : cream,
          '#231626',
          2
        )
        if (i < r.tray.length) food(r.tray[i], x, slotY, sw * 0.95, -0.07, true)
        else if (lastSlot && room === 1) label('!', x, slotY + 1, 26, '#ad171b', 26)
        else oval(x, slotY, 4, 4, '#e5cc94')
      }
    }
    for (const a of toss) {
      const t = clamp((clock - a.born) / 210, 0, 1),
        u = 1 - (1 - t) * (1 - t)
      food(
        a.k,
        a.x + (a.tx - a.x) * u,
        a.y + (a.ty - a.y) * u - 47 * Math.sin(t * Math.PI),
        a.n * (1 - 0.25 * t),
        t * 1.8,
        false
      )
    }
    if (clock - matchedAt < 480) {
      const t = (clock - matchedAt) / 480
      c.save()
      c.globalAlpha = Math.min(1, 2 - 2 * t)
      label(shout, 195, h * 0.557 - t * 55, 33, yellow, 332, ink, 7)
      c.restore()
    }
    const by = h * 0.878,
      buttonText = watch
        ? '别动嘴！'
        : danger
          ? '先松手！'
          : r.held
            ? '嚼嚼嚼！'
            : up
              ? '按住偷吃'
              : '凑三件再吃'
    pill('undo', 61, by, 92, 53, '撤回 ' + r.undos, r.canUndo ? cream : '#dfd2bf', 16)
    pill('eat', 246, by, 251, 54, buttonText, danger ? red : up ? yellow : cream, up ? 22 : 18)
    if (up) {
      for (let j = 0; j < r.queue.length; j++)
        food(r.queue[j], 146 + j * 27, by - 1, 32, 0.08, false)
      const progress = clamp(r.mouth / (r.biteMs * 3), 0, 1)
      rect(144, by + 14, 208, 5, 3, '#bd812d')
      rect(144, by + 14, 208 * progress, 5, 3, green)
    }
    const desc =
      r.rules.double && r.echo
        ? '它会连查两次！松手，别硬吃'
        : dark
          ? '熄灯时记住位置，等它转回去'
          : watch
            ? '猫盯着时，可以继续凑三件'
            : danger
              ? '等它转回去再按'
              : up
                ? full
                  ? '已攒两份，长按可以一口气吃完'
                  : '按住吃，猫一回头就松手'
                : room === 1
                  ? '凑不成三件就会塞满，试试撤回'
                  : first
                    ? '三个一样的会自动凑成一份'
                    : r.stage >= 7
                      ? '长按零食看三层，松手不会拿走'
                      : r.undos
                        ? '格子满了会自动用掉一次撤回'
                        : '别把格子塞满，撤回用完了'
    label(s.peek >= 0 ? '松手收起，轻点才会拿走' : desc, 195, h * 0.961, 15, ink, 357, cream, 4)
  }
  function result(s) {
    const { r, h, clock, win, practice, at, friend } = s
    const yes = r.end === 'clear',
      milestone = r.stage % 6 === 0
    const time = clock - at
    const a = clamp(time / 500, 0, 1)
    const title = yes
      ? friend
        ? '第 ' + r.stage + ' 课，拿下！'
        : practice
          ? '补考通过！'
          : milestone
            ? '第 ' + Math.floor(r.stage / 6) + ' 册，集齐了！'
            : '第 ' + r.stage + ' 课，清盘！'
      : r.end === 'full'
        ? '口袋撑爆了！'
        : '抓到现行！'
    table(h * 0.456, h)
    label(title, 195, h * 0.099, 34, yellow, 357, ink, 7, '900')
    if (yes) {
      const x = 195,
        y = h * 0.303
      for (let j = 0; j < 11; j++) {
        const an = (j * 6.283) / 11 + clock * 0.00035
        badge(x + Math.cos(an) * h * 0.169, y + Math.sin(an) * h * 0.126, j % 2 ? 6 : 10, an)
      }
      sticker(
        r.stage - 1,
        x,
        y,
        h * 0.329 * (0.7 + 0.3 * a + 0.12 * Math.sin(a * Math.PI)),
        0.085 * Math.sin(clock * 0.003),
        win.stars === 2
      )
    } else cat('caught', Math.min(11, Math.floor(time / 52)), 195, h * 0.131, h * 0.457)
    panel(30, h * 0.456, 330, h * 0.199)
    label(
      yes
        ? friend
          ? '跳级挑战成功！'
          : (win.better ? (win.stars === 2 ? '金贴到手！' : '新贴纸！') : '贴纸已入册  ') +
            stickerTitle(r.stage - 1)
        : '还差 ' + (r.total - r.meals) + ' 份就能清盘',
      195,
      h * 0.501,
      24,
      yes ? '#b12e1d' : ink,
      307
    )
    label(
      yes
        ? '吃完 ' +
            r.meals +
            ' 份   ·   被抓 ' +
            r.strikes +
            ' 次   ·   ' +
            (r.undoUsed ? '用过撤回' : '没用撤回')
        : r.end === 'full'
          ? '先凑出一对，再翻下面那层。'
          : '猫转头时松手，嘴里的进度会保留。',
      195,
      h * 0.558,
      15,
      ink,
      298
    )
    label(
      yes
        ? friend
          ? '挑战局不影响你的闯关和贴纸'
          : practice
            ? '贴纸已保存，主线进度不变'
            : r.stage >= 6
              ? '下一课 · ' + brief(r.stage + 1)
              : win.stars === 2
                ? '零抓包，零撤回。你有点东西。'
                : '不被抓、不撤回，可以补拿金贴'
        : '装备都还在，这一课可以接着试',
      195,
      h * 0.606,
      14,
      green,
      302
    )
    pill(
      yes ? (friend ? 'climb' : practice ? 'album' : 'draft') : 'redo',
      195,
      h * 0.738,
      296,
      51,
      yes
        ? friend
          ? '接着挑战第 ' + (r.stage + 1) + ' 课'
          : practice
            ? '回贴纸册'
            : r.stage >= 6
              ? '挑装备，去第 ' + (r.stage + 1) + ' 课'
              : '抽三张，挑一张！'
        : '原盘再来一次',
      red,
      21
    )
    if (yes && !practice)
      pill('album', 113, h * 0.842, 140, 40, '贴纸册 ' + school.count, cream, 16)
    else if (yes || friend)
      pill(
        friend ? 'learn' : 'redo',
        113,
        h * 0.842,
        140,
        40,
        friend ? '我的闯关' : '原盘再来',
        cream,
        16
      )
    else pill('reroll', 113, h * 0.842, 140, 40, '换盘试试', yellow, 17)
    pill('courseShare', 276, h * 0.842, 146, 40, '叫同桌来', yellow, 17)
    pill('home', 195, h * 0.938, 139, 34, '回到教室', cream, 15)
  }
  function draft(s) {
    const { h, replace, clock } = s,
      swap = school.cards.length === 3
    table(h * 0.329, h)
    label(
      school.level >= 6
        ? '第 ' + (school.level + 1) + ' 课 · ' + lessonName(school.level + 1)
        : '课间！挑件装备',
      195,
      h * 0.087,
      33,
      yellow,
      352,
      ink,
      7
    )
    label(
      school.level >= 6
        ? brief(school.level + 1)
        : swap
          ? '装备满了。先选下方要换掉的卡'
          : '选一张带进第 ' + (school.level + 1) + ' 课，最多带三张',
      195,
      h * 0.152,
      16,
      cream,
      360,
      ink,
      3
    )
    const choices = school.choices
    choices.forEach((k, i) => {
      const spec = CARDS[k],
        x = 25,
        y = h * (0.216 + i * 0.164),
        w = 340,
        hh = h * 0.134
      panel(x, y, w, hh, cream)
      rect(x + 10, y + 9, 72, hh - 18, 13, spec.color, ink, 2)
      cardIcon(k, 71, y + hh / 2 + Math.sin(clock * 0.006 + i) * 2, 64)
      const combo = pairFor(
        k,
        school.cards.filter((v) => !swap || v !== replace)
      )
      label(spec.name, 191, y + hh * (combo ? 0.24 : 0.32), 22, ink, 163)
      label(spec.desc, 229, y + hh * (combo ? 0.535 : 0.7), 15, ink, 233)
      if (combo) {
        rect(113, y + hh * 0.663, 236, hh * 0.26, 9, '#bbf3c6')
        label('联动 · ' + combo.text, 231, y + hh * 0.795, 13, green, 227)
      }
      line([x + w - 33, y + hh * 0.21, x + w - 24, y + hh * 0.3, x + w - 33, y + hh * 0.39], ink, 3)
      target('take' + i, x, y, w, hh)
    })
    if (swap) {
      label(
        '将换掉「' + CARDS[replace].name + '」· 点其他卡改选',
        195,
        h * 0.73,
        15,
        ink,
        345,
        cream,
        4
      )
      school.cards.forEach((k, i) =>
        pill(
          'replace' + i,
          77 + i * 118,
          h * 0.8,
          107,
          38,
          CARDS[k].name,
          k === replace ? yellow : cream,
          15
        )
      )
      pill(
        'skip',
        195,
        h * 0.915,
        240,
        43,
        '保留装备，去第 ' + (school.level + 1) + ' 课',
        cream,
        16
      )
    } else {
      label('已装备', 195, h * 0.734, 17, ink, 343, cream, 4)
      if (school.cards.length)
        school.cards.forEach((k, i) => {
          const x = 195 + (i - (school.cards.length - 1) / 2) * 123
          cardIcon(k, x, h * 0.809, 43)
          label(CARDS[k].name, x, h * 0.863, 14, ink, 116, cream, 3)
        })
      else label('空空如也，就差你点一张。', 195, h * 0.817, 16, green, 324, cream, 4)
      pill('home', 195, h * 0.94, 191, 33, '先回教室，稍后选', cream, 15)
    }
  }
  function album(s) {
    const { h, choose, clock } = s
    table(h * 0.368, h)
    label('猫老师贴纸册', 193, h * 0.088, 33, yellow, 296, ink, 6)
    iconButton('close', 351, h * 0.079)
    const book = Math.floor(choose / 6),
      start = book * 6,
      section = school.badges.slice(start, start + 6)
    label(
      '第 ' +
        (book + 1) +
        ' 册   ·   ' +
        section.filter(Boolean).length +
        '/6   ·   金贴 ' +
        section.filter((v) => v === 2).length,
      195,
      h * 0.155,
      16,
      cream,
      233,
      ink,
      3
    )
    if (book > 0) pill('pagePrev', 48, h * 0.155, 58, 29, '上册', cream, 14)
    if (book <= Math.floor((school.level - 1) / 6))
      pill('pageNext', 342, h * 0.155, 58, 29, '下册', yellow, 14)
    panel(16, h * 0.202, 358, h * 0.538, '#fff9e8')
    for (let j = 0; j < 15; j++)
      line([22, h * (0.224 + j * 0.035), 365, h * (0.224 + j * 0.035)], '#95cff080', 1)
    for (let j = 0; j < 6; j++) {
      const i = start + j,
        x = 81 + (j % 3) * 114,
        y = h * (0.323 + Math.floor(j / 3) * 0.237),
        v = school.badges[i]
      if (i === choose) rect(x - 54, y - h * 0.093, 108, h * 0.197, 15, '#ffe58a', '#d89524', 2.3)
      if (v)
        sticker(
          i,
          x,
          y - 8,
          Math.min(105, h * 0.137),
          i === choose ? 0.07 * Math.sin(clock / 303) : -0.08 + i * 0.035,
          v === 2
        )
      else {
        oval(x, y - 8, 42, 40, '#eddfc0', '#c6ac77', 1.6)
        label('?', x, y - 7, 38, '#b6996b', 59)
      }
      label(
        v ? stickerTitle(i) : '第 ' + (i + 1) + ' 课',
        x,
        y + h * 0.071,
        15,
        v ? ink : '#77654a',
        105
      )
      if (school.pin === i) {
        badge(x + 39, y - 40, 11, 0.16)
      }
      target('badge' + i, x - 54, y - h * 0.093, 108, h * 0.197)
    }
    const has = school.badges[choose]
    label(
      !has
        ? '通关第 ' + (choose + 1) + ' 课，就能拿到「' + stickerTitle(choose) + '」'
        : has === 2
          ? '金贴到手！本课没被抓，也没用撤回。'
          : '不被抓、不撤回，能把这张升级为金贴。',
      195,
      h * 0.79,
      15,
      ink,
      352,
      cream,
      4
    )
    if (has) {
      pill(
        'pin',
        114,
        h * 0.867,
        158,
        43,
        school.pin === choose ? '从首页取下' : '贴到首页',
        yellow,
        17
      )
      pill('practice', 278, h * 0.867, 144, 43, has === 2 ? '再玩这课' : '再战拿金贴', red, 16)
    } else
      pill(
        'learn',
        195,
        h * 0.867,
        254,
        43,
        school.pending ? '去挑装备' : '去第 ' + school.level + ' 课',
        red,
        18
      )
    pill('close', 195, h * 0.958, 139, 30, '返回', cream, 15)
  }
  function jump(s) {
    const { h, clock } = s
    table(h * 0.32, h)
    iconButton('close', 350, h * 0.083)
    label('敢跳到第几课？', 178, h * 0.09, 31, yellow, 301, ink, 6)
    label('空手挑战，输赢都不改你的主线存档', 195, h * 0.166, 16, cream, 355, ink, 3)
    const list = [
      [7, '加餐时间', '两盘连上，得先挪开两件', 6],
      [12, '突击检查', '撕开封条，当心猫杀回马枪', 11],
      [30, '后排高手', '多盘连查，反应时间更短', 9],
      [60, '地狱晚自习', '封条更多，慢慢想，快点吃', 10],
    ]
    list.forEach(([n, name, tip, k], i) => {
      const y = h * (0.227 + 0.162 * i),
        hh = h * 0.133,
        x = 24,
        w = 342
      panel(x, y, w, hh, i === 3 ? '#ffdda9' : cream)
      sticker(k, 71, y + hh * 0.5, Math.min(hh * 0.92, 83), 0.07 * Math.sin(clock / 380 + i), false)
      label('第 ' + n + ' 课 · ' + name, 216, y + hh * 0.33, 19, ink, 197)
      label(tip, 220, y + hh * 0.69, 14, green, 212)
      line([337, y + hh * 0.42, 345, y + hh * 0.5, 337, y + hh * 0.58], ink, 3)
      target('hard' + n, x, y, w, hh)
    })
    pill('home', 195, h * 0.93, 188, 40, '回到我的进度', yellow, 17)
  }
  function guide(s) {
    const { h, r, pack, friend } = s,
      y = h * 0.5 - 234
    rect(-s.marginX, -s.marginY, 390 + s.marginX * 2, h + s.marginY * 2, 0, 'rgba(9,23,29,.68)')
    panel(19, y, 352, 468)
    iconButton('close', 333, y + 34)
    label(pack ? '这节课的装备' : '清空课桌怎么玩？', 179, y + 48, 23, ink, 252)
    const rules = [
      ['点三个相同的', '每凑三件就装成一份，最多攒两份。'],
      ['看准再拿', '格满自动撤回。次数耗尽就要重来。'],
      ['猫背对你，按住吃', '回头就松手，嘴里的进度还在。'],
      ['一直往后闯', '每六课集一册，装备接着用。'],
    ]
    if (pack) {
      r.cards.forEach((k, i) => {
        const a = CARDS[k],
          cy = y + 108 + i * 99
        cardIcon(k, 68, cy, 51)
        label(a.name, 222, cy - 14, 20, ink, 218)
        label(a.desc, 222, cy + 10, 13, ink, 231)
        const info = {
          magnet: '还能夹 ' + r.magnetLeft + ' 次 · 能穿封条',
          shield: '还能挡 ' + r.shieldLeft + ' 次',
          rewind: '可撤回 ' + r.undos + ' 次',
          buddy: '还差 ' + (r.buddyEvery - (r.matched % r.buddyEvery)) + ' 份触发',
          speed: '吃一份只要 0.63 秒',
          pocket: '共 ' + r.limit + ' 个格子',
        }
        label(info[k], 222, cy + 31, 13, green, 228)
      })
      const combo = r.cards.map((k) => pairFor(k, r.cards)).find(Boolean)
      if (combo) label('联动 · ' + combo.text, 195, y + 365, 15, green, 306)
      if (!r.cards.length) label('第一课过关就能挑装备。', 195, y + 160, 18, ink, 300)
    } else
      rules.forEach((rule, i) => {
        const cy = y + 111 + 76 * i
        food([2, 5, 1, 3][i], 62, cy, 49, -0.13, true)
        label(rule[0], 212, cy - 12, 18, ink, 245)
        label(rule[1], 211, cy + 15, 14, '#604438', 263)
      })
    pill(
      pack ? 'resume' : 'start',
      195,
      y + 412,
      261,
      47,
      pack ? '继续偷吃' : '懂了，开吃！',
      red,
      19
    )
  }
  return { board, result, draft, album, sticker, guide, jump }
}
module.exports = { make, position, slot }
