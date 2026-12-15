// Untimed classes with multi-plate play after the introductory set. The board and the teacher use independent seeded streams.
'use strict'
const { deal, profile } = require('./endless')
const CAPTURE_MS = 1340
const heights = [
  [1, 1, 1, 1, 1, 1],
  [2, 2, 2, 1, 1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1],
  [3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1],
  [4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1, 1],
  [4, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2],
]
function roll(seed) {
  let x = seed >>> 0
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return Math.floor((n * x) / 4294967296)
  }
}
function mix(a, r) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = r(i + 1),
      v = a[j]
    a[j] = a[i]
    a[i] = v
  }
  return a
}
function board(stage, r) {
  if (stage === 1) {
    const a = r(2) + 1,
      b = 3 - a
    return [[a], [b], [a], [b], [a], [b]]
  }
  const rem = mix(heights[stage - 1].slice(), r),
    cols = rem.map(() => [])
  const first = mix([0, 1, 2, 3, 4, 5, 6, 7], r),
    kinds = first.concat(mix(first.slice(0, 6), r))
  const put = (i, k) => {
    cols[i].push(k)
    rem[i]--
  }
  // A ring starts with six visible pairs. A covers B, B covers C, ...,
  // and the last kind covers A. Park just that last piece in the tray,
  // then take the A triple, B triple, etc. The other pairs have their
  // third pieces under the ring. No guess about the lower deal is needed.
  function ring(start, n) {
    const order = mix(
      rem.map((_, i) => i),
      r
    ).sort((a, b) => rem[b] - rem[a])
    for (let i = 0; i < n; i++) {
      put(order[i], kinds[start + i])
      put(order[i], kinds[start + ((i + 1) % n)])
      put(order[n + i], kinds[start + i])
    }
    for (let i = n; i < 6; i++) {
      put(order[i], kinds[start + i])
      put(order[2 * i], kinds[start + i])
      put(order[2 * i + 1], kinds[start + i])
    }
  }
  if (stage >= 3) ring(0, stage)
  if (stage === 6) ring(6, 3 + r(4))
  // Deal the remaining groups in exposed triples. Mandatory columns keep
  // the last groups from getting stranded on fewer than three piles.
  for (let g = stage === 6 ? 12 : stage >= 3 ? 6 : 0; g < stage * 2; g++) {
    const k = kinds[g],
      left = stage * 2 - g,
      selected = []
    for (let i = 0; i < cols.length; i++) if (rem[i] === left) selected.push(i)
    const fresh = g === 0 ? 3 : g < 3 ? 2 : 1
    while (selected.length < 3) {
      let top = -1,
        high = -Infinity,
        needFresh = selected.filter((i) => !cols[i].length).length < fresh
      for (let i = 0; i < cols.length; i++) {
        if (!rem[i] || selected.includes(i)) continue
        const pile = cols[i],
          value =
            r(120) +
            (needFresh === !pile.length ? 400 : 0) +
            rem[i] * 35 -
            (pile[pile.length - 1] === k ? 550 : 0)
        if (value > high) {
          high = value
          top = i
        }
      }
      selected.push(top)
    }
    for (const i of selected) put(i, k)
  }
  return cols.map((a) => a.reverse())
}
class Desk {
  constructor(opts = {}) {
    const seed = Number(opts.seed)
    this.seed =
      Number.isInteger(seed) && seed > 0 && seed <= 2147483646
        ? seed
        : 1 + Math.floor(Math.random() * 2147483646)
    this.stage = Number.isSafeInteger(+opts.stage) && +opts.stage > 0 ? +opts.stage : 1
    this.cards = Array.from(new Set(Array.isArray(opts.cards) ? opts.cards : []))
    this.emit = typeof opts.emit === 'function' ? opts.emit : () => {}
    const has = (k) => this.cards.includes(k),
      base = this.seed ^ Math.imul(this.stage, 0x65af213d)
    this.rules = profile(this.stage)
    this.page = 0
    this.offset = 0
    this.echo = false
    this._echoNext = false
    if (this.stage <= 6) {
      this.stacks = board(this.stage, roll(base ^ 0x18fb3c21))
      this.locks = this.stacks.map(() => 0)
    } else this._deal()
    this.limit = has('pocket') ? 6 : 5
    this.undos = has('rewind') ? 3 : 1
    this.magnetLeft = has('magnet') ? 2 : 0
    this.shieldLeft = has('shield') ? 1 : 0
    this.buddyEvery = has('magnet') ? 2 : 3
    this.breakTime = 0
    this.biteMs = has('speed') ? 210 : 360
    this.time = 0
    this.frozen = 0
    this.mouth = 0
    this.held = false
    this.end = null
    this.total = this.rules.total
    this.matched = 0
    this.meals = 0
    this.bites = 0
    this.strikes = 0
    this.tray = []
    this.queue = []
    this._pending = []
    this._carry = 0
    this._undoSpent = 0
    this._speedUsed = false
    this._pocketUsed = false
    this._round = 0
    this._random = roll(base ^ 0x123fadbe)
    this._schedule()
  }
  _deal() {
    const pack = deal(this.stage, this.seed, this.page, this.rules)
    this.stacks = pack.stacks
    this.locks = pack.locks
  }
  locked(i) {
    return Math.max(0, (this.locks[i] || 0) - this.matched + this.offset)
  }
  get ready() {
    return this.queue.length > 0
  }
  get eating() {
    return this.held && this.ready && !this.frozen && !this.end && this.moment.name !== 'watch'
  }
  get canUndo() {
    return !!(this.undos && this._pending.length && !this.frozen && !this.end)
  }
  _power(id) {
    this.emit('power', { id })
  }
  _schedule() {
    const n = this._round++,
      r = this._random,
      s = this.stage
    if (s > 6) {
      const q = this.rules
      this.echo = this._echoNext
      this._echoNext = false
      const safe = (this.echo ? 830 : !n ? q.safe + 1040 : q.safe + r(5) * 160) + this.breakTime
      this.breakTime = 0
      this._warning = q.warn + (n === 0 ? 80 : 0)
      this._watch = q.watch + r(4) * 125
      if (!this.echo && q.double && n % 3 === 0) this._echoNext = true
      const bluff = !this.echo && safe > 1300 && (n === 1 || (n > 1 && r(100) < q.peek))
      this.moment = {
        name: 'teach',
        from: this.time,
        end: this.time + safe,
        bluff: bluff ? this.time + Math.min(safe - 650, 610 + r(6) * 110) : -1,
      }
      return
    }
    const safe =
      (n === 0 ? (s === 1 ? 6600 : 5100 - 180 * s) : 3100 - 160 * s + 200 * r(7)) + this.breakTime
    this.breakTime = 0
    const warning = 1080 - 65 * s + (n === 0 ? 100 : 0),
      watch = 780 + r(4) * 145
    const fake = s >= 2 && (n === 1 || (n > 1 && r(4) < (s >= 5 ? 2 : 1)))
    this._watch = watch
    this._warning = warning
    this.moment = {
      name: 'teach',
      from: this.time,
      end: this.time + safe,
      bluff: fake ? this.time + Math.min(safe - 710, 960 + 180 * r(5)) : -1,
    }
  }
  _next() {
    const name = this.moment.name
    if (name === 'turn') {
      this._schedule()
      return
    }
    const next = name === 'teach' ? 'warning' : name === 'warning' ? 'watch' : 'turn'
    const d = next === 'warning' ? this._warning : next === 'watch' ? this._watch : 440
    this.moment = { name: next, from: this.time, end: this.time + d, bluff: -1 }
    if (next === 'warning') this.emit('alert', {})
    if (next === 'watch' && this.held) this._catch()
  }
  _finish(reason) {
    this.end = reason
    this.held = false
    this.emit('end', { reason })
  }
  _magnet(k) {
    // Prefer a visible piece; otherwise lift the shallowest buried copy.
    let at = -1,
      index = -1,
      depth = Infinity
    for (let i = 0; i < this.stacks.length; i++) {
      const a = this.stacks[i],
        j = a.lastIndexOf(k)
      if (j >= 0 && a.length - 1 - j < depth) {
        at = i
        index = j
        depth = a.length - 1 - j
      }
    }
    if (at < 0) return false
    this.stacks[at].splice(index, 1)
    this.magnetLeft--
    this.emit('pull', { i: at, k })
    this._power('magnet')
    return true
  }
  pick(i) {
    if (
      this.end ||
      this.frozen ||
      !Number.isInteger(i) ||
      !this.stacks[i] ||
      !this.stacks[i].length
    )
      return false
    if (this.locked(i)) {
      this.emit('blocked', { reason: 'sealed', left: this.locked(i) })
      return false
    }
    if (this.queue.length >= 2) {
      this.emit('blocked', { reason: 'queue' })
      return false
    }
    const k = this.stacks[i].pop(),
      last = this.tray.lastIndexOf(k),
      slot = last < 0 ? this.tray.length : last + 1
    this.tray.splice(slot, 0, k)
    this._pending.push({ i, k })
    this.emit('pick', { i, k, slot })
    const n = this.tray.filter((v) => v === k).length
    if (n === 3 || (n === 2 && this.magnetLeft > 0 && this._magnet(k))) {
      this.tray = this.tray.filter((v) => v !== k)
      this._pending = this._pending.filter((o) => o.k !== k)
      const unlock = this.locks.some((v, i) => v && this.locked(i) === 1 && this.stacks[i].length)
      this.matched++
      const buddy = this.matched % this.buddyEvery === 0 && this.cards.includes('buddy')
      if (!buddy) this.queue.push(k)
      this.emit('match', { k })
      if (this.cards.includes('rewind') && this.cards.includes('pocket') && this.undos < 3) {
        this.undos++
        this.emit('pair', { id: 'pocket' })
      }
      if (buddy) {
        this.meals++
        this.bites += 3
        this._power('buddy')
        if (this.meals === this.total) this._finish('clear')
      }
      if (
        !this.end &&
        this.page + 1 < this.rules.plates.length &&
        this.matched - this.offset === this.rules.plates[this.page]
      ) {
        this.page++
        this.offset = this.matched
        this._deal()
        this.emit('page', { n: this.page + 1 })
      } else if (unlock) this.emit('unseal', {})
    } else if (this.tray.length >= this.limit) {
      if (this.undos > 0) this._undo(true)
      else this._finish('full')
    } else if (this.tray.length === 5 && !this._pocketUsed) {
      this._pocketUsed = true
      this._power('pocket')
    }
    return true
  }
  _undo(auto) {
    if (!this.canUndo) return false
    const { i, k } = this._pending.pop()
    this.tray.splice(this.tray.lastIndexOf(k), 1)
    this.stacks[i].push(k)
    this.undos--
    if (this._undoSpent++ > 0) this._power('rewind')
    this.emit('undo', { auto, i, k })
    return true
  }
  undo() {
    return this._undo(false)
  }
  down() {
    if (this.end || this.frozen || this.held) return false
    if (!this.ready) {
      this.emit('blocked', { reason: 'empty' })
      return false
    }
    this.held = true
    if (this.moment.name === 'watch') {
      this._catch()
      return false
    }
    return true
  }
  up() {
    if (this.held && this.moment.name === 'warning') this.emit('dodge', {})
    this.held = false
  }
  _catch() {
    this.held = false
    if (this.shieldLeft) {
      this.shieldLeft--
      this._power('shield')
      if (this.cards.includes('speed')) {
        this.breakTime = 2000
        this.emit('pair', { id: 'shield' })
      }
      return
    }
    this.strikes++
    this.frozen = CAPTURE_MS
    this.emit('catch', { n: this.strikes })
  }
  _bite() {
    const k = this.queue[0]
    this.bites++
    if (this.biteMs === 210 && !this._speedUsed) {
      this._speedUsed = true
      this._power('speed')
    }
    this.emit('bite', { k })
    if (this.mouth === 3 * this.biteMs) {
      this.queue.shift()
      this.meals++
      this.mouth = 0
      if (!this.ready) this.held = false
      this.emit('combo', { k })
      if (this.meals === this.total) this._finish('clear')
    }
  }
  advance(ms) {
    if (this.end || !Number.isFinite(ms) || ms <= 0) return
    const raw = ms + this._carry
    let left = Math.floor(raw + 1e-7)
    this._carry = raw - left
    while (left > 0 && !this.end) {
      if (this.frozen) {
        const d = Math.min(this.frozen, left)
        left -= d
        this.frozen -= d
        if (!this.frozen) {
          if (this.strikes >= 2) this._finish('caught')
          else this.emit('reprieve', {})
        }
        continue
      }
      const eat = this.eating
      const d = Math.min(
        left,
        this.moment.end - this.time,
        eat ? this.biteMs - (this.mouth % this.biteMs) : Infinity
      )
      this.time += d
      left -= d
      if (eat) {
        this.mouth += d
        if (this.mouth % this.biteMs === 0) this._bite()
      }
      if (!this.end && this.time === this.moment.end) this._next()
    }
  }
}
module.exports = { Desk }
