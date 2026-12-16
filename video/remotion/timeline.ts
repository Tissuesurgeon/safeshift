// The demo's edit decision list. Times are in seconds.
// Clip times are measured from the clip's "ready" point (clips/<name>.json → readyAtMs),
// i.e. 0 = the moment the app had finished loading in that take.

import { BlurTrack, CONFLUENCE_BLUR } from './blurs'

export const FPS = 30

export type Segment = { from: number; to: number; rate?: number }
export type Caption = { at: number; text: string } // `at` is clip time (source), shown until the next one
export type Zoom = { at: number; scale: number; x: number; y: number } // keyframes in clip time; x/y = focus point in %

export type ClipShot = {
  kind: 'clip'
  id: string
  file: string // under public/clips
  readyAt: number // seconds, from clips/<file>.json
  chapter: string
  segments: Segment[]
  captions: Caption[]
  zooms?: Zoom[]
  blur?: BlurTrack // hides personal names that appear in the recording
}

export type CardShot = { kind: 'intro' | 'agent' | 'mcp' | 'architecture' | 'end'; id: string; seconds: number }
export type Shot = ClipShot | CardShot

// If you record Rovo Chat / MCP yourself, save them as clips/rovo.webm and clips/mcp.webm,
// fill these in (readyAt = 0 if the take starts clean) and they replace the explainer cards.
export const ROVO_CLIP: ClipShot | null = null
export const MCP_CLIP: ClipShot | null = null

// Voiceover, one file per shot (see docs/VIDEO_SCRIPT.md). Put recordings in public/voice/ and list them here,
// e.g. { intro: 'voice/intro.wav', overview: 'voice/overview.wav' }. Each starts with its shot; a take longer
// than the shot is cut off, so keep it a little shorter.
export const VOICE: Partial<Record<string, string>> = {
  intro: 'voice/intro.wav',
  overview: 'voice/overview.wav',
  notes: 'voice/notes.wav',
  report: 'voice/report.wav',
  handover: 'voice/handover.wav',
  confluence: 'voice/confluence.wav',
  lead: 'voice/lead.wav',
  agent: 'voice/agent.wav',
  mcp: 'voice/mcp.wav',
  architecture: 'voice/architecture.wav',
  end: 'voice/end.wav',
}
/** Each take starts this long into its shot, after the fade. */
export const VOICE_DELAY = 0.5

export const AUTHOR = 'Richard Frimpong Karikari'
export const REPO = 'github.com/Tissuesurgeon/safeshift'

