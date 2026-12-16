import React from 'react'
import { linearTiming, TransitionSeries } from '@remotion/transitions'
import { fade } from '@remotion/transitions/fade'
import { Audio, Sequence, staticFile } from 'remotion'
import { AgentCard, ArchitectureCard, EndCard, Intro, McpCard } from './Cards'
import { ClipScene } from './ClipScene'
import { Shot, shotFrames, SHOTS, TRANSITION_FRAMES, VOICE, VOICE_DELAY, FPS } from './timeline'
import './theme'

function render(s: Shot) {
  switch (s.kind) {
    case 'clip': return <ClipScene shot={s} />
    case 'intro': return <Intro />
    case 'agent': return <AgentCard />
    case 'mcp': return <McpCard />
    case 'architecture': return <ArchitectureCard />
    case 'end': return <EndCard />
  }
}

export const Demo: React.FC = () => (
  <TransitionSeries>
    {SHOTS.flatMap((s, i) => [
      ...(i > 0 ? [<TransitionSeries.Transition key={`t-${s.id}`} presentation={fade()} timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })} />] : []),
      <TransitionSeries.Sequence key={s.id} durationInFrames={shotFrames(s)}>
        {render(s)}
        {VOICE[s.id] ? (
          <Sequence from={Math.round(VOICE_DELAY * FPS)} layout="none">
            <Audio src={staticFile(VOICE[s.id]!)} />
          </Sequence>
        ) : null}
      </TransitionSeries.Sequence>,
    ])}
  </TransitionSeries>
)
