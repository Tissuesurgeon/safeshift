// Shared browser setup for the SafeShift demo capture.
// A dedicated Chrome profile in video/.profile keeps the Atlassian login between runs
// (gitignored; the user signs in by hand, the scripts never see a password).
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..')
export const PROFILE = path.join(ROOT, '.profile')
export const CLIPS = path.join(ROOT, 'clips')

export const SITE = 'https://one-atlas-savx.atlassian.net'
const APP = 'bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6'
const PROD_ENV = 'dcc25648-c4dc-4fac-bba6-55ac2c1f8116'
export const URLS = {
  home: `${SITE}/jira/apps/${APP}/${PROD_ENV}`,
  setup: `${SITE}/jira/settings/apps/${APP}/${PROD_ENV}`,
  confluence: `${SITE}/wiki`,
  rovo: `${SITE}/chat`,
}

export const SIZE = { width: 1920, height: 1080 }

/** Launch Chrome with the persistent profile. Pass recordDir to record a .webm of the session. */
export async function launch({ recordDir, headless = false } = {}) {
  return chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome',
    headless,
    viewport: SIZE,
    screen: SIZE,
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    locale: 'en-GB',
    ignoreDefaultArgs: ['--enable-automation'],
    args: ['--disable-blink-features=AutomationControlled', '--window-position=0,0', `--window-size=${SIZE.width},${SIZE.height + 120}`, '--hide-scrollbars'],
    ...(recordDir ? { recordVideo: { dir: recordDir, size: SIZE } } : {}),
  })
}
