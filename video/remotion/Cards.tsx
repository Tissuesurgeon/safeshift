import React from 'react'
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { AGENT_GRADIENT, Backdrop, C, GradientText, Mark, MONO, Pill } from './theme'
import { AUTHOR, FPS, REPO } from './timeline'

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
const ease = Easing.out(Easing.cubic)

/** 0→1 fade/slide in at `at` seconds, and 1→0 out at `until` seconds (optional). */
function useIn(at: number, until?: number, dur = 0.5) {
  const f = useCurrentFrame() / FPS
  const a = interpolate(f, [at, at + dur], [0, 1], { ...clamp, easing: ease })
  const b = until === undefined ? 1 : interpolate(f, [until, until + dur], [1, 0], { ...clamp, easing: ease })
  return Math.min(a, b)
}

const Rise: React.FC<{ at: number; until?: number; children: React.ReactNode; style?: React.CSSProperties; y?: number }> = ({ at, until, children, style, y = 24 }) => {
  const k = useIn(at, until)
  return <div style={{ opacity: k, transform: `translateY(${(1 - k) * y}px)`, ...style }}>{children}</div>
}

const Center: React.FC<{ children: React.ReactNode; gap?: number }> = ({ children, gap = 28 }) => (
  <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap, textAlign: 'center' }}>{children}</AbsoluteFill>
)

// ---------------------------------------------------------------- Intro (20 s)

export const Intro: React.FC = () => {
  const frame = useCurrentFrame()
  const t = frame / FPS
  // Clock 06:58 → 07:00 over the first 5 s.
  const minutes = Math.min(2, Math.floor(interpolate(t, [0.4, 4.6], [0, 2.999], clamp)))
  const clockText = ['06:58', '06:59', '07:00'][minutes]

  const { fps } = useVideoConfig()
  const logo = spring({ frame: frame - 13 * fps, fps, config: { damping: 14, mass: 0.8 } })

  return (
    <Backdrop>
      {/* Beat 1: the morning handover */}
      <Center gap={22}>
        <Rise at={0.2} until={5.6}>
          <div style={{ fontFamily: MONO, fontSize: 170, fontWeight: 600, letterSpacing: -4, color: minutes >= 2 ? C.mint : C.text }}>{clockText}</div>
        </Rise>
        <Rise at={1.4} until={5.6}>
          <div style={{ fontSize: 52, fontWeight: 500, color: C.muted }}>One tired nurse hands the ward to another.</div>
        </Rise>
      </Center>

      {/* Beat 2: what gets lost */}
      <Center gap={30}>
        <Rise at={6.2} until={12.4}>
          <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -1.5 }}>“She was on the floor at two.”</div>
        </Rise>
        <Rise at={7.6} until={12.4}>
          <div style={{ fontSize: 46, color: C.red, fontWeight: 500 }}>Said at handover. Never reported.</div>
        </Rise>
        <Rise at={9.4} until={12.4}>
          <div style={{ fontSize: 46, color: C.muted, fontWeight: 500 }}>And the lesson rarely reaches the next night shift.</div>
        </Rise>
      </Center>

      {/* Beat 3: SafeShift */}
      <Center gap={34}>
        <div style={{ transform: `scale(${logo})`, opacity: Math.min(1, logo * 1.4) }}>
          <Mark size={200} />
        </div>
        <Rise at={13.6}>
          <div style={{ fontSize: 128, fontWeight: 700, letterSpacing: -4, lineHeight: 1 }}>SafeShift</div>
        </Rise>
        <Rise at={14.4}>
          <div style={{ fontSize: 50, fontWeight: 500 }}>
            <GradientText>Every shift change, safer.</GradientText>
          </div>
        </Rise>
        <Rise at={15.6}>
          <div style={{ fontSize: 30, color: C.muted, marginTop: 10 }}>A Forge app for Jira, Jira Service Management, Confluence and Rovo</div>
        </Rise>
        <Rise at={16.4}>
          <div style={{ fontSize: 26, color: C.muted, fontFamily: MONO }}>by {AUTHOR} · Codegeist 2026</div>
        </Rise>
      </Center>
    </Backdrop>
  )
}

// ---------------------------------------------------------------- Shared bits

const Title: React.FC<{ kicker: string; children: React.ReactNode }> = ({ kicker, children }) => (
  <div style={{ position: 'absolute', top: 90, left: 0, right: 0, textAlign: 'center' }}>
    <Rise at={0.1}>
      <Pill>{kicker}</Pill>
    </Rise>
    <Rise at={0.4}>
      <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, marginTop: 26 }}>{children}</div>
    </Rise>
  </div>
)

