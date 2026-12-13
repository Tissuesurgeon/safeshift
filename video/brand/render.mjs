// Render SafeShift brand images to docs/brand with headless Chromium.
//   node video/brand/render.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')
const out = path.join(repo, 'docs/brand')
const fonts = path.join(repo, 'forge-app/static/safeshift/node_modules/.pnpm')
const find = (pkg, file) => {
  const dir = fs.readdirSync(fonts).find((d) => d.startsWith(pkg + '@'))
  const f = path.join(fonts, dir, 'node_modules/@fontsource-variable', pkg.replace('@fontsource-variable+', ''), 'files', file)
  return 'data:font/woff2;base64,' + fs.readFileSync(f).toString('base64')
}
const geist = find('@fontsource-variable+geist', 'geist-latin-wght-normal.woff2')
const mono = find('@fontsource-variable+geist-mono', 'geist-mono-latin-wght-normal.woff2')
const mark = fs.readFileSync(path.join(out, 'safeshift-mark.svg'), 'utf8')

const base = `
@font-face{font-family:Geist;src:url(${geist}) format('woff2');font-weight:100 900}
@font-face{font-family:GeistMono;src:url(${mono}) format('woff2');font-weight:100 900}
*{margin:0;box-sizing:border-box}
body{font-family:Geist;color:#F4F6FA;-webkit-font-smoothing:antialiased}
.mark svg{width:100%;height:100%;display:block}
.word{font-weight:700;letter-spacing:-0.045em}
.grad{background:linear-gradient(110deg,#2DF5B9 0%,#22C6FF 55%,#8C7BFF 100%);-webkit-background-clip:text;color:transparent}
`

const dark = (w, h) => `
body{width:${w}px;height:${h}px;background:#06070B;position:relative;overflow:hidden}
.glow{position:absolute;inset:0;background:
  radial-gradient(60% 70% at 18% 30%,rgba(45,245,185,.16),transparent 60%),
  radial-gradient(50% 60% at 90% 95%,rgba(140,123,255,.14),transparent 60%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:28px 28px;
  -webkit-mask-image:radial-gradient(80% 80% at 50% 50%,#000,transparent)}
`

const pages = {
  // Square logo (Devpost avatar / app icon): mark only, transparent corners.
  'safeshift-logo-1024.png': { w: 1024, h: 1024, transparent: true, html: `<style>${base}body{width:1024px;height:1024px}</style><div class="mark" style="width:1024px;height:1024px">${mark}</div>` },

  // Square logo on dark with wordmark.
  'safeshift-logo-square-dark.png': {
    w: 1080, h: 1080,
    html: `<style>${base}${dark(1080, 1080)}
      .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:56px}
      .mark{width:400px;height:400px;filter:drop-shadow(0 30px 80px rgba(45,245,185,.35))}
      .word{font-size:150px}</style>
      <div class="glow"></div><div class="dots"></div>
      <div class="c"><div class="mark">${mark}</div><div class="word">SafeShift</div></div>`,
  },

  // Horizontal lockup, transparent (for README / slides).
  'safeshift-lockup.png': {
    w: 1600, h: 480, transparent: true,
    html: `<style>${base}body{width:1600px;height:480px;display:flex;align-items:center;justify-content:center;gap:64px}
      .mark{width:320px;height:320px}.word{font-size:200px}</style>
      <div class="mark">${mark}</div><div class="word">SafeShift</div>`,
  },

  // Devpost thumbnail, 3:2.
  'safeshift-thumbnail-3x2.png': {
    w: 1500, h: 1000,
    html: `<style>${base}${dark(1500, 1000)}
      .c{position:absolute;left:120px;right:120px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
      .row{display:flex;align-items:center;gap:44px}
      .mark{width:210px;height:210px;flex:none;filter:drop-shadow(0 24px 60px rgba(45,245,185,.35))}
      .word{font-size:168px;line-height:1}
      .tag{margin-top:64px;font-size:62px;font-weight:600;letter-spacing:-0.035em;line-height:1.12}
      .sub{margin-top:28px;font-size:31px;color:#A3ABBA;letter-spacing:-0.01em;line-height:1.4;max-width:1100px}
      .pills{position:absolute;left:120px;bottom:84px;display:flex;gap:14px;font-family:GeistMono;font-size:22px;letter-spacing:.06em;text-transform:uppercase}
      .pill{padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03);color:#C9D0DC}
      .pill b{color:#2DF5B9;font-weight:500}
      </style>
      <div class="glow"></div><div class="dots"></div>
      <div class="c">
        <div class="row"><div class="mark">${mark}</div><div class="word">SafeShift</div></div>
        <div class="tag">Safer shift changes, <span class="grad">built into Jira.</span></div>
        <div class="sub">Shift notes become one-tap incident reports, handovers publish to Confluence, and safety patterns reach the next shift.</div>
      </div>
      <div class="pills"><span class="pill"><b>●</b> Forge</span><span class="pill">Jira · JSM · Confluence</span><span class="pill">Rovo agent</span><span class="pill">MCP</span></div>`,
  },
}

const browser = await chromium.launch()
for (const [file, p] of Object.entries(pages)) {
  const page = await browser.newPage({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html><html><body>${p.html}</body></html>`)
  await page.evaluate(async () => { await document.fonts.load('700 100px Geist'); await document.fonts.load('500 20px GeistMono'); await document.fonts.ready })
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(out, file), omitBackground: !!p.transparent })
  await page.close()
  console.log('wrote docs/brand/' + file)
}
await browser.close()
