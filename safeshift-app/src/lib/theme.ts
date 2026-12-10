/** Minimal theme store: dark by default, light as the alternate. Toggles the `dark` class on <html>. */
import { useSyncExternalStore } from "react"

export type Theme = "dark" | "light"
const KEY = "safeshift-theme"
const listeners = new Set<() => void>()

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

export function setTheme(t: Theme, persist = true) {
  theme = t
  apply(t)
  if (persist) {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* storage can be blocked inside iframes — fine */
    }
  }
  listeners.forEach((l) => l())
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
