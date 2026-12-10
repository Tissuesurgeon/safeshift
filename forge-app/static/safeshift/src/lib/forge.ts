/**
 * Forge detection. Inside Jira the app runs in a Custom UI iframe and `view.getContext()` resolves;
 * standalone (`pnpm dev`) the bridge never answers, so we time out and fall back to sample data.
 */
import { bridge } from "./bridge"

export interface ForgeContext {
  moduleKey: string
  accountId?: string
  cloudId?: string
  siteUrl?: string
  locale?: string
  timezone?: string
  extension?: Record<string, unknown>
  [k: string]: unknown
}

let ctxPromise: Promise<ForgeContext | null> | null = null
let resolved: ForgeContext | null | undefined

function bridgePresent(): boolean {
  // The Forge host injects __bridge into the iframe; outside Atlassian it is absent.
  return typeof window !== "undefined" && "__bridge" in window
}

export function getForgeContext(): Promise<ForgeContext | null> {
  if (!ctxPromise) {
    ctxPromise = (async () => {
      if (!bridgePresent()) return null
      try {
        const timeout = new Promise<null>((r) => setTimeout(() => r(null), 1500))
        const { view } = await bridge()
        const ctx = (await Promise.race([view.getContext(), timeout])) as ForgeContext | null
        return ctx ?? null
      } catch {
        return null
      }
    })().then((c) => {
      resolved = c
      return c
    })
  }
  return ctxPromise
}

/** Sync flag; true once getForgeContext() resolved inside Atlassian. Before that, falls back to bridge presence. */
export const inForge = (): boolean => (resolved === undefined ? bridgePresent() : resolved !== null)
