'use strict'
const assert = require('node:assert/strict')
const { Desk } = require('./project/desk')
const { profile, deal, brief } = require('./project/endless')
const layouts = require('./project/layouts')
const sum = (a) => a.reduce((v, n) => v + n, 0)
const stats = {
  stages: 0,
  pages: 0,
  points: 0,
  barriers: 0,
  joinedMeals: 0,
  magnetStages: 0,
  pulls: 0,
  sealedPulls: 0,
}
const next = (d) => d.advance(d.moment.end - d.time)
function verifyLayouts() {
  let checked = 0
  for (const [size, entries] of Object.entries(layouts)) {
    for (const entry of entries) {
      const [sets, code] = entry.split('|'),
        cols = sets.split('.').map((s) => Array.from(s, Number))
      const count = Array(8).fill(0)
      assert(cols.length <= 12)
      assert.equal(code.length, 3 * Number(size))
      assert.equal(sum(cols.map((c) => c.length)), code.length)
      let matched = 0
      for (const mark of code) {
        const k = cols[parseInt(mark, 16)].shift()
        assert(Number.isInteger(k) && k >= 0 && k <= 7)
        if (++count[k] === 3) {
          count[k] = 0
          matched++
        }
        assert(sum(count) < 5, 'unrecoverable fifth tray item in catalog')
      }
      assert.equal(matched, +size)
      assert(cols.every((c) => !c.length))
      assert.equal(sum(count), 0)
      checked++
    }
  }
  console.log('PASS independently replayed', checked, 'catalog paths with a five-slot tray')
}
function verifyClock(stage, q) {
  const d = new Desk({ stage, seed: 3435 })
  assert.equal(q.dark, stage >= 11 && stage % 6 === 5)
  assert.equal(q.double, stage >= 12 && stage % 6 === 0)
  assert(!(q.dark && q.double))
  assert(q.safe >= 1000 && q.safe <= 2140)
  assert(q.warn >= 420 && q.warn <= 690)
  assert(q.watch >= 780 && q.watch <= 1170)
  assert(q.peek >= 50 && q.peek <= 86)
  if (q.dark) assert(brief(stage).includes('熄灯'))
  if (q.double) assert(brief(stage).includes('突击检查'))
  for (let i = 0; i < 10; i++) {
    const { name, from, end, bluff } = d.moment,
      duration = end - from
    assert.equal(name, 'teach')
    assert.equal(from, d.time)
    assert.equal(d.echo, q.double && i % 3 === 1)
    if (d.echo) assert.equal(duration, 830)
    else if (!i) assert.equal(duration, q.safe + 1040)
    else assert(duration >= q.safe && duration <= q.safe + 640)
    if (bluff !== -1) {
      assert(!d.echo)
      assert(bluff > from && bluff <= end - 650)
    }
    next(d)
    assert.equal(d.moment.name, 'warning')
    assert.equal(d.moment.end - d.time, q.warn + (i ? 0 : 80))
    next(d)
    assert.equal(d.moment.name, 'watch')
    assert(d.moment.end - d.time >= q.watch && d.moment.end - d.time <= q.watch + 375)
    next(d)
    assert.equal(d.moment.name, 'turn')
    assert.equal(d.moment.end - d.time, 440)
    next(d)
  }
  assert.equal(d.end, null)
  assert.equal(d.strikes, 0)
}
function teach(d) {
  for (let i = 0; d.moment.name !== 'teach'; i++) {
    assert(i < 4)
    next(d)
  }
}
function eat(d, n = d.queue.length) {
  assert(n > 0 && n <= d.queue.length)
  const target = d.meals + n
  for (let i = 0; d.meals < target; i++) {
    assert(i < 6, 'teacher cycle made no progress')
    teach(d)
    const ms = (target - d.meals) * 3 * d.biteMs - d.mouth
    assert(d.down())
    assert(d.held)
    d.advance(Math.min(ms, d.moment.end - d.time))
    d.up()
  }
  assert.equal(d.meals, target)
}
// A magnetic pickup can remove a later copy of a repeated kind. Search for a
// fresh route and backtrack from a full tray, explicitly tracking buried steals.
function magnetPlan(cols, locks, charges) {
  const counts = Array(8).fill(0),
    dead = new Set()
  function visit(matched, left, held) {
    if (cols.every((a) => !a.length)) return []
    const key = cols.map((a) => a.join('')).join('.') + '#' + left
    if (dead.has(key)) return null
    const visible = counts.slice(),
      moves = []
    cols.forEach((a, i) => {
      if (a.length && locks[i] <= matched) visible[a.at(-1)]++
    })
    cols.forEach((a, i) => {
      if (!a.length || locks[i] > matched) return
      const k = a.at(-1),
        n = counts[k],
        win = n === 2 || (n === 1 && left > 0)
      if (held >= 4 && !win) return
      const priority =
        Number(win) * 10000 +
        Number(visible[k] >= 3) * 1000 +
        n * 100 +
        Number(visible[a.at(-2)] === 2) * 20 +
        a.length
      moves.push({ i, k, n, priority })
    })
    moves.sort((a, b) => b.priority - a.priority)
    for (const { i, k, n } of moves) {
      cols[i].pop()
      let pull = -1,
        at = -1,
        distance = Infinity
      if (n === 1 && left) {
        cols.forEach((a, j) => {
          const index = a.lastIndexOf(k),
            depth = a.length - index - 1
          if (index >= 0 && depth < distance) {
            pull = j
            at = index
            distance = depth
          }
        })
        assert(pull >= 0)
        cols[pull].splice(at, 1)
      }
      const won = n === 2 || pull >= 0
      counts[k] = won ? 0 : n + 1
      const rest = visit(matched + Number(won), left - Number(pull >= 0), held + (won ? -n : 1))
      counts[k] = n
      if (pull >= 0) cols[pull].splice(at, 0, k)
      cols[i].push(k)
      if (rest) return [{ i, k }, ...rest]
    }
    dead.add(key)
    return null
  }
  return visit(0, charges, 0)
}
function play(stage, seed, cards = []) {
  const q = profile(stage)
  assert.equal(sum(q.plates), q.total)
  assert(q.plates.every((n) => n >= 6 && n <= 10))
  assert.equal(q.plates.length, Math.ceil(q.total / 10))
  const events = {},
    magnet = cards.includes('magnet')
  let pending = [],
    lastBlock
  const d = new Desk({
    stage,
    seed,
    cards,
    emit: (type, data) => {
      events[type] = (events[type] || 0) + 1
      if (type === 'blocked') lastBlock = data
      if (type === 'page') assert.equal(data.n, d.page + 1)
      if (type === 'combo' && d.ready) {
        assert(d.held)
        stats.joinedMeals++
      }
      if (type === 'pull') {
        stats.pulls++
        if (d.locked(data.i)) stats.sealedPulls++
      }
    },
  })
  assert.equal(d.stage, stage)
  assert.equal(d.seed, seed)
  assert.equal(d.total, q.total)
  let expectedOffset = 0
  for (let page = 0; page < q.plates.length; page++) {
    const { stacks, locks, route } = deal(stage, seed, page, q)
    assert.equal(d.page, page)
    assert.equal(d.offset, expectedOffset)
    assert.equal(d.matched, expectedOffset)
    assert.equal(d.tray.length, 0)
    assert(!d.canUndo)
    assert.equal(stacks.length, 12)
    assert.deepEqual(d.stacks, stacks)
    assert.deepEqual(d.locks, locks)
    assert.equal(route.length, q.plates[page] * 3)
    assert(locks.filter(Boolean).length <= q.seal)
    assert(locks.every((l) => Number.isInteger(l) && l >= 0 && l <= 4))
    assert.equal(sum(stacks.map((a) => a.length)), route.length)
    if (d.magnetLeft) {
      pending = magnetPlan(stacks, locks, d.magnetLeft)
      assert(pending, 'no winning route with magnet at stage ' + stage + ' seed ' + seed)
    } else {
      pending = route.map((i) => ({ i, k: stacks[i].pop() }))
      assert(stacks.every((a) => !a.length))
    }
    let lastMatch = -1
    while (pending.length) {
      if (d.queue.length === 2) eat(d)
      const local = d.matched - expectedOffset
      if (local !== lastMatch) {
        lastMatch = local
        for (let j = 0; j < locks.length; j++) {
          const left = Math.max(0, locks[j] - local)
          assert.equal(d.locked(j), left)
          if (!left || !d.stacks[j].length) continue
          const h = d.stacks[j].length,
            num = d.tray.length
          lastBlock = null
          assert.equal(d.pick(j), false)
          assert(lastBlock && lastBlock.reason === 'sealed' && lastBlock.left === left)
          assert.equal(d.stacks[j].length, h)
          assert.equal(d.tray.length, num)
          stats.barriers++
        }
      }
      const { i, k } = pending.shift()
      assert.equal(d.locked(i), 0)
      assert.equal(d.stacks[i].at(-1), k)
      assert(d.pick(i), 'rejected certified move at ' + stage + ' #' + page)
      assert.equal(d.meals + d.queue.length, d.matched)
      assert(d.tray.length < d.limit && d.queue.length <= 2)
      assert.equal(d.undos, 1)
      stats.points++
    }
    expectedOffset += q.plates[page]
    assert.equal(d.matched, expectedOffset)
    assert.equal(d.page, Math.min(page + 1, q.plates.length - 1))
    assert.equal(d.tray.length, 0)
    if (!magnet) stats.pages++
  }
  if (d.queue.length) eat(d)
  assert.equal(d.end, 'clear')
  assert.equal(events.end, 1)
  assert.equal(events.page, q.plates.length - 1)
  assert.equal(d.meals, q.total)
  assert.equal(d.bites, q.total * 3)
  assert.equal(d.strikes, 0)
  assert.equal(d.mouth, 0)
  assert(!d.held)
  assert(d.stacks.every((a) => !a.length))
  if (magnet) {
    assert.equal(events.pull, 2)
    stats.magnetStages++
  } else stats.stages++
}
function heldAcrossPlate() {
  const d = new Desk({ stage: 7, seed: 1346 })
  const { route } = deal(d.stage, d.seed, 0, d.rules)
  for (const i of route.slice(0, -1)) {
    if (d.queue.length === 2) eat(d, 1)
    assert(d.pick(i))
  }
  if (d.queue.length === 2) eat(d, 1)
  assert.equal(d.queue.length, 1)
  teach(d)
  while (d.moment.end - d.time < 1080) {
    next(d)
    teach(d)
  }
  const prior = d.queue[0],
    before = d.meals
  assert(d.down())
  d.advance(119)
  assert(d.pick(route.at(-1)))
  assert.equal(d.page, 1)
  assert.equal(d.mouth, 119)
  assert(d.held)
  assert.equal(d.queue.length, 2)
  assert.equal(d.queue[0], prior)
  d.advance(961)
  assert.equal(d.meals, before + 1)
  assert(d.held)
  assert.equal(d.queue.length, 1)
  d.up()
  console.log('PASS changing plates preserves queued meals, active hold and partial bite progress')
}
verifyLayouts()
heldAcrossPlate()
let previous = 0
const stages = Array.from({ length: 994 }, (_, i) => i + 7).concat([
  1001,
  9999,
  65536,
  1000000,
  2147483646,
  4294967297,
  Number.MAX_SAFE_INTEGER,
])
for (const stage of stages) {
  const q = profile(stage)
  assert(q.total >= previous)
  previous = q.total
  verifyClock(stage, q)
  const seed = 1 + ((Math.imul(stage, 4734367) >>> 0) % 2147483646)
  play(stage, seed)
  play(stage, seed, ['magnet', 'buddy', 'speed'])
}
assert(stats.barriers > 0 && stats.joinedMeals > 0)
console.log(
  'PASS lessons 7-1000 and large IDs, seals, clock, dark/echo flags, multi-plate play and power-ups',
  stats
)
if (!process.argv.includes('--model-only')) {
  const { native } = require('./test-native.cjs')
  const key = 'judeng_snack_school2'
  const snapshot = (e) => JSON.stringify(e.storage[key])
  function advance(e, ms) {
    while (ms > 0) {
      const step = Math.min(ms, 480)
      e.adv(step)
      ms -= step
    }
  }
  function munch(e) {
    const d = e.state().round,
      target = d.matched
    let guard = 0
    while (d.meals < target) {
      assert(++guard < 16, 'could not finish the queue')
      if (d.moment.name !== 'teach') {
        advance(e, d.moment.end - d.time)
        continue
      }
      const p = e.button('eat')
      e.fire('onTouchStart', p)
      assert(d.held)
      advance(e, Math.min(d.moment.end - d.time, (target - d.meals) * 3 * d.biteMs - d.mouth))
      e.fire('onTouchEnd', p)
    }
  }
  function clearNative(e, n) {
    const d = e.state().round
    assert.equal(e.state().mode, 'game')
    assert.equal(d.stage, n)
    assert(e.state().practice)
    assert.deepEqual(d.cards, [])
    assert.equal(e.hooks.onShareAppMessage().query, 'desk=' + d.seed + '&lesson=' + n)
    for (let page = 0; page < d.rules.plates.length; page++) {
      assert.equal(d.page, page)
      const { route } = deal(n, d.seed, page, d.rules)
      const sealed = d.stacks.findIndex((a, i) => a.length && d.locked(i))
      if (sealed >= 0) {
        const prior = d.stacks[sealed].length
        e.tap('piece' + sealed)
        assert.equal(d.stacks[sealed].length, prior)
      }
      for (const i of route) {
        if (d.queue.length === 2) munch(e)
        const before = d.stacks[i].length
        assert.equal(d.locked(i), 0)
        e.tap('piece' + i)
        if (d.page === page) assert.equal(d.stacks[i].length, before - 1)
      }
    }
    munch(e)
    assert.equal(d.end, 'clear')
    assert.equal(d.strikes, 0)
    assert.equal(d.undos, 1)
    assert.equal(e.state().mode, 'result')
    advance(e, 300)
    assert(e.state().buttons.some((b) => b.id === 'climb'))
    assert(!e.state().buttons.some((b) => b.id === 'draft'))
  }
  for (const start of [7, 12, 30, 60]) {
    const old = {
      version: 3,
      level: 4,
      seed: 53775,
      cards: ['buddy', 'speed', 'pocket'],
      pin: 1,
      pending: start === 12,
      badges: [2, 1, 1, start === 12 ? 2 : 0, 0, 0],
      complete: 0,
    }
    const e = native({ query: {}, storage: start === 7 ? {} : { [key]: old } })
    const before = snapshot(e),
      main = e.storage[key]
    e.tap('jump')
    assert.equal(e.state().mode, 'jump')
    e.tap('hard' + start)
    clearNative(e, start)
    assert.equal(snapshot(e), before)
    e.tap('climb')
    clearNative(e, start + 1)
    assert.equal(snapshot(e), before)
    e.tap('courseShare')
    assert(e.invites.at(-1).query.includes('lesson=' + (start + 1)))
    e.tap('learn')
    if (main.pending) assert.equal(e.state().mode, 'draft')
    else {
      assert(!e.state().practice)
      assert.equal(e.state().round.stage, main.level)
      assert.equal(e.state().round.seed, main.seed)
      assert.deepEqual(e.state().round.cards, main.cards)
    }
    assert.equal(snapshot(e), before)
    e.app.quit()
  }
  {
    const e = native({ query: { desk: '1869', lesson: '11' } })
    const before = snapshot(e)
    e.tap('start')
    const d = e.state().round
    assert(d.rules.dark)
    advance(e, d.moment.end - d.time)
    advance(e, d.moment.end - d.time)
    assert.equal(d.moment.name, 'watch')
    assert(e.logs.some((s) => String(s).includes('熄灯！')))
    clearNative(e, 11)
    e.tap('climb')
    clearNative(e, 12)
    assert(e.logs.some((s) => String(s).includes('又回头了')))
    assert.equal(snapshot(e), before)
    e.app.quit()
  }
  console.log(
    'PASS native jump 7/12/30/60, next-stage climb, dark and double-watch rendering, pending and active main profiles untouched'
  )
}
