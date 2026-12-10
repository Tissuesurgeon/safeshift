/**
 * UI smoke test (standalone mock mode): builds are served with `vite preview`, every route is visited,
 * and the run fails on any console error or uncaught exception.
 *   pnpm build && pnpm smoke         (CHROME_PATH=/path/to/chrome to use a system browser)
 */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4174;
const BASE = `http://localhost:${PORT}/`;
const ROUTES = ['#overview', '#notes', '#notes?sheet=WARD-11', '#handover', '#published', '#lead', '#overview?cmd=1', '#overview?panel=1', '#overview?theme=light'];

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(BASE)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('vite preview did not start');
}

await waitForServer();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`${page.url()} :: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`${page.url()} :: ${e.message}`));
let blank = 0;
for (const r of ROUTES) {
  await page.goto(BASE + r);
  await page.waitForTimeout(r.startsWith('#handover') ? 8000 : 2000);
  const text = (await page.locator('body').innerText()).trim();
  if (!text) blank++;
  console.log(`${text ? 'ok   ' : 'BLANK'} ${r}`);
}
await browser.close();
stop();
if (errors.length || blank) {
  console.error(`\n${errors.length} console error(s), ${blank} blank screen(s):\n${errors.join('\n')}`);
  process.exit(1);
}
console.log('\nSmoke test passed: no console errors, no blank screens.');
