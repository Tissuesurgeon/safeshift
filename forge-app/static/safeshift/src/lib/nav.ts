/** Navigation helpers that work inside Jira (router) and standalone (new tab). */
import { bridge } from "./bridge"
import { getForgeContext } from "./forge"

export async function openUrl(url: string) {
  const ctx = await getForgeContext()
  if (ctx) {
    try {
      const { router } = await bridge()
      await router.open(url)
      return
    } catch {
      /* fall through */
    }
  }
  window.open(url, "_blank", "noopener")
}

export async function openIssue(key: string) {
  const ctx = await getForgeContext()
  const base = (ctx?.siteUrl as string | undefined) ?? ""
  await openUrl(`${base}/browse/${key}`)
}
