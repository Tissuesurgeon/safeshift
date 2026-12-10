/**
 * Lazy access to @forge/bridge. Every bridge module calls the host bridge when it is first evaluated, which throws
 * outside Atlassian, so it must only be loaded once we know we're inside a Forge iframe.
 */
export const bridge = () => import("@forge/bridge")
