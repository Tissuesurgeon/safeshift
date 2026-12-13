// Record demo scenes from the real production app in Jira.
//   node capture/record.mjs            → all scenes in order
//   node capture/record.mjs overview   → one scene
// Each scene becomes clips/<name>.webm plus clips/<name>.json ({ readyAtMs }) so the edit can cut the page load.
// Scenes after "notes" change data (report, publish, approve): reload the sample ward before a full retake.
import fs from 'node:fs/promises'
import path from 'node:path'
import { launch, URLS, CLIPS } from './browser.mjs'
import { Director, appFrame, wait } from './director.mjs'

const btn = (f, name) => f.getByRole('button', { name, exact: false }).first()

const SCENES = {
  /** 0:20–0:45 · overview: countdown, KPIs, risk list, approved safety alert. */
  async overview({ d, app }) {
    await wait(1500)
    await d.hover(app.getByText('Handover in', { exact: false }).first(), { ms: 900, pause: 1500 })
    await d.hover(app.getByText('SAFETY ALERT', { exact: false }).first(), { ms: 900, pause: 2500 })
    await d.hover(app.getByText('Possible incidents').first(), { pause: 1500 })
    await d.hover(app.getByText('Patients by risk').first(), { pause: 800 })
    await app.getByText('Patients by risk').first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    await wait(3500)
  },

  /** 0:45–1:10 · review notes: highlighted phrases, "Not an incident" + Undo. */
  async notes({ d, app }) {
    await d.click(btn(app, 'Review notes'), { pause: 2500 })
    await d.hover(app.locator('mark').first(), { ms: 900, pause: 3000 })
    await d.hover(app.getByText(/\d+% sure/).first(), { pause: 2000 })
    await d.hover(app.locator('mark').nth(1), { pause: 2000 })
    await d.hover(app.getByText(/\d+% ready/).first(), { pause: 2000 })
    // Dismiss the near miss, then undo it (shows the nurse decides; leaves data unchanged).
    await d.click(app.getByRole('button', { name: 'Not an incident' }).nth(1), { pause: 1800 })
    await d.click(app.getByRole('button', { name: /Undo/ }).first(), { pause: 2500 })
  },

  /** 1:10–1:35 · one-tap report for the Bed 07 fall → Send. */
  async report({ d, app }) {
    await d.click(btn(app, 'Review notes'), { pause: 2000 })
    await d.click(btn(app, 'Report in one tap'), { pause: 1500 })
    await app.getByText('The agent is filling in the report').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {})
    await wait(1500)
    await d.hover(app.getByText('What happened').first(), { pause: 2500 })
    await d.click(app.getByText('Harm level').first(), { pause: 800 })
    await d.click(app.getByRole('option', { name: 'Low' }).or(app.getByRole('radio', { name: 'Low' })).first(), { pause: 1200 })
    await d.click(btn(app, 'Send report'), { pause: 1000 })
    await app.getByText('Reported').first().waitFor({ timeout: 60000 })
    await d.hover(app.getByText('Reported').first(), { pause: 3000 })
  },

  /** 1:35–2:15 · write handover (agent steps + streaming), publish, open in Confluence. */
  async handover({ d, app, page }) {
    await d.click(btn(app, 'Write handover'), { pause: 1500 })
    await app.getByText(/Ready to publish|Handover ready/).first().waitFor({ timeout: 180000 })
    await wait(2000)
    await d.scroll(app, 500, { ms: 2500 })
    await wait(1500)
    await d.click(btn(app, 'Publish handover'), { pause: 1000 })
    await app.getByText(/Handover published/).first().waitFor({ timeout: 90000 })
    await wait(2500)
    const [conf] = await Promise.all([page.context().waitForEvent('page'), d.click(btn(app, 'Open in Confluence'), { pause: 300 })])
    await conf.waitForLoadState('domcontentloaded')
    await conf.bringToFront()
    await wait(6000)
    await page.bringToFront()
    await d.click(btn(app, "I've read"), { pause: 3000 })
  },

  /** 2:15–3:05 · safety lead: KPIs, pattern card, heat grid, approve into handovers. */
  async lead({ d, app }) {
    await d.click(app.getByRole('button', { name: 'Safety lead' }).or(app.getByRole('tab', { name: 'Safety lead' })).first(), { pause: 3000 })
    await d.hover(app.getByText(/falls?/i).first(), { ms: 900, pause: 2500 })
    await d.click(btn(app, 'Add to handovers'), { pause: 2000 })
    await d.hover(app.getByText('What nurses will see').first(), { pause: 2500 })
    await d.click(app.getByRole('dialog').getByRole('button', { name: /Add to handovers/ }), { pause: 3000 })
    await d.click(app.getByRole('button', { name: 'Nurse' }).or(app.getByRole('tab', { name: 'Nurse' })).first(), { pause: 3500 })
  },
}

/** Hide Jira's left sidebar (it lists other vendors' apps and the dev build). */
async function collapseSidebar(page) {
  const toggle = page.getByRole('button', { name: /collapse sidebar|close sidebar/i }).first()
  if (await toggle.isVisible().catch(() => false)) await toggle.click()
  else {
    await page.mouse.click(5, 300).catch(() => {})
    await page.keyboard.press('[')
  }
  // Drop the tooltip the toggle leaves behind (focus + hover).
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await page.mouse.move(960, 600)
  await page.keyboard.press('Escape')
  await wait(600)
}

async function recordScene(name) {
  const tmp = path.join(CLIPS, '.tmp-' + name)
  await fs.rm(tmp, { recursive: true, force: true })
  const ctx = await launch({ recordDir: tmp, headless: !!process.env.SS_HEADLESS })
  const page = ctx.pages()[0] ?? (await ctx.newPage())
  const t0 = Date.now()
  const d = await Director.attach(page)
  await page.goto(process.env.SS_URL ?? URLS.home, { waitUntil: 'domcontentloaded' })
  const app = await appFrame(page, { marker: 'text=Shift overview' })
  await collapseSidebar(page)
  await wait(1500) // let charts and fonts settle
  const readyAtMs = Date.now() - t0
  console.log(`▶ ${name} (ready after ${(readyAtMs / 1000).toFixed(1)} s)`)
  try {
    await SCENES[name]({ d, app, page })
  } finally {
    const video = page.video()
    await ctx.close()
    const src = await video.path()
    await fs.rename(src, path.join(CLIPS, name + '.webm'))
    await fs.writeFile(path.join(CLIPS, name + '.json'), JSON.stringify({ readyAtMs }, null, 2))
    await fs.rm(tmp, { recursive: true, force: true })
    console.log(`  saved clips/${name}.webm`)
  }
}

await fs.mkdir(CLIPS, { recursive: true })
const only = process.argv.slice(2)
for (const name of only.length ? only : Object.keys(SCENES)) {
  if (!SCENES[name]) throw new Error(`Unknown scene "${name}". Scenes: ${Object.keys(SCENES).join(', ')}`)
  await recordScene(name)
}
