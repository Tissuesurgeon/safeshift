// Director: human-paced actions with a visible cursor and click ripples.
// The overlay lives in the top page (above Jira and the Forge iframe), and is moved from Node,
// because mouse events over the iframe never reach the top document.

const OVERLAY = `
(() => {
  if (window.__ssCursor) return
  const install = () => {
    if (!document.body || document.getElementById('ss-cursor')) return
    const s = document.createElement('style')
    s.textContent = \`
      #ss-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;
        transform:translate(-100px,-100px);transition:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}
      .ss-ripple{position:fixed;z-index:2147483646;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;
        border-radius:50%;border:2px solid #2DF5B9;background:rgba(45,245,185,.25);animation:ss-r .55s ease-out forwards}
      @keyframes ss-r{to{transform:scale(4.2);opacity:0}}\`
    document.head.appendChild(s)
    const c = document.createElement('div')
    c.id = 'ss-cursor'
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l16 9.5-7 1.6L9.6 20z" fill="#fff" stroke="#06070B" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    document.body.appendChild(c)
  }
  window.__ssCursor = {
    move(x, y, ms = 0) { install(); const c = document.getElementById('ss-cursor'); if (!c) return
      c.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.65,0,.35,1)' : 'none'
      c.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px)' },
    ripple(x, y) { install(); const r = document.createElement('div'); r.className = 'ss-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700) },
  }
  document.addEventListener('DOMContentLoaded', install)
  install()
})()`

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export class Director {
  constructor(page) {
    this.page = page
    this.x = 960
    this.y = 600
  }

  static async attach(page) {
    await page.addInitScript(OVERLAY)
    await page.evaluate(OVERLAY).catch(() => {})
    return new Director(page)
  }

  async #cursor(fn, ...args) {
    await this.page.evaluate(([f, a]) => window.__ssCursor?.[f](...a), [fn, args]).catch(() => {})
  }

  /** Glide the cursor to a point (top-page coordinates). The overlay animates in the page (smooth at
   *  any latency); the real mouse follows in a few steps so hover styles still trigger. */
  async glide(x, y, ms = 650) {
    await this.#cursor('move', x, y, ms)
    await this.page.mouse.move(x, y, { steps: 6 })
    await wait(ms)
    this.x = x
    this.y = y
  }

  async #center(locator) {
    await locator.waitFor({ state: 'visible', timeout: 20000 })
    await locator.scrollIntoViewIfNeeded()
    const b = await locator.boundingBox()
    if (!b) throw new Error('No box for ' + locator)
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }

  async hover(locator, { ms = 650, pause = 500 } = {}) {
    const { x, y } = await this.#center(locator)
    await this.glide(x, y, ms)
    await wait(pause)
  }

  async click(locator, { ms = 650, pause = 900 } = {}) {
    const { x, y } = await this.#center(locator)
    await this.glide(x, y, ms)
    await wait(180)
    await this.#cursor('ripple', x, y)
    await this.page.mouse.click(x, y)
    await wait(pause)
  }

  /** Type like a person into a focused field. */
  async type(locator, text, { delay = 45 } = {}) {
    await this.click(locator, { pause: 200 })
    await locator.pressSequentially(text, { delay })
  }

  /** Smooth mouse-wheel scroll under the cursor (works for inner scroll panels too). */
  async wheel(px, ms = 1500) {
    const steps = Math.max(10, Math.round(ms / 40))
    for (let i = 0; i < steps; i++) {
      await this.page.mouse.wheel(0, px / steps)
      await wait(ms / steps)
    }
  }

  /** Smooth-scroll a scroller inside a frame/page (selector or window). */
  async scroll(root, by, { ms = 1400, selector } = {}) {
    await root.evaluate(
      ([by, ms, sel]) =>
        new Promise((done) => {
          const el = sel ? document.querySelector(sel) : document.scrollingElement
          const start = el.scrollTop, t0 = performance.now()
          const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
          const step = (now) => {
            const t = Math.min(1, (now - t0) / ms)
            el.scrollTop = start + by * ease(t)
            t < 1 ? requestAnimationFrame(step) : done()
          }
          requestAnimationFrame(step)
        }),
      [by, ms, selector ?? null],
    )
  }
}

/** Find the SafeShift Custom UI frame inside Jira (or the page itself when running standalone). */
export async function appFrame(page, { marker = 'body', timeout = 45000 } = {}) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    for (const f of page.frames()) {
      if (f === page.mainFrame() && page.frames().length > 1) continue
      try {
        if (await f.locator(marker).first().isVisible()) return f
      } catch {}
    }
    await wait(500)
  }
  throw new Error('SafeShift frame not found: ' + marker)
}
