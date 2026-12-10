/**
 * Typed resolver client. Inside Jira → `invoke()` from @forge/bridge; standalone (`pnpm dev`) → the in-memory mock.
 * Resolvers return `{ ok: true, data } | { ok: false, error }`; this unwraps or throws ApiError.
 */
import { bridge } from "@/lib/bridge"
import type { Result, UserError } from "@/shared/types"
import { getForgeContext } from "@/lib/forge"

export class ApiError extends Error {
  code: string
  hint?: string
  validValues?: string[]
  constructor(e: UserError) {
    super(e.message)
    this.name = "ApiError"
    this.code = e.code
    this.hint = e.hint
    this.validValues = e.validValues
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function call<T>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const ctx = await getForgeContext()
  let res: Result<T>
  if (!ctx) {
    const { mockCall } = await import("./mock")
    res = (await mockCall(name, payload)) as Result<T>
  } else {
    res = await invokeWithRetry<T>(name, payload)
  }
  if (!res || typeof res !== "object" || !("ok" in res)) {
    throw new ApiError({ code: "INTERNAL", message: "Unexpected response from SafeShift." })
  }
  if (!res.ok) throw new ApiError(res.error)
  return res.data
}

async function invokeWithRetry<T>(name: string, payload: Record<string, unknown>): Promise<Result<T>> {
  const { invoke } = await bridge()
  try {
    return (await invoke(name, payload)) as Result<T>
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/429|rate limit|too many/i.test(msg)) {
      await sleep(1200)
      return (await invoke(name, payload)) as Result<T>
    }
    throw new ApiError({ code: "INTERNAL", message: "SafeShift couldn't reach its backend.", hint: "Check your connection and try again." })
  }
}
