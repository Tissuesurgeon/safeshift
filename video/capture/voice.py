"""Generate the voiceover with Piper (offline TTS), one WAV per shot, from docs/VIDEO_SCRIPT.md.

Usage: .tts/venv/bin/python capture/voice.py .tts/<voice>.onnx
Writes public/voice/<shot>.wav and warns when a take is longer than its shot's budget.
"""
import re
import sys
import wave
from pathlib import Path

from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT.parent / 'docs' / 'VIDEO_SCRIPT.md'
OUT = ROOT / 'public' / 'voice'
IDS = ['intro', 'overview', 'notes', 'report', 'handover', 'confluence', 'lead', 'agent', 'mcp', 'architecture', 'end']

voice = PiperVoice.load(sys.argv[1])
# Slower than Piper's default, with a pause between sentences: closer to a calm narrator.
CONFIG = SynthesisConfig(length_scale=1.25, sentence_silence=0.35)
OUT.mkdir(parents=True, exist_ok=True)
for line in SCRIPT.read_text().splitlines():
    m = re.match(r'\| (\d+) \|.*?\| (\d+) s \| (.*) \|$', line.strip())
    if not m:
        continue
    shot, budget, text = IDS[int(m.group(1)) - 1], int(m.group(2)), m.group(3)
    path = OUT / f'{shot}.wav'
    with wave.open(str(path), 'wb') as wf:
        voice.synthesize_wav(text, wf, syn_config=CONFIG)
    with wave.open(str(path)) as wf:
        secs = wf.getnframes() / wf.getframerate()
    print(f'{shot:13} {secs:5.1f}s / {budget}s {"OVER" if secs > budget - 0.5 else "ok"}')
