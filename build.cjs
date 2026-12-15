'use strict'
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
process.chdir(__dirname)
const art = [
  'idle',
  'teach',
  'turn',
  'caught',
  ...Array.from({ length: 8 }, (_, i) => 'f' + i),
  ...Array.from({ length: 12 }, (_, i) => 's' + i),
].map((x) => x + '.png')
const audio = ['alert', 'bgm', 'bite', 'caught', 'flip', 'win'].map((x) => x + '.mp3')
const files = [...art, ...audio, 'room.jpg', 'share.jpg']
const missing = files
  .map((x) => path.join('project', 'assets', x))
  .concat('web/assets/wide.jpg')
  .filter((x) => !fs.existsSync(x))
if (missing.length) {
  console.error(
    '缺少素材。请先运行 python3 demo_assets.py 或按 README 放置自己的素材。\n' + missing.join('\n')
  )
  process.exit(1)
}
for (const file of files) {
  fs.copyFileSync(path.join('project', 'assets', file), path.join('web', 'assets', file))
}
const options = { bundle: true, platform: 'browser', target: 'es2018', charset: 'utf8' }
esbuild.buildSync({
  ...options,
  entryPoints: ['browse.js'],
  outfile: 'web/snack.js',
  banner: { js: '/*! Snack Sneak | Copyright (c) 2026 Mars-1010 | MIT License */' },
  footer: { js: '/*\n' + fs.readFileSync('LICENSE', 'utf8') + '\n*/' },
})
esbuild.buildSync({
  ...options,
  entryPoints: ['qr-entry.js'],
  outfile: 'web/qr.js',
  minify: true,
  footer: { js: '/*\n' + fs.readFileSync('THIRD_PARTY.txt', 'utf8') + '\n*/' },
})
console.log('已构建 web/。可运行 python3 -m http.server 8080 --bind 127.0.0.1 --directory web')
