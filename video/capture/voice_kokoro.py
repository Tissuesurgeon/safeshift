"""Voiceover with Kokoro-82M (Apache-2.0, runs on CPU), one WAV per shot, from docs/VIDEO_SCRIPT.md.

Usage: .tts/venv/bin/python capture/voice_kokoro.py [voice] [speed]     (default: am_michael 0.95)
       .tts/venv/bin/python capture/voice_kokoro.py --samples          (intro line in a few voices → .tts/samples/)
Writes public/voice/<shot>.wav (24 kHz mono) and warns when a take is longer than its shot's budget.
"""
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT.parent / 'docs' / 'VIDEO_SCRIPT.md'
OUT = ROOT / 'public' / 'voice'
IDS = ['intro', 'overview', 'notes', 'report', 'handover', 'confluence', 'lead', 'agent', 'mcp', 'architecture', 'end']
SR = 24000
LEAD, SENTENCE_GAP, TAIL = 0.1, 0.3, 0.15  # seconds of silence
TARGET_RMS = 0.12  # same loudness for every take

# Spoken-only fixes: the script stays readable, the voice says it right. Kokoro (misaki) reads [word](/IPA/).
SAY = [
    (r'\b6:18\b', 'six eighteen'),
    (r'\bRovo\b', '[Rovo](/ɹˈOvO/)'),
    (r'\bJira\b', '[Jira](/ʤˈiɹə/)'),
    (r'\bMCP\b', 'M C P'),
    (r'\bWard B\b', 'Ward Bee'),
    (r'\bAI\b', 'A I'),
    (r'\bUI\b', 'U I'),
    (r'\bI\'ve read\b', 'I have read'),
]


def spoken(text: str) -> str:
    text = text.replace('“', '"').replace('”', '"').replace('’', "'")
    for pat, rep in SAY:
        text = re.sub(pat, rep, text)
    return text


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"])', text) if s.strip()]


def synth(pipe: KPipeline, voice: str, speed: float, text: str) -> np.ndarray:
    parts = [np.zeros(int(LEAD * SR), np.float32)]
    for s in sentences(spoken(text)):
        for r in pipe(s, voice=voice, speed=speed, split_pattern=None):
            parts.append(np.asarray(r.audio, np.float32))
        parts.append(np.zeros(int(SENTENCE_GAP * SR), np.float32))
    parts[-1] = np.zeros(int(TAIL * SR), np.float32)
    audio = np.concatenate(parts)
    rms = float(np.sqrt(np.mean(audio[audio != 0] ** 2)))
    audio *= TARGET_RMS / max(rms, 1e-6)
    return (0.9 * np.tanh(audio / 0.9)).astype(np.float32)  # soft limiter: peaks stay under 0.9


def script_lines():
    for line in SCRIPT.read_text().splitlines():
        m = re.match(r'\| (\d+) \|.*?\| (\d+) s \| (.*) \|$', line.strip())
        if m:
            yield IDS[int(m.group(1)) - 1], int(m.group(2)), m.group(3)


def main():
    if sys.argv[1:2] == ['--samples']:
        _, _, intro = next(script_lines())
        out = ROOT / '.tts' / 'samples'
        out.mkdir(parents=True, exist_ok=True)
        for v in ['am_michael', 'am_fenrir', 'am_puck', 'bm_george', 'bm_fable', 'af_heart']:
            pipe = KPipeline(lang_code=v[0], repo_id='hexgrad/Kokoro-82M')
            sf.write(out / f'{v}.wav', synth(pipe, v, 0.95, intro), SR)
            print('sample', out / f'{v}.wav')
        return
    voice = sys.argv[1] if len(sys.argv) > 1 else 'am_michael'
    speed = float(sys.argv[2]) if len(sys.argv) > 2 else 0.95
    pipe = KPipeline(lang_code=voice[0], repo_id='hexgrad/Kokoro-82M')  # 'a' = US English, 'b' = UK English
    OUT.mkdir(parents=True, exist_ok=True)
    for shot, budget, text in script_lines():
        audio = synth(pipe, voice, speed, text)
        sf.write(OUT / f'{shot}.wav', audio, SR)
        secs = len(audio) / SR
        print(f'{shot:13} {secs:5.1f}s / {budget}s {"OVER" if secs > budget - 0.6 else "ok"}')


if __name__ == '__main__':
    main()