const Chip: React.FC<{ at: number; children: React.ReactNode; color?: string; mono?: boolean; style?: React.CSSProperties }> = ({ at, children, color = C.mint, mono, style }) => {
  const k = useIn(at, undefined, 0.35)
  return (
    <div
      style={{
        opacity: k, transform: `translateY(${(1 - k) * 16}px) scale(${0.96 + 0.04 * k})`,
        padding: '14px 22px', borderRadius: 14, border: `1px solid ${C.line}`, background: C.panel,
        fontSize: 28, fontFamily: mono ? MONO : undefined, display: 'flex', alignItems: 'center', gap: 14, ...style,
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: 2, background: color, flex: 'none' }} />
      {children}
    </div>
  )
}

const Note: React.FC<{ at: number; children: React.ReactNode; top: number }> = ({ at, children, top }) => (
  <div style={{ position: 'absolute', top, left: 0, right: 0, textAlign: 'center' }}>
    <Rise at={at}>
      <div style={{ fontSize: 34, color: C.muted }}>{children}</div>
    </Rise>
  </div>
)

// ---------------------------------------------------------------- Rovo agent (explainer)

const ACTIONS = [
  'Get shift notes', 'Review shift notes for incidents', 'Get patient summary', 'Create incident report',
  'Draft handover', 'Publish handover', 'Get published handover', 'Get ward safety trends', 'List safety patterns',
]
const SKILLS = ['Shift handover', 'Incident triage', 'Safety patterns']

export const AgentCard: React.FC = () => (
  <Backdrop>
    <Title kicker="Rovo agent">
      The same brain, <GradientText>in Rovo</GradientText>
    </Title>
    <div style={{ position: 'absolute', top: 330, left: 200, right: 200, display: 'flex', gap: 60 }}>
      <div style={{ flex: 1.6 }}>
        <Rise at={1}><div style={{ fontSize: 28, color: C.muted, marginBottom: 18, fontFamily: MONO }}>9 actions</div></Rise>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {ACTIONS.map((a, i) => (
            <Chip key={a} at={1.3 + i * 0.35} color={a.startsWith('Create') || a.startsWith('Publish') ? C.amber : C.mint}>{a}</Chip>
          ))}
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <Rise at={5}><div style={{ fontSize: 28, color: C.muted, marginBottom: 18, fontFamily: MONO }}>3 skills</div></Rise>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {SKILLS.map((s, i) => (
            <Chip key={s} at={5.3 + i * 0.4} color={C.violet}>{s}</Chip>
          ))}
        </div>
        <Rise at={8} style={{ marginTop: 40 }}>
          <div style={{ fontSize: 30, lineHeight: 1.4, padding: 26, borderRadius: 16, border: `1px solid rgba(255,181,71,0.35)`, background: 'rgba(255,181,71,0.06)' }}>
            <span style={{ color: C.amber, fontWeight: 600 }}>Asks first.</span> Reporting an incident or publishing a handover waits for your confirmation.
          </div>
        </Rise>
      </div>
    </div>
    <Note at={10} top={900}>Ask in Rovo Chat: “Any possible incidents tonight?” It answers with the Jira keys.</Note>
    <Note at={14} top={960}>Usable in Rovo Chat, the editor and Automation.</Note>
  </Backdrop>
)

// ---------------------------------------------------------------- MCP (explainer)

const TOOLS = ['get_ward_safety_trends', 'get_handover', 'create_incident', 'get_shift_notes', 'list_safety_patterns']

export const McpCard: React.FC = () => (
  <Backdrop>
    <Title kicker="Rovo MCP">
      SafeShift tools <GradientText>for any AI agent</GradientText>
    </Title>
    <div style={{ position: 'absolute', top: 360, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 80, alignItems: 'center' }}>
      <Rise at={0.8}>
        <div style={{ width: 360, padding: 30, borderRadius: 22, border: `1px solid ${C.line}`, background: C.panel, textAlign: 'center' }}>
          <div style={{ fontSize: 26, color: C.muted, fontFamily: MONO }}>rovo:mcp</div>
          <div style={{ fontSize: 42, fontWeight: 700, marginTop: 10 }}>SafeShift MCP</div>
          <div style={{ fontSize: 24, color: C.muted, marginTop: 10 }}>runs on Forge, signs in with Atlassian</div>
        </div>
      </Rise>
      <Flow at={1.6} width={140} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {TOOLS.map((t, i) => (
          <Chip key={t} at={2 + i * 0.45} mono color={t === 'create_incident' ? C.amber : C.cyan}>{t}</Chip>
        ))}
      </div>
    </div>
    <Note at={5.5} top={820}>Read tools return real counts from Jira. <span style={{ color: C.amber }}>create_incident</span> is a dry run until you confirm.</Note>
    <Note at={9} top={890}>
      Plus an open-source <span style={{ color: C.text, fontFamily: MONO }}>SKILL.md</span> (Apache-2.0) to plug SafeShift into your own agent.
    </Note>
  </Backdrop>
)

