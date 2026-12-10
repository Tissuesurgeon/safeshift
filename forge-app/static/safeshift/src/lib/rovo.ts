import { bridge } from "./bridge"
import { getForgeContext } from "./forge"

let enabled: Promise<boolean> | null = null

export function rovoEnabled(): Promise<boolean> {
  if (!enabled) {
    enabled = getForgeContext().then(async (ctx) => {
      if (!ctx) return false
      try {
        const { rovo } = await bridge()
        return await rovo.isEnabled()
      } catch {
        return false
      }
    })
  }
  return enabled
}

/** Opens Rovo Chat with the SafeShift agent. Returns false when Rovo isn't available. */
export async function openSafeShiftAgent(prompt?: string): Promise<boolean> {
  if (!(await rovoEnabled())) return false
  try {
    const { rovo } = await bridge()
    await rovo.open({ type: "forge", agentKey: "safeshift-agent", agentName: "SafeShift", prompt })
    return true
  } catch {
    return false
  }
}
