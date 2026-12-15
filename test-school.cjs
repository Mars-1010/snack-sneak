'use strict'
const assert = require('node:assert/strict')
const modelOnly = process.argv.includes('--model-only')
const { native } = modelOnly ? {} : require('./test-native.cjs')
const { CARDS, School, LESSONS, lessonName } = require('./project/school')
const { Desk } = modelOnly ? {} : require('./project/desk')
const key = 'judeng_snack_school2'
const clone = (v) => JSON.parse(JSON.stringify(v))
const state = (e) => e.state()
const school = (e) => state(e).school
const game = (e) => state(e).round
const has = (e, id) => state(e).buttons.some((b) => b.id === id)
const assertMode = (e, mode) => assert.equal(state(e).mode, mode)
const reload = (e, query = {}) => {
  const storage = clone(e.storage)
  e.app.quit()
  const fresh = native({ query, storage })
  assertMode(fresh, 'home')
  return fresh
}
function wait(e, ms) {
  while (ms > 0) {
    const n = Math.min(ms, 500)
    e.adv(n)
    ms -= n
  }
}
// Search from the exposed pieces only. No RNG access, deal order or hints.
function solve(stacks) {
  const dead = new Set(),
    h = stacks.map((a) => a.length),
    tray = Array(8).fill(0)
  function visit(used) {
    if (!h.some(Boolean)) return []
    const s = h.join('')
    if (dead.has(s)) return null
    const seen = tray.slice(),
      moves = []
    h.forEach((n, i) => {
      if (n) seen[stacks[i][n - 1]]++
    })
    h.forEach((n, i) => {
      if (!n) return
      const k = stacks[i][n - 1],
        under = stacks[i][n - 2]
      if (used === 4 && tray[k] !== 2) return
      // Prefer an immediate match, then a piece uncovering a third.
      const priority = (seen[k] >= 3 ? 1000 : 0) + tray[k] * 100 + (seen[under] === 2 ? 20 : 0) + n
      moves.push({ i, k, priority })
    })
    moves.sort((a, b) => b.priority - a.priority)
    for (const { i, k } of moves) {
      const count = tray[k]
      h[i]--
      tray[k] = (count + 1) % 3
      const tail = visit(used + (count === 2 ? -2 : 1))
      h[i]++
      tray[k] = count
      if (tail) return [i, ...tail]
    }
    dead.add(s)
    return null
  }
  const path = visit(0)
  if (!path) return null
  const result = []
  let group = []
  for (const i of path) {
    const k = stacks[i][--h[i]]
    group.push(i)
    tray[k] = (tray[k] + 1) % 3
    if (!tray[k]) {
      result.push(group)
      group = []
    }
  }
  return result
}
// All interaction goes through the same touch and frame listeners as the game.
function eat(e) {
  const d = game(e)
  const cost = 3 * d.biteMs - d.mouth
  while (d.moment.name !== 'teach' || d.moment.end - d.time < cost) wait(e, d.moment.end - d.time)
  const p = e.button('eat'),
    before = d.meals
  e.fire('onTouchStart', p)
  assert(d.held)
  wait(e, cost)
  e.fire('onTouchEnd', p)
  assert.equal(d.meals, before + 1)
  assert(!d.held)
}
function clear(e, undo = false) {
  assertMode(e, 'game')
  const d = game(e)
  assert(d instanceof Desk)
  assert(!d.cards.includes('magnet'))
  const route = solve(d.stacks)
  assert(route)
  if (undo) {
    const layout = clone(d.stacks)
    e.tap('piece' + route[0][0])
    e.tap('undo')
    assert.deepEqual(d.stacks, layout)
    assert.equal(d.undoUsed, true)
  }
  for (const p of route) {
    if (d.queue.length === 2) eat(e)
    for (const i of p) {
      const n = d.stacks[i].length
      e.tap('piece' + i)
      assert.equal(d.stacks[i].length, n - 1)
    }
  }
  while (d.queue.length) eat(e)
  assertMode(e, 'result')
  assert.equal(d.end, 'clear')
  assert.equal(d.meals, d.total)
  assert.equal(d.strikes, 0)
  assert.equal(d.bites, d.total * 3)
  // A tap right after the last bite must not accidentally accept a reward.
  if (has(e, 'draft')) {
    e.tap('draft')
    assertMode(e, 'result')
  }
  wait(e, 310)
}
function full(e) {
  const d = game(e),
    tops = d.stacks.map((a) => a.at(-1))
  const chosen = tops.map((k, i) => (tops.indexOf(k) === i ? i : -1)).filter((i) => i >= 0)
  assert(chosen.length >= d.limit)
  for (let i = 0; i < d.limit - 1; i++) e.tap('piece' + chosen[i])
  const last = 'piece' + chosen[d.limit - 1]
  for (let i = d.undos; i > 0; i--) {
    e.tap(last)
    assert.equal(d.undos, i - 1)
    assert.equal(d.end, null)
  }
  e.tap(last)
  assert.equal(d.end, 'full')
  assertMode(e, 'result')
  wait(e, 300)
}
function playThroughSix() {
  let e = native({ query: {}, storage: {} })
  assertMode(e, 'home')
  assert.equal(school(e).count, 0)
  assert.equal(school(e).complete, 0)
  assert.deepEqual(school(e).cards, [])
  e.tap('help')
  assertMode(e, 'help')
  e.tap('close')
  e.tap('album')
  e.tap('badge5')
  assert(!has(e, 'pin') && !has(e, 'practice'))
  e.tap('close')
  e.tap('start')
  let invite, board, gear
  for (let stage = 1; stage <= 6; stage++) {
    assertMode(e, 'game')
    assert.equal(game(e).stage, stage)
    assert.equal(game(e).seed, school(e).seed)
    assert.equal(game(e).cards.length, Math.min(3, stage - 1))
    assert.deepEqual(game(e).cards, school(e).cards)
    assert(!school(e).pending)
    if (stage === 2) {
      const original = clone(game(e).stacks),
        profile = clone(e.storage[key])
      e.tap('piece0')
      e.hooks.onHide()
      wait(e, 1300)
      e.hooks.onShow({})
      wait(e, 1)
      assert(state(e).paused)
      e.tap('resume')
      assert(!state(e).paused)
      e = reload(e)
      assert.deepEqual(e.storage[key], profile)
      e.tap('start')
      assert.deepEqual(game(e).stacks, original)
      assert.equal(game(e).tray.length, 0)
      e.tap('pack')
      assert(state(e).paused)
      e.tap('close')
      assert(!state(e).paused)
    }
    if (stage === 3) {
      const profile = clone(e.storage[key]),
        layout = clone(game(e).stacks)
      full(e)
      assert.deepEqual(e.storage[key], profile)
      e.tap('redo')
      assert.deepEqual(game(e).stacks, layout)
      assert.equal(game(e).time, 0)
      full(e)
      e.tap('reroll')
      assert.equal(game(e).seed, school(e).seed)
      assert.equal(school(e).count, 2)
      assert.equal(school(e).level, 3)
      assertMode(e, 'game')
    }
    if (stage === 5) {
      const checkpoint = clone(e.storage[key])
      e = reload(e)
      assert.deepEqual(e.storage[key], checkpoint)
      e.tap('start')
      assert.deepEqual(game(e).cards, checkpoint.cards)
      board = clone(game(e).stacks)
      gear = game(e).cards.slice()
      invite = e.hooks.onShareAppMessage().query
      assert.equal(
        invite,
        'desk=' +
          game(e).seed +
          '&lesson=5&gear=' +
          gear.map((k) => Object.keys(CARDS).indexOf(k)).join('')
      )
    }
    clear(e, stage === 1)
    assert.equal(school(e).count, stage)
    assert.equal(school(e).pin, 0, 'auto-pin only the first unlocked sticker')
    assert.equal(school(e).gold, stage - 1)
    assert.equal(school(e).badges[stage - 1], stage === 1 ? 1 : 2)
    assert.equal(school(e).pending, true)
    assert.equal(school(e).complete, stage === 6 ? 1 : 0)
    if (stage === 5) {
      e.tap('courseShare')
      assert.equal(e.invites.at(-1).query, invite)
    }
    e.tap('draft')
    assertMode(e, 'draft')
    if (stage === 1 || stage === 6) {
      const expected = school(e).choices.slice()
      if (stage === 1) {
        e.tap('home')
        assertMode(e, 'home')
      }
      e = reload(e)
      assert.equal(school(e).pending, true)
      assert.equal(school(e).complete, stage === 6 ? 1 : 0)
      e.tap('start')
      assertMode(e, 'draft')
      assert.deepEqual(school(e).choices, expected)
    }
    const existing = school(e).cards.slice(),
      choices = school(e).choices.slice()
    assert.equal(choices.length, 3)
    assert.equal(new Set(choices).size, 3)
    assert(choices.every((k) => !existing.includes(k)))
    if (stage === 5) {
      e.tap('skip')
      assert.deepEqual(game(e).cards, existing)
    } else {
      const take = choices.findIndex((k) => k !== 'magnet')
      assert(take >= 0)
      if (stage === 4) e.tap('replace1')
      if (stage === 6) e.tap('replace2')
      e.tap('take' + take)
      assertMode(e, 'game')
      const expected = existing.slice()
      if (stage === 4) expected[1] = choices[take]
      if (stage === 6) expected[2] = choices[take]
      if (stage <= 3) expected.push(choices[take])
      assert.deepEqual(school(e).cards, expected)
      assert.deepEqual(game(e).cards, expected)
    }
    assert.equal(school(e).pending, false)
    assert.equal(school(e).level, stage + 1)
  }
  assert.equal(school(e).complete, 1)
  assert.equal(school(e).count, 6)
  assert.equal(school(e).gold, 5)
  assert.equal(game(e).cards.length, 3)
  assert.equal(school(e).level, 7)
  console.log(
    'PASS six lessons via touch, restore lesson and draft, fail/redo/reroll, swap/skip, lesson seven with all three cards'
  )
  e = reload(e)
  e.tap('album')
  e.tap('badge5')
  e.tap('pin')
  assertMode(e, 'home')
  assert.equal(school(e).pin, 5)
  e = reload(e)
  assert.equal(school(e).pin, 5)
  e.tap('album')
  e.tap('badge5')
  e.tap('pin')
  assert.equal(school(e).pin, -1)
  e.tap('album')
  e.tap('badge0')
  const before = clone(e.storage[key])
  e.tap('practice')
  assert.equal(state(e).practice, true)
  assert.equal(game(e).stage, 1)
  clear(e)
  before.badges[0] = 2
  assert.equal(school(e).gold, 6)
  assert.equal(
    school(e).pin,
    -1,
    'a manually removed sticker must remain unpinned after a gold upgrade'
  )
  assert.deepEqual(e.storage[key], before)
  e.tap('album')
  e.tap('badge0')
  e.tap('practice')
  clear(e, true)
  assert.equal(school(e).gold, 6)
  assert.equal(school(e).complete, 1)
  assert.equal(school(e).pending, false)
  assert.equal(school(e).pin, -1, 'practice must not silently pin a sticker')
  console.log('PASS lock, pin, unpin, replay, gold upgrade and no sticker downgrade')
  const profile = clone(e.storage[key]),
    visit = Object.fromEntries(new URLSearchParams(invite))
  e = reload(e, visit)
  assert.equal(state(e).visitor.stage, 5)
  e.tap('start')
  assert(state(e).practice)
  assert.equal(game(e).stage, 5)
  assert.deepEqual(game(e).stacks, board)
  assert.deepEqual(game(e).cards, gear)
  full(e)
  assert.deepEqual(e.storage[key], profile)
  e.tap('redo')
  clear(e)
  assert.deepEqual(e.storage[key], profile)
  e.tap('learn')
  assertMode(e, 'game')
  assert.equal(school(e).level, 7)
  assert.equal(game(e).seed, profile.seed)
  assert.deepEqual(game(e).cards, profile.cards)
  assert(!state(e).practice)
  e.app.quit()
  // A clean account must not obtain locked stickers via a challenge.
  e = native({ query: {}, storage: {} })
  const clean = clone(e.storage[key])
  e.hooks.onShow({ query: visit })
  wait(e, 2)
  assert.equal(state(e).visitor.stage, 5)
  e.tap('start')
  clear(e)
  assert.deepEqual(e.storage[key], clean)
  assert.equal(school(e).count, 0)
  e.tap('home')
  e.tap('start')
  assert.equal(game(e).stage, 1)
  assert.deepEqual(game(e).cards, [])
  assert.equal(state(e).practice, false)
  e.app.quit()
  console.log(
    'PASS shared board and gear match; winning and losing a challenge preserve both returning and new accounts'
  )
}
if (!modelOnly) {
  playThroughSix()
  {
    let e = native({ query: {}, storage: {} })
    e.tap('start')
    const profile = clone(e.storage[key]),
      d = game(e)
    for (const i of solve(d.stacks)[0]) e.tap('piece' + i)
    wait(e, d.moment.end - d.time)
    wait(e, d.moment.end - d.time - 90)
    const p = e.button('eat')
    e.fire('onTouchStart', p)
    wait(e, 89)
    e.fire('onTouchCancel', p)
    wait(e, 1)
    assert.equal(d.moment.name, 'watch')
    assert.equal(d.strikes, 0)
    assert.equal(d.mouth, 89)
    e.tap('eat')
    assert.equal(d.strikes, 1)
    assert.equal(d.frozen, 1340)
    wait(e, 1339)
    assert.equal(d.frozen, 1)
    e.tap('eat')
    assert.equal(d.strikes, 1)
    wait(e, 1)
    e.tap('eat')
    assert.equal(d.strikes, 2)
    wait(e, 1340)
    assertMode(e, 'result')
    assert.equal(d.end, 'caught')
    assert.deepEqual(e.storage[key], profile)
    wait(e, 300)
    e.tap('redo')
    assert.equal(game(e).seed, d.seed)
    clear(e)
    const reward = clone(e.storage[key])
    e = reload(e, { lesson: '3', desk: '79797', gear: '321' })
    e.tap('start')
    clear(e)
    assert.deepEqual(e.storage[key], reward)
    e.tap('learn')
    assertMode(e, 'draft')
    assert.deepEqual(e.storage[key], reward)
    e.tap('home')
    e.tap('album')
    e.tap('badge0')
    e.tap('pin')
    assert.equal(school(e).pin, -1)
    e = reload(e)
    e.tap('start')
    assertMode(e, 'draft')
    e.tap('take' + school(e).choices.findIndex((k) => k !== 'magnet'))
    clear(e)
    assert.equal(school(e).count, 2)
    assert.equal(school(e).pin, -1, 'unlocking a later sticker must not override an explicit unpin')
    e.app.quit()
    console.log(
      'PASS touch cancel, catch freeze, retry and challenge while a main campaign reward is pending'
    )
  }
}
function memory(initial) {
  let saved = initial
  return {
    get(k) {
      assert.equal(k, 'school2')
      return saved
    },
    set(k, v) {
      assert.equal(k, 'school2')
      saved = v
    },
    read() {
      return clone(saved)
    },
  }
}
{
  const extra = ['加餐时间', '夹心抽屉', '后排传菜', '双层便当', '熄灯自习', '突击检查']
  for (let i = 1; i <= 6; i++) assert.equal(lessonName(i), LESSONS[i - 1])
  for (let i = 7; i <= 1000; i++) assert.equal(lessonName(i), extra[(i - 1) % 6])
  const badges = [2, 2, 1, 1, 2, 2],
    cards = ['buddy', 'pocket', 'speed']
  for (const [level, complete, pending, want] of [
    [1, 0, false, 1],
    [4, 0, true, 4],
    [6, 0, false, 6],
    [6, 1, true, 6],
    [1, 1, false, 7],
    [3, 1, true, 9],
    [4, 1, false, 10],
    [6, 1, false, 12],
    [6, 2, true, 12],
    [1, 2, false, 13],
    [5, 3, true, 23],
    [6, 4, true, 24],
    [6, 4, false, 30],
  ]) {
    const old = {
      level,
      complete,
      seed: 8903,
      cards: cards.slice(),
      pin: 2,
      pending,
      badges: badges.slice(),
    }
    if (!complete) old.badges.fill(0, level - Number(!pending))
    if (!old.badges[2]) old.pin = -1
    const store = memory(old)
    const a = new School(store)
    assert.equal(a.level, want)
    assert.equal(a.pending, pending)
    assert.equal(a.complete, complete)
    assert.equal(a.seed, old.seed)
    assert.equal(a.pin, old.pin)
    assert.deepEqual(a.cards, cards)
    assert.deepEqual(a.badges.slice(0, 6), old.badges)
    assert.equal(a.count, want - Number(!pending))
    assert.equal(a.gold, old.badges.filter((x) => x === 2).length)
    const saved = store.read()
    assert.equal(saved.version, 3)
    const b = new School(store)
    assert.deepEqual(store.read(), saved, 'migration ran more than once')
    if (pending) {
      assert.deepEqual(b.choices, a.choices)
      assert(b.next('skip'))
      assert.equal(b.level, want + 1)
      assert.deepEqual(b.cards, cards)
      assert(!b.next('skip'))
    }
  }
  const returned = memory({
    level: 1,
    complete: 1,
    pending: false,
    seed: 982,
    cards: ['rewind'],
    badges,
    pin: 5,
  })
  const b = new School(returned)
  assert.equal(b.level, 7)
  assert.deepEqual(b.cards, ['rewind'])
  b.win({ stage: 7, seed: b.seed, strikes: 0 })
  assert(!b.next('skip'))
  assert(b.next(b.choices[0]))
  assert.equal(b.cards.length, 2)
  assert.equal(b.level, 8)
  console.log(
    'PASS migrated old campaigns and pending rewards once, including lesson six before and after claiming'
  )
}
{
  const store = memory({})
  let s = new School(store)
  assert.equal(s.badges.length, 6)
  assert.equal(s.count, 0)
  const won = (stage, strikes = 0) => ({ stage, seed: s.seed, strikes })
  for (let n = 1; n <= 1000; n++) {
    assert.equal(s.level, n)
    assert(!s.pending)
    assert.equal(s.count, n - 1)
    assert(!s.next('skip'))
    assert.deepEqual(s.win(won(n + 1), false), { before: 0, stars: 2, better: false })
    assert(!s.pending)
    const result = s.win(won(n, n % 2), false)
    assert.deepEqual(result, { before: 0, stars: n % 2 ? 1 : 2, better: true })
    assert(s.pending)
    assert.equal(s.count, n)
    const seed = s.seed
    s.change()
    assert.equal(s.seed, seed)
    assert.equal(s.complete, Math.floor(n / 6))
    const options = s.choices
    assert.equal(options.length, 3)
    assert.equal(new Set(options).size, 3)
    assert(options.every((id) => !s.cards.includes(id)))
    if (n % 6 === 0 || n === 7 || n === 1000) {
      const original = store.read()
      s = new School(store)
      assert.deepEqual(store.read(), original)
      assert.deepEqual(s.choices, options)
    }
    const before = s.cards.slice()
    assert(!s.next('bad-id'))
    if (n <= 3) {
      assert(!s.next('skip'))
      assert(s.next(options[0]))
      assert.deepEqual(s.cards, [...before, options[0]])
    } else if (n % 2) {
      assert(s.next('skip'))
      assert.deepEqual(s.cards, before)
    } else {
      assert(!s.next(options[1], 'unknown'))
      assert(!s.next(before[0], before[1]))
      assert(s.next(options[1], before[2]))
      assert.deepEqual(s.cards, [before[0], before[1], options[1]])
    }
    assert.equal(s.cards.length, Math.min(n, 3))
    assert.equal(s.level, n + 1)
    assert(!s.pending)
  }
  assert.equal(s.complete, 166)
  assert.equal(s.count, 1000)
  assert.equal(s.gold, 500)
  assert.equal(s.badges[999], 2)
  assert.equal(s.badges[1000], 0)
  s.pin = 998
  s.save()
  s = new School(store)
  assert.equal(s.level, 1001)
  assert.equal(s.pin, 998)
  assert.equal(s.badges[998], 1)
  assert.equal(s.badges[2], 1)
  assert(s.win({ stage: 999, seed: 1, strikes: 0 }, true).better)
  assert.equal(s.badges[998], 2)
  assert.equal(s.badges[2], 1)
  assert.equal(s.gold, 501)
  assert.equal(s.count, 1000)
  assert.equal(s.level, 1001)
  assert.equal(s.pending, false)
  assert.equal(s.pin, 998)
  const profile = store.read()
  s.win({ stage: 1001, seed: 1, strikes: 0 }, true)
  assert.deepEqual(store.read(), profile)
  console.log(
    'PASS 1000 consecutive lessons, stable draft, swap/skip, later sticker pin and isolated replay'
  )
}
