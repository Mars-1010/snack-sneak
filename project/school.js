'use strict'
// Courses continue across six-sticker albums. The same save key upgrades in place.
const VERSION = 3
const CARDS = {
  magnet: {
    name: '隔空夹菜',
    desc: '前两次凑成一对，自动吸来第三件',
    tag: '吸',
    color: '#ff889f',
    say: '筷子自己动了！',
  },
  speed: {
    name: '仓鼠腮帮',
    desc: '每口只用 0.21 秒，回头前多炫一口',
    tag: '快',
    color: '#ffe050',
    say: '一口一个！',
  },
  pocket: {
    name: '校服暗袋',
    desc: '多一个空位，能多藏一种零食',
    tag: '袋',
    color: '#69e2cd',
    say: '还藏得下！',
  },
  shield: {
    name: '同桌背锅',
    desc: '每节课第一次被抓，同桌替你扛',
    tag: '挡',
    color: '#b29aff',
    say: '是我嚼的！',
  },
  rewind: {
    name: '反悔橡皮',
    desc: '每节课多撤回两次，格满自动救场',
    tag: '撤',
    color: '#ffaf62',
    say: '刚才不算！',
  },
  buddy: {
    name: '干饭搭子',
    desc: '每凑齐第三份，同桌直接帮你吃掉',
    tag: '吃',
    color: '#88c6ff',
    say: '这份我包了！',
  },
}
const pairs = [
  { ids: ['magnet', 'buddy'], text: '同桌改成每两份帮吃一份', say: '两份就帮吃！' },
  { ids: ['pocket', 'rewind'], text: '每次三消补一次撤回，最多三次', say: '撤回又长出来了！' },
  { ids: ['speed', 'shield'], text: '挡抓后，下次背身多两秒', say: '同桌拖住它了！' },
]
const pairFor = (k, others) =>
  pairs.find((p) => p.ids.includes(k) && p.ids.every((v) => v === k || others.includes(v)))
const ids = Object.keys(CARDS)
const STICKERS = ['薯条校长', '汉堡刺客', '甜圈天使', '鸡腿大侠', '汽水火箭', '披萨之王']
const LESSONS = ['开学第一口', '抽屉有夹层', '同桌放个哨', '嘴替请就位', '班主任巡场', '期末大扫荡']
const MORE_LESSONS = ['加餐时间', '夹心抽屉', '后排传菜', '双层便当', '熄灯自习', '突击检查']
function lessonName(stage) {
  const n = Number.isSafeInteger(stage) && stage > 0 ? stage : 1
  return n <= 6 ? LESSONS[n - 1] : MORE_LESSONS[(n - 1) % 6]
}
const seed = () => 1 + Math.floor(Math.random() * 2147483646)
const valid = (v, min, max, d) => (Number.isInteger(v) && v >= min && v <= max ? v : d)
function options(cards, key) {
  const rest = ids.filter((i) => cards.indexOf(i) < 0)
  let x = key
  for (let i = rest.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    let j = Math.floor((x / 4294967296) * (i + 1))
    const a = rest[i]
    rest[i] = rest[j]
    rest[j] = a
  }
  return rest.slice(0, 3)
}
function progress(old) {
  const raw = Array.isArray(old.badges) ? old.badges : []
  if (old.version === VERSION) {
    // A current save always has a slot for each completed lesson.
    const level = valid(old.level, 1, raw.length + 1, 1)
    const badges = Array.from({ length: Math.max(6, raw.length, level) }, (_, i) =>
      valid(raw[i], 0, 2, 0)
    )
    return { level, badges, pending: !!old.pending && !!badges[level - 1] }
  }
  const lesson = valid(old.level, 1, 6, 1)
  const badges = STICKERS.map((_, i) => valid(raw[i], 0, 2, 0))
  const pending = !!old.pending && !!badges[lesson - 1]
  // The old game incremented complete on winning lesson six, before its
  // reward was claimed. Count only semesters whose reward was taken.
  const complete = valid(old.complete, 0, 999999, 0)
  const past = Math.max(0, complete - Number(lesson === 6 && pending))
  const level = past * 6 + lesson
  // Old records kept the best six stickers only. Later cleared lessons
  // earn ordinary stickers because their individual gold status is unknown.
  while (badges.length < level) badges.push(badges.length < level - 1 || pending ? 1 : 0)
  return { level, badges, pending }
}
class School {
  constructor(api) {
    this.api = api
    const old = api.get('school2') || {}
    const { level, badges, pending } = progress(old)
    this.level = level
    this.badges = badges
    this.pending = pending
    this.seed = valid(old.seed, 1, 2147483646, seed())
    this.cards = Array.isArray(old.cards)
      ? Array.from(new Set(old.cards.filter((i) => ids.includes(i)))).slice(0, 3)
      : []
    this.pin = valid(old.pin, -1, badges.length - 1, -1)
    if (!this.badges[this.pin]) this.pin = -1
    this.save()
  }
  get count() {
    return this.badges.reduce((n, b) => n + Number(b > 0), 0)
  }
  get gold() {
    return this.badges.reduce((n, b) => n + Number(b === 2), 0)
  }
  get complete() {
    return Math.floor((this.level - 1 + Number(this.pending)) / 6)
  }
  get choices() {
    return options(this.cards, this.seed)
  }
  save() {
    const { level, seed, cards, badges, pin, pending, complete } = this
    this.api.set('school2', {
      version: VERSION,
      level,
      seed,
      cards: cards.slice(),
      badges: badges.slice(),
      pin,
      pending,
      complete,
    })
  }
  win(r, practice) {
    const ix = r.stage - 1,
      before = this.badges[ix] || 0
    const stars = r.strikes === 0 && !r.undoUsed ? 2 : 1
    const current = r.stage === this.level && r.seed === this.seed
    if (practice ? !before : !current) return { before, stars, better: false }
    this.badges[ix] = Math.max(before, stars)
    if (this.pin < 0 && !before && this.count === 1) this.pin = ix
    if (!practice) this.pending = true
    this.save()
    return { before, stars, better: this.badges[ix] > before }
  }
  next(id, replace) {
    if (!this.pending) return false
    if (id === 'skip') {
      if (this.cards.length !== 3) return false
    } else {
      if (!this.choices.includes(id)) return false
      if (this.cards.length === 3) {
        const i = this.cards.indexOf(replace)
        if (i < 0) return false
        this.cards[i] = id
      } else this.cards.push(id)
    }
    this.level++
    if (this.badges.length < this.level) this.badges.push(0)
    this.seed = seed()
    this.pending = false
    this.save()
    return true
  }
  change() {
    if (!this.pending) {
      this.seed = seed()
      this.save()
    }
  }
}
module.exports = { School, LESSONS, STICKERS, CARDS, seed, pairFor, lessonName }
