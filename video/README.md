# SafeShift demo video

Two parts: **capture** records the real app with Playwright, and **Remotion** cuts it together with motion graphics.

## 1. Capture (real app, production site)

```bash
npm install
npm run login              # once: sign in to Atlassian in the separate capture profile (.profile/)
npm run capture            # all scenes: overview notes report handover confluence lead
node capture/record.mjs notes report   # or just some
```

Each scene writes `clips/<scene>.webm` (1920×1080) plus `clips/<scene>.json` with `readyAtMs`, the moment the app
finished loading. Before a full retake: in SafeShift setup, **Remove sample data → Load sample ward**, and move the
old handover page in Confluence to the trash.

## 2. Edit (Remotion)

```bash
npm run studio             # preview and scrub in the browser
npm run render             # → out/safeshift-demo.mp4 (H.264, 1080p30)
npm run still -- --frame=900 out/still.png
```

The whole edit lives in `remotion/timeline.ts`:

- `segments`: which part of each clip to use, and at what speed. Sped-up parts show a "2.5× speed" badge.
- `captions`: one line per beat, for people watching muted. Times are clip times, so they stay in sync with the
  cuts.
- `zooms`: slow push-ins on the part that matters.
- `ROVO_CLIP` / `MCP_CLIP`: if you record Rovo Chat or an MCP client yourself, save it as `clips/rovo.webm` or
  `clips/mcp.webm` and fill these in. It then replaces the explainer card.

The video has no audio. Record the voiceover separately (see `docs/VIDEO_SCRIPT.md`) and lay it under the render in
any editor, or add it as an `<Audio>` track in `remotion/Demo.tsx`.

`public/clips` is a symlink to `clips/`. Fonts are Geist, copied from the app's UI dependencies.
