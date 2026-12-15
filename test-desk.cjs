'use strict'
const assert = require('node:assert/strict')
const { Desk } = require('./project/desk')
const cards = ['pocket', 'magnet', 'buddy', 'shield', 'speed', 'rewind']
const create = (stage = 1, cs = [], seed = 92) => {
  const events = []
  const d = new Desk({ stage, seed, cards: cs, emit: (event, data) => events.push([event, data]) })
  d.log = events
  d.seen = (e) => events.filter(([name]) => name === e).map(([, v]) => v)
  return d
}
const next = (d) => d.advance(d.moment.end - d.time)
const feed = (d, count = 1) => {
  const cost = 3 * d.biteMs * count - d.mouth
  while (d.moment.name !== 'teach' || d.moment.end - d.time < cost) next(d)
  assert.equal(d.down(), true)
  d.advance(cost)
  d.up()
}
function verify(d) {
  const kinds = d.stacks.flat().concat(d.tray)
  for (const k of d.queue) kinds.push(k, k, k)
  assert.equal(kinds.length + 3 * d.meals, 3 * d.total)
  const counts = Array(8).fill(0)
  for (const k of kinds) {
    assert(Number.isInteger(k) && k >= 0 && k < 8)
    counts[k]++
  }
  for (const n of counts) assert.equal(n % 3, 0)
  assert.equal(d.matched, d.queue.length + d.meals)
  assert.equal(d.bites, 3 * d.meals + Math.floor(d.mouth / d.biteMs))
  assert(d.queue.length <= 2 && d.tray.length <= d.limit)
  for (const k of d.tray) assert(d.tray.lastIndexOf(k) - d.tray.indexOf(k) < 2)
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
let clears = 0
for (let stage = 1; stage <= 6; stage++) {
  const layouts = new Set()
  let noTriple = 0,
    parked = 0
  for (let s = 1; s <= 500; s++) {
    const seed = 1 + ((s * 1258271) % 2147483646)
    const d = create(stage, [], seed)
    const replay = create(stage, cards, seed)
    assert.deepEqual(d.stacks, replay.stacks)
    assert.deepEqual(d.moment, replay.moment)
    layouts.add(JSON.stringify(d.stacks))
    assert.equal(d.total, stage * 2)
    assert.equal(d.stacks.length, [6, 9, 12, 12, 12, 12][stage - 1])
    assert(d.stacks.every((a) => a.length >= 1 && a.length <= 4))
    assert.equal(new Set(d.stacks.flat()).size, Math.min(stage * 2, 8))
    if (stage === 1)
      for (let i = 0; i < 6; i++) {
        assert([1, 2].includes(d.stacks[i][0]))
        if (i) assert.notEqual(d.stacks[i][0], d.stacks[i - 1][0])
      }
    verify(d)
    const tops = d.stacks.map((p) => p[p.length - 1])
    if (!tops.some((k) => tops.filter((v) => v === k).length >= 3)) noTriple++
    const route = solve(d.stacks)
    assert(route, 'no solution for stage ' + stage + ' seed ' + seed)
    assert.equal(route.length, d.total)
    if (route[0].length > 3) parked++
    for (const p of route) {
      for (const i of p) assert(d.pick(i))
      if (d.queue.length === 2) feed(d, 1)
      verify(d)
    }
    feed(d)
    assert.equal(d.end, 'clear')
    assert.equal(d.undos, 1)
    assert.equal(d.strikes, 0)
    assert.deepEqual(d.seen('end'), [{ reason: 'clear' }])
    assert.equal(d.seen('combo').length, stage * 2)
    assert.equal(d.seen('bite').length, stage * 6)
    verify(d)
    clears++
  }
  assert.equal(layouts.size, stage === 1 ? 2 : 500)
  if (stage >= 3) {
    assert.equal(noTriple, 500)
    assert.equal(parked, 500)
  }
  console.log(
    'Stage',
    stage,
    'without immediate triple:',
    noTriple + '/500',
    'needed tray pieces before first match:',
    parked + '/500'
  )
}
console.log('PASS', clears, 'seeded boards independently solved and played through')
{
  const d = create()
  assert.equal(d.down(), false)
  for (const i of [-1, 6, 3.5, NaN, Infinity, '1']) assert.equal(d.pick(i), false)
  assert.equal(d.undo(), false)
  assert.equal(d.pick(0), true)
  assert.equal(d.pick(0), false)
  for (const i of [1, 2]) d.pick(i)
  assert.deepEqual(d.tray, [d.tray[0], d.tray[0], d.tray[2]])
  assert.equal(d.seen('pick')[2].slot, 1)
  d.pick(4)
  assert.equal(d.canUndo, true)
  assert(d.undo())
  assert.equal(d.stacks[1].length, 1)
  assert.equal(d.canUndo, false)
  assert.equal(d.tray.length, 0)
  assert.equal(d.queue.length, 1)
  verify(d)
}
{
  const d = create(3)
  const route = solve(d.stacks)
  for (const p of route.slice(0, 2)) for (const i of p) d.pick(i)
  assert.equal(d.queue.length, 2)
  assert.equal(d.pick(route[2][0]), false)
  assert.deepEqual(d.seen('blocked'), [{ reason: 'queue' }])
  const order = d.queue.slice()
  d.down()
  d.advance(359)
  d.up()
  d.advance(80)
  assert.equal(d.bites, 0)
  assert.equal(d.mouth, 359)
  d.down()
  d.advance(1)
  assert.equal(d.bites, 1)
  d.advance(720)
  assert(d.held)
  assert.equal(d.meals, 1)
  d.advance(1080)
  assert(!d.held)
  assert.equal(d.meals, 2)
  assert.deepEqual(
    d.seen('combo').map((x) => x.k),
    order
  )
  assert.equal(d.ready, false)
  assert.equal(d.mouth, 0)
  d.advance(600000)
  assert.equal(d.end, null)
  verify(d)
}
{
  const d = create(2)
  const [p] = solve(d.stacks)
  p.forEach((i) => d.pick(i))
  next(d)
  assert.equal(d.moment.name, 'warning')
  assert.equal(d.seen('alert').length, 1)
  d.advance(d.moment.end - d.time - 20)
  d.down()
  d.advance(19)
  d.up()
  next(d)
  assert.equal(d.seen('dodge').length, 1)
  assert.equal(d.strikes, 0)
  assert.equal(d.moment.name, 'watch')
  next(d)
  next(d)
  assert(d.moment.bluff > d.moment.from)
  assert(d.moment.bluff < d.moment.end)
  next(d)
  d.advance(d.moment.end - d.time - 20)
  d.down()
  d.advance(20)
  assert.equal(d.strikes, 1)
  assert.equal(d.frozen, 1340)
  assert.equal(d.held, false)
  const t = d.time
  assert.equal(d.pick(d.stacks.findIndex((a) => a.length)), false)
  assert.equal(d.down(), false)
  d.advance(1339)
  assert.equal(d.frozen, 1)
  assert.equal(d.time, t)
  d.advance(1)
  assert.equal(d.seen('reprieve').length, 1)
  assert.equal(d.down(), false)
  assert.equal(d.strikes, 2)
  d.advance(1339)
  assert.equal(d.end, null)
  d.advance(1)
  assert.equal(d.end, 'caught')
  verify(d)
  d.advance(10000)
  assert.equal(d.time, t)
  assert.equal(d.seen('end').length, 1)
}
{
  const d = create(3, ['pocket', 'rewind'])
  assert.equal(d.undos, 3)
  assert.equal(d.limit, 6)
  d.stacks = [[1], [2], [3], [4], [5], [6]]
  for (let i = 0; i < 5; i++) d.pick(i)
  assert.equal(d.tray.length, 5)
  for (let i = 0; i < 3; i++) {
    assert(d.pick(5))
    assert.equal(d.end, null)
    assert.equal(d.undos, 2 - i)
    assert.deepEqual(d.stacks[5], [6])
  }
  assert.deepEqual(
    d.seen('power').map((x) => x.id),
    ['pocket', 'rewind', 'rewind']
  )
  assert.deepEqual(
    d.seen('undo').map((x) => x.auto),
    [true, true, true]
  )
  assert(d.pick(5))
  assert.equal(d.end, 'full')
  const x = create(3)
  x.stacks = [[1], [2], [3], [4], [5]]
  for (let i = 0; i < 5; i++) x.pick(i)
  assert.equal(x.undos, 0)
  assert.equal(x.end, null)
  assert.equal(x.tray.length, 4)
  assert(x.pick(4))
  assert.equal(x.end, 'full')
  const y = create(3)
  y.stacks = [[1], [2], [1], [4], [1]]
  for (let i = 0; i < 5; i++) y.pick(i)
  assert.equal(y.undos, 1)
  assert.deepEqual(y.queue, [1])
  assert.deepEqual(y.tray, [2, 4])
}
{
  const d = create(3, cards)
  d.stacks = [
    [2],
    [2],
    [2, 1],
    [1],
    [1],
    [3],
    [3],
    [3],
    [4],
    [4],
    [4],
    [5],
    [5],
    [5],
    [6],
    [6],
    [6],
  ]
  d.pick(0)
  d.pick(1)
  assert.deepEqual(d.stacks[2], [1])
  d.pick(2)
  d.pick(3)
  assert.equal(d.magnetLeft, 0)
  assert.deepEqual(d.queue, [2])
  assert.equal(d.meals, 1)
  assert.equal(d.buddyEvery, 2)
  assert.equal(d.magnetLeft, 0)
  d.down()
  d.advance(150)
  d.pick(5)
  d.pick(6)
  assert.deepEqual(d.tray, [3, 3])
  d.pick(7)
  assert.equal(d.meals, 1)
  assert.equal(d.mouth, 150)
  assert.deepEqual(d.queue, [2, 3])
  assert(d.held)
  d.up()
  next(d)
  next(d)
  d.down()
  assert.equal(d.strikes, 0)
  assert.equal(d.shieldLeft, 0)
  assert.equal(d.held, false)
  assert.equal(d.breakTime, 2000)
  d.down()
  assert.equal(d.strikes, 1)
  assert.equal(d.frozen, 1340)
  d.advance(1340)
  feed(d, 2)
  assert.equal(d.breakTime, 0)
  assert(d.moment.end - d.moment.from >= 4600)
  for (const i of [8, 9, 10, 11, 12, 13]) d.pick(i)
  feed(d)
  for (const i of [14, 15, 16]) d.pick(i)
  assert.equal(d.end, 'clear')
  assert.equal(d.bites, 18)
  assert.deepEqual(
    d.seen('power').map((x) => x.id),
    ['magnet', 'magnet', 'buddy', 'shield', 'speed', 'buddy', 'buddy']
  )
  verify(d)
}
{
  const a = create(1),
    b = create(1)
  for (const d of [a, b]) {
    for (let i = 0; i < 6; i++) d.pick(i)
    d.down()
  }
  a.advance(2160)
  for (let i = 0; i < 129; i++) b.advance(1000 / 60)
  b.advance(10)
  assert.equal(a.end, 'clear')
  assert.equal(b.end, 'clear')
  assert.equal(a.time, b.time)
  assert.deepEqual(a.log, b.log)
  assert.equal(a.down(), false)
  assert.equal(a.undo(), false)
}
console.log(
  'PASS input, tray, queue, timing, freeze, bluff, retry, all card effects, fractional frame replay'
)
// Play with every power active. A magnet may change an interior pile, so the
// solver must plan from the real board left after both automatic steals.
let aided = 0
for (let stage = 1; stage <= 6; stage++)
  for (let s = 1; s <= 250; s++) {
    const d = create(stage, cards, s * 2307091)
    while (d.magnetLeft) {
      const tops = d.stacks.map((a) => a[a.length - 1])
      const i = tops.findIndex((k, j) => k !== undefined && tops.lastIndexOf(k) > j)
      assert(i >= 0)
      const j = tops.lastIndexOf(tops[i])
      assert(d.pick(i))
      assert(d.pick(j))
      assert.equal(d.tray.length, 0)
      verify(d)
    }
    const path = solve(d.stacks)
    assert(path, 'no solution after magnets for stage ' + stage + ' seed ' + d.seed)
    for (const p of path) {
      if (d.queue.length === 2) feed(d)
      for (const i of p) assert(d.pick(i))
      verify(d)
    }
    while (d.queue.length) feed(d)
    assert.equal(d.end, 'clear')
    assert.equal(d.undos, 3)
    assert.equal(d.meals, d.total)
    assert.equal(d.seen('power').filter((x) => x.id === 'buddy').length, Math.floor(d.total / 2))
    verify(d)
    aided++
  }
console.log('PASS', aided, 'seeded boards played through with all six upgrades together')

{
  const r = create(2, ['rewind', 'pocket'])
  r.stacks = [[1], [1], [1], [2], [2], [2]]
  r.pick(0)
  r.undo()
  assert.equal(r.undos, 2)
  for (let i = 0; i < 6; i++) r.pick(i)
  assert.equal(r.undos, 3)
  assert.deepEqual(r.seen('pair'), [{ id: 'pocket' }])
  const d = create(2, ['buddy'])
  d.stacks = [[1], [1], [1], [2], [2], [2], [3], [3], [3]]
  for (let i = 0; i < 6; i++) d.pick(i)
  assert.equal(d.meals, 0)
  feed(d)
  for (let i = 6; i < 9; i++) d.pick(i)
  assert.equal(d.meals, 2)
  assert.equal(d.buddyEvery, 3)
}
console.log('PASS paired and single card rules')
