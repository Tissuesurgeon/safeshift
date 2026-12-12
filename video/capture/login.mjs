// One-time login: opens Chrome on the production SafeShift page with the capture profile.
// Sign in to Atlassian by hand, check SafeShift loads, then close the window.
import { launch, URLS } from './browser.mjs'

const ctx = await launch()
const page = ctx.pages()[0] ?? (await ctx.newPage())
await page.goto(URLS.home)
console.log('\nSign in to Atlassian in the Chrome window, open SafeShift, then close the window to finish.\n')
await new Promise((resolve) => ctx.on('close', resolve))
console.log('Login saved in video/.profile')