export const SHOTS: Shot[] = [
  { kind: 'intro', id: 'intro', seconds: 20 },
  {
    kind: 'clip', id: 'overview', file: 'overview.webm', readyAt: 7.822, chapter: '1 · Before handover',
    segments: [{ from: 0, to: 18.4 }],
    captions: [
      { at: 0, text: 'SafeShift runs inside Jira. It’s 06:18: 42 minutes to handover.' },
      { at: 6, text: 'Patients, notes and tasks are Jira issues. Sample data: bed number + initials only.' },
      { at: 12.5, text: 'Patients are ranked by risk, with what’s due before 07:00.' },
    ],
  },
  {
    kind: 'clip', id: 'notes', file: 'notes.webm', readyAt: 8.123, chapter: '2 · Review notes',
    segments: [{ from: 2, to: 27.5 }],
    captions: [
      { at: 2, text: 'SafeShift reads the night’s notes and flags the ones that sound like incidents.' },
      { at: 8, text: 'It highlights the exact words, with how sure it is. Forge’s hosted AI, with rules as a safety net.' },
      { at: 15.5, text: 'A checklist shows how ready the handover is.' },
      { at: 21, text: 'Ordinary care? Mark it “Not an incident”. One tap to undo.' },
    ],
    zooms: [
      { at: 5, scale: 1, x: 50, y: 50 },
      { at: 7, scale: 1.45, x: 30, y: 30 },
      { at: 14, scale: 1.45, x: 30, y: 30 },
      { at: 16, scale: 1, x: 50, y: 50 },
    ],
  },
  {
    kind: 'clip', id: 'report', file: 'report.webm', readyAt: 9.87, chapter: '3 · Report in one tap',
    segments: [{ from: 4, to: 10, rate: 1.5 }, { from: 10, to: 24, rate: 1.25 }, { from: 24, to: 33.5 }],
    captions: [
      { at: 4, text: 'For the fall, I tap “Report in one tap”.' },
      { at: 8, text: 'The agent fills in 7 of 9 fields from the note.' },
      { at: 13, text: 'I check what happened and choose the harm level.' },
      { at: 20, text: 'It warns me: this would be the 5th fall on Ward B in 14 days.' },
      { at: 25, text: 'Send. It’s logged in Jira and linked back to the note.' },
    ],
    zooms: [
      { at: 7, scale: 1, x: 50, y: 50 },
      { at: 9.5, scale: 1.6, x: 100, y: 40 },
      { at: 26, scale: 1.6, x: 100, y: 40 },
      { at: 28, scale: 1, x: 50, y: 50 },
    ],
  },
  {
    kind: 'clip', id: 'handover', file: 'handover.webm', readyAt: 9.057, chapter: '4 · Write the handover',
    segments: [{ from: 2, to: 4 }, { from: 4, to: 21, rate: 2.5 }, { from: 21, to: 44.2 }],
    captions: [
      { at: 2, text: 'The agent works in the background: it reads the notes, checks tasks and alerts.' },
      { at: 21, text: 'Then it writes the handover: patients to watch, action first.' },
      { at: 25, text: 'Tasks for the day team, and the incident I just reported.' },
      { at: 30, text: 'I review it and publish it to Confluence.' },
      { at: 38, text: 'The day nurse taps “I’ve read the handover”.' },
    ],
  },
  {
    kind: 'clip', id: 'confluence', file: 'confluence.webm', readyAt: 35.248, chapter: '4 · Handover in Confluence',
    segments: [{ from: 0, to: 23 }],
    captions: [
      { at: 0, text: 'The handover is a Confluence page, written by the SafeShift agent.' },
      { at: 6, text: 'Every patient and task links back to its Jira issue.' },
      { at: 13, text: 'The incident reported this shift is on the page too.' },
      { at: 17, text: 'The read receipt is recorded, with who read it and when.' },
    ],
    blur: CONFLUENCE_BLUR,
  },
  {
    kind: 'clip', id: 'lead', file: 'lead.webm', readyAt: 7.256, chapter: '5 · Safety lead',
    segments: [{ from: 3, to: 24, rate: 1.2 }, { from: 24, to: 47 }],
    captions: [
      { at: 3, text: 'Now I’m the safety lead. Every hour, SafeShift looks for patterns across wards.' },
      { at: 8, text: 'It found 5 falls on Ward B night shifts in 14 days, well above the usual.' },
      { at: 13, text: 'The heat grid shows the same hotspot.' },
      { at: 24, text: 'The agent drafts an alert, but a person decides. I approve it.' },
      { at: 37, text: 'From now on, every Ward B handover starts with that alert.' },
      { at: 42, text: 'That’s the loop: a note → a report → a pattern → the next shift.' },
    ],
    zooms: [
      { at: 6, scale: 1, x: 50, y: 50 },
      { at: 8, scale: 1.5, x: 20, y: 40 },
      { at: 12, scale: 1.5, x: 20, y: 40 },
      { at: 14, scale: 1, x: 50, y: 50 },
      { at: 40, scale: 1, x: 50, y: 50 },
      { at: 41.5, scale: 1.45, x: 70, y: 22 },
    ],
  },
  ROVO_CLIP ?? { kind: 'agent', id: 'agent', seconds: 30 },
  MCP_CLIP ?? { kind: 'mcp', id: 'mcp', seconds: 22 },
  { kind: 'architecture', id: 'architecture', seconds: 24 },
  { kind: 'end', id: 'end', seconds: 12 },
]

export const TRANSITION_FRAMES = 12

// ---- helpers ---------------------------------------------------------------

export const segOut = (s: Segment) => (s.to - s.from) / (s.rate ?? 1)

export function shotSeconds(s: Shot): number {
  return s.kind === 'clip' ? s.segments.reduce((a, g) => a + segOut(g), 0) : s.seconds
}

export const shotFrames = (s: Shot) => Math.round(shotSeconds(s) * FPS)

export function totalFrames(): number {
  return SHOTS.reduce((a, s) => a + shotFrames(s), 0) - TRANSITION_FRAMES * (SHOTS.length - 1)
}

/** Output time (s, within the shot) → source clip time (s). */
export function sourceTime(shot: ClipShot, out: number): number {
  let acc = 0
  for (const g of shot.segments) {
    const len = segOut(g)
    if (out < acc + len) return g.from + (out - acc) * (g.rate ?? 1)
    acc += len
  }
  return shot.segments[shot.segments.length - 1].to
}

/** Source clip time (s) → output time (s, within the shot). Times in a cut-out gap snap to the next segment. */
export function outputTime(shot: ClipShot, src: number): number {
  let acc = 0
  for (const g of shot.segments) {
    if (src <= g.to) return acc + Math.max(0, src - g.from) / (g.rate ?? 1)
    acc += segOut(g)
  }
  return acc
}