const Flow: React.FC<{ at: number; width: number }> = ({ at, width }) => {
  const t = useCurrentFrame() / FPS
  const k = interpolate(t, [at, at + 0.6], [0, 1], { ...clamp, easing: ease })
  const dash = (t * 60) % 24
  return (
    <svg width={width} height={20} style={{ overflow: 'visible' }}>
      <line x1={0} y1={10} x2={width * k} y2={10} stroke={C.mint} strokeWidth={3} strokeDasharray="12 12" strokeDashoffset={-dash} />
    </svg>
  )
}

// ---------------------------------------------------------------- Architecture (24 s)

export const ArchitectureCard: React.FC = () => {
  const t = useCurrentFrame() / FPS
  const faces = [
    { name: 'Custom UI', sub: 'React + shadcn · resolvers', at: 2.2, color: C.mint },
    { name: 'Rovo agent', sub: '9 actions · 3 skills', at: 2.8, color: C.violet },
    { name: 'MCP server', sub: '5 tools', at: 3.4, color: C.cyan },
  ]
  const services = ['Notes review', 'Incidents', 'Handover', 'Patterns', 'Setup']
  const platform = [
    'Forge LLM (+ rules fallback)', 'Async job queue', 'Hourly scheduled trigger', 'Forge storage',
    'Entity properties', 'Jira', 'Jira Service Management', 'Confluence',
  ]
  const W = 1920
  const boxW = 440
  const gap = 90
  const faceX = (i: number) => W / 2 - (boxW * 3 + gap * 2) / 2 + i * (boxW + gap)
  const faceY = 300
  const brainY = 560
  const lineK = interpolate(t, [4, 5.2], [0, 1], { ...clamp, easing: ease })
  const pulse = (t * 80) % 30

  return (
    <Backdrop>
      <Title kicker="Under the hood">
        One brain, <GradientText>three faces</GradientText>
      </Title>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {faces.map((f, i) => {
          const x = faceX(i) + boxW / 2
          return (
            <line key={f.name} x1={x} y1={faceY + 130} x2={W / 2 + (x - W / 2) * 0.35} y2={faceY + 130 + (brainY - faceY - 130) * lineK}
              stroke={f.color} strokeOpacity={0.7} strokeWidth={3} strokeDasharray="10 10" strokeDashoffset={pulse} />
          )
        })}
      </svg>
      {faces.map((f, i) => (
        <div key={f.name} style={{ position: 'absolute', left: faceX(i), top: faceY, width: boxW }}>
          <Rise at={f.at}>
            <div style={{ height: 130, borderRadius: 20, border: `1px solid ${f.color}55`, background: C.panel, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
              <div style={{ fontSize: 40, fontWeight: 650 }}>{f.name}</div>
              <div style={{ fontSize: 24, color: C.muted, fontFamily: MONO }}>{f.sub}</div>
            </div>
          </Rise>
        </div>
      ))}
      <div style={{ position: 'absolute', left: 360, right: 360, top: brainY }}>
        <Rise at={5}>
          <div style={{ borderRadius: 24, padding: 3, background: AGENT_GRADIENT }}>
            <div style={{ borderRadius: 22, background: C.base, padding: '26px 30px', textAlign: 'center' }}>
              <div style={{ fontSize: 26, color: C.muted, fontFamily: MONO }}>src/services · one set of logic, always with a non-AI fallback</div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 18 }}>
                {services.map((s, i) => (
                  <Chip key={s} at={5.6 + i * 0.25} style={{ fontSize: 28 }}>{s}</Chip>
                ))}
              </div>
            </div>
          </div>
        </Rise>
      </div>
      <div style={{ position: 'absolute', left: 200, right: 200, top: 820, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {platform.map((p, i) => (
          <Chip key={p} at={8.5 + i * 0.3} color={i < 5 ? C.violet : C.cyan} style={{ fontSize: 24, padding: '10px 18px' }}>{p}</Chip>
        ))}
      </div>
      <Note at={12} top={985}>One Forge app. No servers of my own: everything runs on Atlassian’s platform.</Note>
    </Backdrop>
  )
}

// ---------------------------------------------------------------- End card (12 s)

export const EndCard: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const logo = spring({ frame, fps, config: { damping: 14 } })
  return (
    <Backdrop>
      <Center gap={26}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${0.9 + 0.1 * logo})`, opacity: logo }}>
          <Mark size={150} />
          <div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -4 }}>SafeShift</div>
        </div>
        <Rise at={0.8}>
          <div style={{ fontSize: 52, fontWeight: 500 }}>
            Nurses already know what’s going wrong. <GradientText>Now the next shift knows too.</GradientText>
          </div>
        </Rise>
        <Rise at={2.2} style={{ marginTop: 40, display: 'flex', gap: 24 }}>
          <Pill>Install from one link: see JUDGES.md</Pill>
          <Pill color={C.cyan}>{REPO}</Pill>
        </Rise>
        <Rise at={3.2}>
          <div style={{ fontSize: 26, color: C.muted, marginTop: 30 }}>
            Sample data only: bed numbers and initials. Designed to support, not replace, clinical judgement.
          </div>
        </Rise>
      </Center>
    </Backdrop>
  )
}
