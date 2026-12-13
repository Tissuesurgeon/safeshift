import React from 'react'
import { AbsoluteFill, continueRender, delayRender, staticFile } from 'remotion'

// Pulse design tokens (same as the app).
export const C = {
  base: '#06070B',
  panel: '#0D0F16',
  line: 'rgba(255,255,255,0.08)',
  text: '#F4F6FA',
  muted: '#8A93A6',
  mint: '#2DF5B9',
  cyan: '#22C6FF',
  violet: '#8C7BFF',
  red: '#FF5C7A',
  amber: '#FFB547',
}
export const AGENT_GRADIENT = `linear-gradient(120deg, ${C.mint} 0%, ${C.cyan} 55%, ${C.violet} 100%)`
export const SANS = 'Geist, system-ui, sans-serif'
export const MONO = '"Geist Mono", ui-monospace, monospace'

// Load Geist once for every render worker.
const fontHandle = typeof window !== 'undefined' ? delayRender('fonts') : null
if (typeof window !== 'undefined') {
  const faces = [
    new FontFace('Geist', `url(${staticFile('fonts/geist-latin-wght-normal.woff2')})`, { weight: '100 900' }),
    new FontFace('Geist Mono', `url(${staticFile('fonts/geist-mono-latin-wght-normal.woff2')})`, { weight: '100 900' }),
  ]
  Promise.all(faces.map((f) => f.load()))
    .then((loaded) => loaded.forEach((f) => document.fonts.add(f)))
    .finally(() => fontHandle !== null && continueRender(fontHandle))
}

export const Backdrop: React.FC<{ children?: React.ReactNode; glow?: number }> = ({ children, glow = 1 }) => (
  <AbsoluteFill style={{ background: C.base, fontFamily: SANS, color: C.text }}>
    <AbsoluteFill
      style={{
        opacity: glow,
        background: `radial-gradient(900px 600px at 12% 0%, rgba(45,245,185,0.10), transparent 70%),
                     radial-gradient(900px 700px at 100% 100%, rgba(140,123,255,0.12), transparent 70%)`,
      }}
    />
    <AbsoluteFill
      style={{
        opacity: 0.35,
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '32px 32px',
      }}
    />
    {children}
  </AbsoluteFill>
)

export const Mark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 512 512">
    <defs>
      <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor={C.mint} />
        <stop offset=".55" stopColor={C.cyan} />
        <stop offset="1" stopColor={C.violet} />
      </linearGradient>
      <linearGradient id="sheen" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".28" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="150" fill="url(#g)" />
    <rect width="512" height="512" rx="150" fill="url(#sheen)" />
    <path d="M256 104 146 146v86c0 73 47 130 110 157 63-27 110-84 110-157v-86Z" fill="#04150F" fillOpacity=".08" stroke="#04150F" strokeWidth="34" strokeLinejoin="round" />
    <path d="M256 196v104M204 248h104" stroke="#04150F" strokeWidth="34" strokeLinecap="round" />
  </svg>
)

export const GradientText: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <span style={{ background: AGENT_GRADIENT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', ...style }}>
    {children}
  </span>
)

export const Pill: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = C.mint, style }) => (
  <div
    style={{
      display: 'inline-flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderRadius: 999,
      border: `1px solid ${C.line}`, background: 'rgba(13,15,22,0.85)', fontSize: 26, fontWeight: 500, ...style,
    }}
  >
    <span style={{ width: 10, height: 10, borderRadius: 99, background: color, boxShadow: `0 0 14px ${color}` }} />
    {children}
  </div>
)
