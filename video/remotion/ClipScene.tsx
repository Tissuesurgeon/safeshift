import React from 'react'
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { Backdrop, C, Pill } from './theme'
import { ClipShot, FPS, outputTime, segOut, sourceTime, Zoom } from './timeline'
import type { BlurBox, BlurTrack } from './blurs'

const FRAME_W = 1600
const FRAME_H = 900
const FRAME_TOP = 78

function zoomAt(zooms: Zoom[] | undefined, t: number) {
  if (!zooms?.length) return { scale: 1, x: 50, y: 50 }
  const times = zooms.map((z) => z.at)
  const opts = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) } as const
  if (zooms.length === 1) return zooms[0]
  return {
    scale: interpolate(t, times, zooms.map((z) => z.scale), opts),
    x: interpolate(t, times, zooms.map((z) => z.x), opts),
    y: interpolate(t, times, zooms.map((z) => z.y), opts),
  }
}

export const ClipScene: React.FC<{ shot: ClipShot }> = ({ shot }) => {
  const frame = useCurrentFrame()
  const out = frame / FPS
  const src = sourceTime(shot, out)
  const z = zoomAt(shot.zooms, src)

  // Which segment are we in (for the speed badge)?
  let acc = 0
  let rate = 1
  for (const g of shot.segments) {
    if (out < acc + segOut(g)) { rate = g.rate ?? 1; break }
    acc += segOut(g)
  }

  const captionIdx = shot.captions.reduce((idx, c, i) => (src >= c.at ? i : idx), -1)
  const caption = captionIdx >= 0 ? shot.captions[captionIdx] : null

  const enter = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) })

  let start = 0
  return (
    <Backdrop>
      {/* Chapter */}
      <div style={{ position: 'absolute', top: 18, left: 160, opacity: enter, transform: `translateY(${(1 - enter) * -12}px)` }}>
        <Pill style={{ fontSize: 24, padding: '7px 18px' }}>{shot.chapter}</Pill>
      </div>
      {rate > 1.01 && (
        <div style={{ position: 'absolute', top: 22, right: 160, fontFamily: 'Geist Mono, monospace', fontSize: 22, color: C.muted, border: `1px solid ${C.line}`, borderRadius: 8, padding: '6px 12px' }}>
          {rate}× speed
        </div>
      )}

      {/* App frame */}
      <div
        style={{
          position: 'absolute', left: (1920 - FRAME_W) / 2, top: FRAME_TOP, width: FRAME_W, height: FRAME_H,
          borderRadius: 18, overflow: 'hidden', border: `1px solid ${C.line}`,
          boxShadow: '0 30px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(45,245,185,0.06)',
          opacity: enter, transform: `scale(${0.97 + 0.03 * enter})`,
        }}
      >
        <AbsoluteFill style={{ transform: `scale(${z.scale})`, transformOrigin: `${z.x}% ${z.y}%` }}>
          {shot.segments.map((g, i) => {
            const len = Math.round(segOut(g) * FPS)
            const from = start
            start += len
            return (
              <Sequence key={i} from={from} durationInFrames={len} layout="none">
                <OffthreadVideo
                  src={staticFile(`clips/${shot.file}`)}
                  startFrom={Math.round((shot.readyAt + g.from) * FPS)}
                  playbackRate={g.rate ?? 1}
                  muted
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                />
              </Sequence>
            )
          })}
          {shot.blur && <Blurs track={shot.blur} t={src} />}
        </AbsoluteFill>
      </div>

      {/* Caption */}
      {caption && <Caption text={caption.text} age={frame - Math.round(outputTime(shot, caption.at) * FPS)} />}
    </Backdrop>
  )
}

const Caption: React.FC<{ text: string; age: number }> = ({ text, age }) => {
  const f = interpolate(age, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: FRAME_TOP + FRAME_H + 16, display: 'flex', justifyContent: 'center' }}>
      <div style={{ fontSize: 34, fontWeight: 500, letterSpacing: -0.3, color: C.text, opacity: f, transform: `translateY(${(1 - f) * 8}px)` }}>
        {text}
      </div>
    </div>
  )
}

const rgb = (c: [number, number, number], add = 0) => `rgb(${c.map((v) => Math.min(255, v + add)).join(',')})`
// Opaque frosted look: a soft, slightly lighter wash over the page colour.
const frost = (c: [number, number, number]) => `linear-gradient(100deg, ${rgb(c, 16)}, ${rgb(c, 26)} 45%, ${rgb(c, 18)})`

/**
 * Frosted boxes over names, following the page. Coordinates are source pixels (1920×1080).
 * The video shows whole frames, so each box covers wherever its name is within ±SLACK s: same size at rest,
 * a little taller while the page moves.
 */
const SLACK = 0.08
const Blurs: React.FC<{ track: BlurTrack; t: number }> = ({ track, t }) => {
  const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
  const at = (pts: [number, number][], u: number) => interpolate(u, pts.map((p) => p[0]), pts.map((p) => p[1]), clamp)
  const yAt = (b: BlurBox, u: number) => (b.track ? at(b.track, u) + b.y : b.y - at(track.scroll, u))
  const pct = (v: number, of: number) => `${(v / of) * 100}%`
  return (
    <AbsoluteFill style={{ clipPath: `inset(${pct(track.fixedTop, 1080)} 0 0 0)` }}>
      {track.boxes.filter((b) => t >= (b.from ?? -Infinity)).map((b, i) => {
        const ys = [-1, -0.5, 0, 0.5, 1].map((k) => yAt(b, t + k * SLACK))
        const top = Math.min(...ys)
        const height = Math.max(...ys) - top + b.h
        return (
          <div
            key={i}
            style={{
              position: 'absolute', left: pct(b.x, 1920), top: pct(top, 1080), width: pct(b.w, 1920), height: pct(height, 1080),
              background: frost(b.bg), borderRadius: 6, boxShadow: '0 0 6px 2px ' + rgb(b.bg, 14),
            }}
          />
        )
      })}
    </AbsoluteFill>
  )
}
