/**
 * Theme store. Dark by default, light as the alternate.
 *
 * - Standalone (`pnpm dev`): toggles the `dark` class on <html> and remembers the choice in localStorage.
 * - Inside Jira (Forge Custom UI): Jira owns the theme. `view.theme.enable()` sets `data-color-mode` on <html>
 *   and loads the `--ds-*` tokens; we mirror that attribute onto the `.dark` class so every existing selector
 *   keeps working, and the in-app toggle is hidden.
 */
import { useSyncExternalStore } from "react"
import { bridge } from "@/lib/bridge"
import { getForgeContext } from "@/lib/forge"

export type Theme = "dark" | "light"
const KEY = "safeshift-theme"
const listeners = new Set<() => void>()
let forgeOwned = false

function read(): Theme {
  try {
    return (localStorage.getItem(KEY) as Theme) === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

let theme: Theme = read()
apply(theme)

function apply(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark")
}

function emit() {
  listeners.forEach((l) => l())
}

export function setTheme(t: Theme, persist = true) {
  if (forgeOwned) return
  theme = t
  apply(t)
  if (persist) {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* storage can be blocked inside iframes — fine */
    }
  }
  emit()
}

export const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark")

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => theme,
  )
}

/** True when Jira controls the theme (hide the toggle). */
export function useForgeTheme(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => forgeOwned,
  )
}

// Inside Forge, hand theme control to Jira.
void getForgeContext().then(async (ctx) => {
  if (!ctx) return
  forgeOwned = true
  const html = document.documentElement
  const sync = () => {
    const mode = html.getAttribute("data-color-mode")
    theme = mode === "light" ? "light" : "dark"
    apply(theme)
    emit()
  }
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ["data-color-mode"] })
  try {
    const { view } = await bridge()
    await view.theme.enable()
  } catch {
    /* older hosts: keep Pulse dark */
  }
  sync()
  emit()
})
