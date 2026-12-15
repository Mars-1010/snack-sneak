'use strict'
const layouts = require('./layouts')
function random(key) {
  let x = key >>> 0
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return Math.floor((n * x) / 4294967296)
  }
}
function mix(a, r) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = r(i + 1),
      v = a[i]
    a[i] = a[j]
    a[j] = v
  }
  return a
}
function profile(stage) {
  const total =
    stage <= 6
      ? stage * 2
      : stage <= 24
        ? stage + 6
        : 30 + Math.floor(7 * Math.log2(1 + (stage - 24) / 5))
  const count = stage <= 6 ? 1 : Math.ceil(total / 10)
  const plates = Array.from(
    { length: count },
    (_, i) => Math.floor(total / count) + Number(i < total % count)
  )
  // Reaction pressure saturates. Later levels add more decisions without
  // requiring a sub-human reaction time or allocating unbounded boards.
  const f = Math.max(0, stage - 6),
    speed = 1 - Math.exp(-f / 11)
  return {
    total,
    plates,
    seal: stage < 8 ? 0 : Math.min(6, 1 + Math.floor((stage - 8) / 3)),
    dark: stage >= 11 && stage % 6 === 5,
    double: stage >= 12 && stage % 6 === 0,
    safe: Math.round(2140 - 1140 * speed),
    warn: Math.round(690 - 270 * speed),
    watch: Math.round(780 + 390 * speed),
    peek: Math.min(86, 50 + Math.floor(36 * speed)),
  }
}
function deal(stage, seed, index, profileData) {
  const size = profileData.plates[index],
    r = random(seed ^ Math.imul(stage, 0x938ab7b3) ^ Math.imul(index + 1, 0x497c3a91))
  const options = layouts[size],
    sample = options[r(options.length)]
  const [sets, path] = sample.split('|')
  const ids = mix([0, 1, 2, 3, 4, 5, 6, 7], r),
    places = mix(
      Array.from({ length: 12 }, (_, i) => i),
      r
    )
  const stacks = places.map(() => []),
    locks = places.map(() => 0)
  sets.split('.').forEach(
    (s, i) =>
      (stacks[places[i]] = s
        .split('')
        .map((ch) => ids[+ch])
        .reverse())
  )
  const route = Array.from(path, (s) => places[parseInt(s, 16)])
  // Only seal piles that a known five-slot solution can leave untouched.
  const visited = new Set(),
    safe = [],
    taken = places.map(() => 0),
    freq = ids.map(() => 0)
  let m = 0
  for (const i of route) {
    if (!visited.has(i) && m) safe.push([i, m])
    visited.add(i)
    const a = stacks[i],
      k = a[a.length - 1 - taken[i]++]
    if (++freq[k] % 3 === 0) m++
  }
  const max = Math.min(4, 1 + Math.floor((stage - 8) / 4))
  for (const [i, m] of mix(safe, r).slice(0, profileData.seal)) locks[i] = Math.min(m, max)
  return { stacks, locks, route }
}
function brief(k) {
  const p = profile(k)
  if (p.double) return '突击检查 · 小心连续回头'
  if (p.dark) return '熄灯自习 · 盯人时看不见下层'
  if (k === 7) return '双盘上桌 · 先挪两件再三消'
  if (k >= 8) return p.plates.length + ' 盘 · 先三消撕开封条'
  return '吃光 ' + p.total + ' 份'
}
module.exports = { profile, deal, brief }
