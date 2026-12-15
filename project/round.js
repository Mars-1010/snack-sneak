// Integer millisecond simulation, independent of canvas, gestures and platform.
'use strict'
const names = ['披萨', '汉堡', '薯条', '甜甜圈', '汽水', '曲奇', '鸡腿', '糖果']
function dice(seed) {
  let v = seed >>> 0
  return (n) => {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0
    return Math.floor((v / 4294967296) * n)
  }
}
function orderOf(seed, i) {
  const r = dice(seed ^ Math.imul(i + 7, 1199540897))
  const first = [0, 2, 3, 1][r(4)],
    a = r(8),
    b = (a + 1 + r(7)) % 8
  return i === 0
    ? [first, first, first]
    : i === 1
      ? [1, 2, 4]
      : i === 2
        ? [3, 5, 3]
        : i % 4 === 0
          ? [a, a, a]
          : i % 3 === 0
            ? [a, b, a]
            : [a, b, r(8)]
}
function mix(items, r) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = r(i + 1),
      q = items[j]
    items[j] = items[i]
    items[i] = q
  }
  return items
}
function makeSpots(order, seed, round, shuffle) {
  const r = dice(seed ^ Math.imul(round + 29, 16311971) ^ Math.imul(shuffle + 1, 9753887))
  const spots = [],
    busy = round >= 2,
    rows = busy ? 4 : 3,
    cols = 5
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      spots.push({
        x: 51 + i * 72 + (r(13) - 6) + (j % 2 ? 4 : -4),
        y: (j + 0.5 + (r(15) - 7) * 0.01) / rows,
        tilt: (r(61) - 30) * 0.013,
        diameter: (busy ? 67 : 76) + r(11),
        z: r(100),
      })
    }
  const slots = mix(
      spots.map((_, i) => i),
      r
    ),
    forced = {}
  // A complete order is always reachable from the top layer. Avoid hiding a
  // required piece in the first row under the recipe strip.
  for (let i = 0; i < 3; i++) forced[slots[i]] = order[i]
  let extra = 0
  for (let i = 0; i < spots.length; i++) {
    let k = forced[i]
    if (k === undefined) {
      k = r(8)
      if (order.includes(k) && (round === 0 || extra++ > 0))
        k = [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => !order.includes(v))[r(8 - new Set(order).size)]
    }
    Object.assign(spots[i], { k, id: i, gone: false })
  }
  return spots.sort((a, b) => a.z - b.z)
}
function schedule(seed) {
  const r = dice(seed ^ 1729784)
  let out = [],
    time = 0,
    n = 0
  while (time < 30000) {
    let safe = n === 0 ? 4400 : 2200 + 200 * r(7),
      warn = n <= 1 ? 880 : n <= 3 ? 740 : 640,
      peek = 820 + r(4) * 150
    const fake = n === 1 || (n > 1 && r(3) === 1)
    out.push({
      name: 'teach',
      from: time,
      end: time + safe,
      bluff: fake ? time + Math.min(safe - 700, 1000 + 200 * r(5)) : -1,
    })
    time += safe
    for (const [name, duration] of [
      ['warning', warn],
      ['watch', peek],
      ['turn', 440],
    ]) {
      out.push({ name, from: time, end: time + duration, bluff: -1 })
      time += duration
    }
    n++
  }
  return out
}
class Round {
  constructor(seed, emit) {
    this.seed = seed
    this.emit = emit || function () {}
    this.events = schedule(seed)
    this.pos = 0
    this.time = 0
    this.score = 0
    this.meals = 0
    this.strikes = 0
    this.streak = 0
    this.bites = 0
    this.shuffleCount = 0
    this.nextShuffle = 0
    this.held = false
    this.end = null
    this.frozen = 0
    this.round = 0
    this.since = 0
    this.deal()
  }
  get moment() {
    return this.events[this.pos]
  }
  get ready() {
    return this.have.every(Boolean)
  }
  get eating() {
    return this.held && this.ready && this.moment.name !== 'watch' && !this.end && !this.frozen
  }
  get needed() {
    return this.order.filter((x, i) => !this.have[i])
  }
  deal() {
    this.order = orderOf(this.seed, this.round)
    this.have = [false, false, false]
    this.mouth = 0
    this.held = false
    this.since = this.time
    this.food = makeSpots(this.order, this.seed, this.round, 0)
    this.shuffleCount = 0
    this.nextShuffle = 0
  }
  choose(item) {
    if (this.end || this.frozen || this.ready || !item || item.gone || !this.food.includes(item))
      return false
    const slot = this.order.findIndex((v, i) => v === item.k && !this.have[i])
    if (slot < 0) {
      this.emit('miss', { item })
      return false
    }
    this.have[slot] = true
    item.gone = true
    this.since = this.time
    this.emit('pick', { item, slot, full: this.ready })
    return true
  }
  shuffle() {
    if (this.end || this.frozen || this.ready || this.time < this.nextShuffle) return false
    this.nextShuffle = this.time + 650
    const slots = makeSpots(this.order, this.seed, this.round, ++this.shuffleCount),
      r = dice(this.seed + this.round * 33879 + this.shuffleCount * 47)
    const live = mix(
      this.food.filter((o) => !o.gone),
      r
    )
    this.food = live.map((old, i) =>
      Object.assign({}, slots[i], { k: old.k, id: old.id, ox: old.x, oy: old.y })
    )
    this.emit('mix')
    return true
  }
  down() {
    if (this.end || this.frozen || this.held) return
    if (!this.ready) {
      this.emit('need', { k: this.needed[0] })
      return
    }
    this.held = true
    if (this.moment.name === 'watch') this.catch()
  }
  up() {
    if (this.held && this.moment.name === 'warning') this.emit('dodge')
    this.held = false
  }
  catch() {
    this.held = false
    this.strikes++
    this.streak = 0
    this.frozen = 1340
    this.emit('catch', { n: this.strikes })
  }
  consume() {
    const index = Math.floor(this.mouth / 400) - 1,
      k = this.order[index]
    this.score += 10
    this.bites++
    this.emit('bite', { index, k })
    if (index === 2) {
      this.meals++
      this.streak++
      let bonus = Math.min(5, this.streak) * 20
      this.score += bonus
      this.emit('combo', { bonus, n: this.streak })
      this.round++
      this.deal()
    }
  }
  finish(reason) {
    this.end = reason
    this.held = false
    this.emit('end', { reason })
  }
  advance(ms) {
    if (this.end || !(ms > 0) || !Number.isFinite(ms)) return
    let left = ms
    while (left > 0 && !this.end) {
      if (this.frozen > 0) {
        let d = Math.min(this.frozen, left)
        this.frozen -= d
        left -= d
        if (!this.frozen) {
          if (this.strikes === 2) {
            this.finish('caught')
            return
          }
          this.emit('reprieve')
        }
        continue
      }
      let eating = this.eating
      const boundary = this.moment.end,
        next = Math.min(
          30000 - this.time,
          boundary - this.time,
          eating ? 400 - (this.mouth % 400) : Infinity,
          left
        )
      this.time += next
      if (eating) this.mouth += next
      left -= next
      if (eating && this.mouth % 400 === 0) this.consume()
      if (this.time >= 30000) {
        this.finish('bell')
        return
      }
      if (this.time === boundary) {
        this.pos++
        const p = this.moment.name
        if (p === 'warning') this.emit('alert')
        if (p === 'watch' && this.held) this.catch()
      }
    }
  }
}
module.exports = { Round, names, orderOf, makeSpots, schedule }
